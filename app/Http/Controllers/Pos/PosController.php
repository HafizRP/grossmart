<?php

namespace App\Http\Controllers\Pos;

use App\Http\Controllers\Controller;
use App\Http\Requests\Pos\CheckoutRequest;
use App\Models\AppSetting;
use App\Models\AuditLog;
use App\Models\CashierShift;
use App\Models\Category;
use App\Models\Customer;
use App\Models\CustomerReceivable;
use App\Models\HeldCart;
use App\Models\Product;
use App\Models\Sale;
use App\Models\User;
use App\Services\SaleService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\URL;
use Inertia\Inertia;
use Inertia\Response;

class PosController extends Controller
{
    /**
     * Halaman Utama Kasir (POS)
     */
    public function index(Request $request): Response
    {
        $user = $request->user();
        $shift = CashierShift::where('cashier_id', $user->id)
            ->where('status', 'open')
            ->latest('id')
            ->firstOrFail();

        $products = Product::with(['category', 'priceTiers', 'unitConversions', 'bundleComponents.itemProduct'])
            ->where('is_active', true)
            ->orderBy('name')
            ->get();

        // Harga grosir & stok efektif (termasuk BUNDLE) untuk tampilan; server tetap validasi saat checkout.
        $products->each(function ($p) {
            $tier = $p->priceTiers->first();
            $p->setAttribute('wholesale_price', $tier?->unit_price);
            $p->setAttribute('wholesale_min_qty', $tier?->min_quantity);
            $p->setAttribute('category_name', $p->category?->name);

            if ($p->product_type === 'BUNDLE') {
                $components = $p->bundleComponents;
                if ($components->isEmpty()) {
                    $effective = 0.0;
                } else {
                    $possible = $components->map(function ($bc) {
                        $compStock = (float) ($bc->itemProduct?->current_stock ?? 0);
                        $need = max(0.01, (float) $bc->quantity);

                        return floor($compStock / $need);
                    });
                    $effective = (float) max(0, $possible->min() ?? 0);
                }
                $p->setAttribute('effective_stock', $effective);
                $p->setAttribute('current_stock', $effective);
            } else {
                $p->setAttribute('effective_stock', (float) $p->current_stock);
            }
        });

        // Keamanan Server-Side: Sembunyikan HPP dari kasir
        if (! $user->isOwner()) {
            $products->makeHidden(['cost_price']);
            foreach ($products as $prod) {
                if ($prod->bundleComponents) {
                    foreach ($prod->bundleComponents as $bc) {
                        if ($bc->itemProduct) {
                            $bc->itemProduct->makeHidden(['cost_price']);
                        }
                    }
                }
            }
        }

        $categories = Category::where('is_active', true)->orderBy('name')->get();
        $customers = Customer::where('is_active', true)->orderBy('name')->get()->map(fn ($c) => [
            'id' => $c->id,
            'name' => $c->name,
            'phone' => $c->phone,
            'points' => $c->loyalty_points,
            'max_receivable_limit' => (int) $c->credit_limit,
            'current_receivable' => (int) CustomerReceivable::where('customer_id', $c->id)
                ->whereIn('status', ['UNPAID', 'PARTIAL'])->sum('remaining_balance'),
        ]);
        $settings = AppSetting::pluck('value', 'key')->all();

        $heldCarts = HeldCart::with('customer')
            ->where('shift_id', $shift->id)
            ->latest('id')
            ->get()
            ->map(fn ($hc) => [
                'id' => $hc->id,
                'customer_id' => $hc->customer_id,
                'customer_name' => $hc->customer?->name,
                'notes' => $hc->notes,
                'cart_data' => $hc->cart_data,
                'created_at' => $hc->created_at?->toIso8601String(),
            ]);

        return Inertia::render('POS/Index', [
            'shift' => [
                'id' => $shift->id,
                'start_time' => $shift->start_time->toIso8601String(),
                'starting_cash' => $shift->starting_cash,
                'cashier_name' => $user->name,
                'hours_open' => (int) $shift->start_time->diffInHours(now()),
            ],
            'products' => $products,
            'categories' => $categories,
            'customers' => $customers,
            'held_carts' => $heldCarts,
            'settings' => $settings,
            'store' => [
                'name' => $settings['store_name'] ?? 'Grossmart',
                'address' => $settings['store_address'] ?? '',
                'phone' => $settings['store_phone'] ?? '',
                'receipt_footer' => $settings['receipt_footer'] ?? '',
            ],
            'owners' => User::where('role', 'owner')->where('is_active', true)->get(['id', 'name']),
        ]);
    }

    /**
     * Checkout Penjualan Kasir
     */
    public function checkout(CheckoutRequest $request, SaleService $sales)
    {
        $sale = $sales->checkout($request->user(), $request->validated());
        $sale->makeHidden(['total_cost_price']);
        $sale->items->each->makeHidden(['cost_price_snapshot']);

        return response()->json([
            'success' => true,
            'message' => 'Transaksi berhasil!',
            'invoice_number' => $sale->invoice_number,
            'receipt_url' => URL::signedRoute('receipt.show', ['invoice' => $sale->invoice_number]),
            'sale' => $sale,
        ]);
    }

    /**
     * Verifikasi kata sandi saat layar POS terkunci otomatis (03.4)
     */
    public function verifyUnlock(Request $request)
    {
        $request->validate([
            'password' => 'required|string',
        ]);

        if (! Hash::check($request->password, $request->user()->password)) {
            return response()->json([
                'unlocked' => false,
                'message' => 'Kata sandi salah.',
            ], 422);
        }

        return response()->json([
            'unlocked' => true,
        ]);
    }

    /**
     * Catat log cetak ulang struk (03.7)
     */
    public function logReprint(Request $request, string $invoice)
    {
        $sale = Sale::where('invoice_number', $invoice)->firstOrFail();

        AuditLog::log('RECEIPT_REPRINT', 'Sale', $sale->id, null, [
            'invoice_number' => $sale->invoice_number,
            'user' => $request->user()->name,
        ]);

        return response()->json([
            'success' => true,
            'receipt_url' => URL::signedRoute('receipt.show', ['invoice' => $sale->invoice_number]),
        ]);
    }

    /**
     * Tampilkan struk cetak / e-receipt
     */
    public function receipt($invoice)
    {
        $sale = Sale::with(['items', 'payments', 'customer', 'cashier', 'voucher'])
            ->where('invoice_number', $invoice)
            ->firstOrFail();

        $distinctMethods = $sale->payments->pluck('payment_method')->unique()->values();
        if ($distinctMethods->count() > 1) {
            $paymentMethod = 'SPLIT';
        } elseif ($distinctMethods->count() === 1) {
            $method = (string) $distinctMethods->first();
            $paymentMethod = $method === 'TEMPO' ? 'RECEIVABLE' : $method;
        } else {
            $paymentMethod = 'CASH';
        }

        $settings = AppSetting::pluck('value', 'key')->all();

        return Inertia::render('POS/Receipt', [
            'sale' => [
                'id' => $sale->id,
                'invoice_number' => $sale->invoice_number,
                'transaction_date' => $sale->created_at->toIso8601String(),
                'created_at' => $sale->created_at->toIso8601String(),
                'subtotal' => (int) $sale->subtotal,
                'discount_amount' => (int) $sale->discount,
                'voucher_discount' => (int) $sale->voucher_discount,
                'voucher_code' => $sale->voucher?->code,
                'tax_amount' => (int) $sale->tax_amount,
                'tax_rate' => (float) $sale->tax_rate,
                'points_redeemed_discount' => (int) $sale->points_discount_amount,
                'rounding_amount' => (int) $sale->rounding_amount,
                'final_amount' => (int) $sale->final_amount,
                'payment_status' => $sale->status === 'VOID' ? 'VOID' : 'PAID',
                'payment_method' => $paymentMethod,
                'cash_received' => $sale->cash_received !== null ? (int) $sale->cash_received : null,
                'change_amount' => $sale->cash_change !== null ? (int) $sale->cash_change : null,
                'notes' => $sale->void_reason,
                'cashier' => $sale->cashier ? ['name' => $sale->cashier->name] : null,
                'customer' => $sale->customer ? [
                    'name' => $sale->customer->name,
                    'phone' => $sale->customer->phone,
                    'current_points' => (int) $sale->customer->loyalty_points,
                ] : null,
                'items' => $sale->items->map(fn ($item) => [
                    'id' => $item->id,
                    'product_name' => $item->product_name_snapshot,
                    'unit_name' => $item->unit_snapshot,
                    'quantity' => (float) $item->quantity,
                    'selling_price' => (int) $item->selling_price_snapshot,
                    'discount_amount' => (int) $item->discount,
                    'subtotal' => (int) $item->subtotal,
                ])->all(),
                'payments' => $sale->payments->map(fn ($p) => [
                    'id' => $p->id,
                    'payment_method' => $p->payment_method,
                    'amount' => (int) $p->amount,
                    'payment_reference' => $p->payment_reference,
                ])->all(),
            ],
            'settings' => $settings,
        ]);
    }
}
