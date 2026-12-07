<?php

namespace App\Http\Controllers\Pos;

use App\Http\Controllers\Controller;
use App\Models\AppSetting;
use App\Models\AuditLog;
use App\Models\CashierShift;
use App\Models\Customer;
use App\Models\CustomerPointMutation;
use App\Models\CustomerReceivable;
use App\Models\Product;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\SaleReturn;
use App\Models\SaleReturnItem;
use App\Models\Sequence;
use App\Services\StockService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class SaleController extends Controller
{
    /**
     * Tampilkan Riwayat Penjualan / Nota Kasir (dengan paginasi & pencarian server-side)
     */
    public function index(Request $request): Response
    {
        $user = $request->user();
        $search = trim((string) $request->query('search', ''));

        $query = Sale::with(['cashier', 'customer', 'items.returnItems', 'payments', 'returns'])
            ->latest('id');

        if (! $user->isOwner()) {
            $activeShift = CashierShift::where('cashier_id', $user->id)
                ->where('status', 'open')
                ->latest('id')
                ->first();

            if ($activeShift) {
                $query->where('shift_id', $activeShift->id);
            } else {
                $query->where('cashier_id', $user->id);
            }
        }

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('invoice_number', 'like', "%{$search}%")
                    ->orWhereHas('cashier', fn ($c) => $c->where('name', 'like', "%{$search}%"))
                    ->orWhereHas('customer', fn ($c) => $c->where('name', 'like', "%{$search}%"));
            });
        }

        $salesPaginated = $query->paginate(20)->withQueryString();

        $formattedSales = collect($salesPaginated->items())->map(function ($sale) {
            $distinctMethods = $sale->payments->pluck('payment_method')->unique()->values();
            if ($distinctMethods->count() > 1) {
                $paymentMethod = 'SPLIT';
            } elseif ($distinctMethods->count() === 1) {
                $m = (string) $distinctMethods->first();
                $paymentMethod = $m === 'TEMPO' ? 'RECEIVABLE' : $m;
            } else {
                $paymentMethod = 'CASH';
            }

            return [
                'id' => $sale->id,
                'invoice_number' => $sale->invoice_number,
                'cashier_name' => $sale->cashier ? $sale->cashier->name : 'Kasir',
                'customer_name' => $sale->customer ? $sale->customer->name : null,
                'customer_phone' => $sale->customer ? $sale->customer->phone : null,
                'total_amount' => (int) $sale->final_amount,
                'payment_method' => $paymentMethod,
                'cash_paid' => (int) $sale->cash_received,
                'change_due' => (int) $sale->cash_change,
                'created_at' => $sale->created_at->toIso8601String(),
                'status' => $sale->status === 'VOID' ? 'VOIDED' : 'COMPLETED',
                'has_returns' => (bool) $sale->has_returns,
                'total_refunded' => (int) $sale->returns->sum('total_refund'),
                'void_reason' => $sale->void_reason,
                'items' => $sale->items->map(function ($item) {
                    $returnedQty = (float) $item->returnItems->sum('quantity');

                    return [
                        'id' => $item->id,
                        'product_name' => $item->product_name_snapshot,
                        'quantity' => (float) $item->quantity,
                        'returned_quantity' => $returnedQty,
                        'returnable_quantity' => max(0.0, round((float) $item->quantity - $returnedQty, 2)),
                        'unit' => $item->unit_snapshot,
                        'unit_price' => (int) $item->selling_price_snapshot,
                        'discount_amount' => (int) $item->discount,
                        'subtotal' => (int) $item->subtotal,
                    ];
                })->all(),
            ];
        })->all();

        return Inertia::render('Sales/Index', [
            'sales' => $formattedSales,
            'pagination' => [
                'current_page' => $salesPaginated->currentPage(),
                'last_page' => $salesPaginated->lastPage(),
                'per_page' => $salesPaginated->perPage(),
                'total' => $salesPaginated->total(),
                'prev_page_url' => $salesPaginated->previousPageUrl(),
                'next_page_url' => $salesPaginated->nextPageUrl(),
            ],
            'filters' => [
                'search' => $search,
            ],
            'is_owner' => $user->isOwner(),
            'can_void' => Gate::allows('sale.void'),
            'can_return' => Gate::allows('sale.return'),
            'store' => [
                'name' => (string) AppSetting::get('store_name', 'Toko Kelontong Berkah Grossmart'),
                'address' => (string) AppSetting::get('store_address', 'Jl. Pasar Tradisional No. 18'),
                'phone' => (string) AppSetting::get('store_phone', '081234567890'),
                'receipt_footer' => (string) AppSetting::get('receipt_footer', 'Terima kasih telah berbelanja di Grossmart!'),
            ],
        ]);
    }

    /**
     * Batalkan Nota Transaksi (Void Penjualan)
     */
    public function void(Request $request, $id)
    {
        $user = $request->user();

        if (! Gate::allows('sale.void')) {
            if ($request->expectsJson()) {
                return response()->json(['message' => 'Anda tidak memiliki izin untuk membatalkan nota belanja.'], 403);
            }

            return redirect()->route('pos.index')->withErrors(['message' => 'Anda tidak memiliki izin untuk membatalkan nota belanja.']);
        }

        $request->validate([
            'reason' => 'required|string|min:3|max:255',
        ]);

        return DB::transaction(function () use ($request, $id, $user) {
            $sale = Sale::with(['items', 'payments'])->lockForUpdate()->findOrFail($id);

            if ($sale->status === 'VOID') {
                return redirect()->back()->withErrors(['message' => 'Nota ini sudah dibatalkan sebelumnya.']);
            }

            if ($sale->has_returns) {
                return redirect()->back()->withErrors(['message' => 'Nota yang sudah memiliki retur sebagian tidak dapat divoid penuh.']);
            }

            if ($sale->created_at->diffInDays(now()) > 30) {
                return redirect()->back()->withErrors(['message' => 'Transaksi yang berusia lebih dari 30 hari tidak dapat dibatalkan.']);
            }

            // 1. Rollback Stok Produk via StockService (Mutasi SALE_VOID)
            foreach ($sale->items as $item) {
                $product = Product::where('id', $item->product_id)->lockForUpdate()->first();
                if (! $product) {
                    continue;
                }

                if ($product->product_type === 'BUNDLE') {
                    foreach ($product->bundleComponents()->get() as $bItem) {
                        $comp = Product::where('id', $bItem->item_product_id)->lockForUpdate()->first();
                        if ($comp) {
                            $qtyReturn = (float) $item->quantity * (float) $bItem->quantity;
                            StockService::adjust(
                                $comp,
                                $qtyReturn,
                                'SALE_VOID',
                                $sale->invoice_number,
                                $user,
                                "Pembatalan nota {$sale->invoice_number} (Komponen bundle)"
                            );
                        }
                    }
                } else {
                    $multiplier = 1.0;
                    if ($item->unit_snapshot !== $product->unit) {
                        $conv = $product->unitConversions()->where('unit_name', $item->unit_snapshot)->first();
                        $multiplier = $conv ? (float) $conv->multiplier : 1.0;
                    }
                    StockService::adjust(
                        $product,
                        (float) $item->quantity * $multiplier,
                        'SALE_VOID',
                        $sale->invoice_number,
                        $user,
                        "Pembatalan nota {$sale->invoice_number}"
                    );
                }
            }

            // 2. Sesuaikan Kas Shift Jika Shift Asal Masih Terbuka, atau Shift Aktif Saat Ini
            $cashPaid = (int) $sale->payments()->where('payment_method', 'CASH')->sum('amount');
            if ($cashPaid > 0) {
                $targetShift = null;
                if ($sale->shift_id) {
                    $saleShift = CashierShift::lockForUpdate()->find($sale->shift_id);
                    if ($saleShift && $saleShift->status === 'open') {
                        $targetShift = $saleShift;
                    }
                }
                if (! $targetShift) {
                    $targetShift = CashierShift::where('cashier_id', $user->id)
                        ->where('status', 'open')
                        ->lockForUpdate()
                        ->first();
                }
                if ($targetShift) {
                    $targetShift->increment('total_cash_voided', $cashPaid);
                }
            }

            // 3. Rollback Poin & Piutang Pelanggan (cegah unsigned underflow)
            if ($sale->customer_id) {
                $customer = Customer::lockForUpdate()->find($sale->customer_id);
                if ($customer) {
                    if ($sale->points_redeemed > 0) {
                        $customer->increment('loyalty_points', $sale->points_redeemed);
                        CustomerPointMutation::create([
                            'customer_id' => $customer->id,
                            'sale_id' => $sale->id,
                            'type' => 'ADJUSTMENT',
                            'points_change' => $sale->points_redeemed,
                            'points_balance_after' => $customer->loyalty_points,
                            'notes' => "Pengembalian poin karena nota {$sale->invoice_number} dibatalkan",
                            'created_at' => now(),
                        ]);
                    }
                    if ($sale->points_earned > 0) {
                        $deduct = min((int) $customer->loyalty_points, (int) $sale->points_earned);
                        if ($deduct > 0) {
                            $customer->decrement('loyalty_points', $deduct);
                            CustomerPointMutation::create([
                                'customer_id' => $customer->id,
                                'sale_id' => $sale->id,
                                'type' => 'ADJUSTMENT',
                                'points_change' => -$deduct,
                                'points_balance_after' => $customer->loyalty_points,
                                'notes' => "Pembatalan bonus poin nota {$sale->invoice_number}",
                                'created_at' => now(),
                            ]);
                        }
                    }
                }

                CustomerReceivable::where('sale_id', $sale->id)
                    ->whereIn('status', ['UNPAID', 'PARTIAL'])
                    ->update(['status' => 'CANCELLED', 'remaining_balance' => 0]);
            }

            // 4. Ubah status penjualan menjadi VOID
            $sale->update([
                'status' => 'VOID',
                'void_reason' => $request->reason,
                'voided_at' => now(),
                'voided_by' => $user->id,
            ]);

            AuditLog::log('VOID', 'Sale', $sale->id, null, [
                'invoice' => $sale->invoice_number,
                'reason' => $request->reason,
                'user' => $user->name,
            ]);

            return redirect()->back()->with('success', "Nota {$sale->invoice_number} berhasil dibatalkan dan stok dikembalikan.");
        });
    }

    /**
     * Retur Penjualan Sebagian (03.2)
     */
    public function returnItems(Request $request, $id)
    {
        $user = $request->user();

        if (! Gate::allows('sale.return')) {
            return redirect()->back()->withErrors(['message' => 'Anda tidak memiliki izin memproses retur penjualan.']);
        }

        $validated = $request->validate([
            'refund_method' => 'required|in:CASH,TRANSFER,CREDIT_NOTE',
            'reason' => 'required|string|min:3|max:255',
            'items' => 'required|array|min:1',
            'items.*.sale_item_id' => 'required|integer|exists:sale_items,id',
            'items.*.quantity' => 'required|numeric|min:0.01',
        ]);

        return DB::transaction(function () use ($validated, $id, $user) {
            $sale = Sale::with(['items', 'receivable'])->lockForUpdate()->findOrFail($id);

            if ($sale->status === 'VOID') {
                return redirect()->back()->withErrors(['message' => 'Nota yang sudah divoid tidak bisa diretur.']);
            }
            if ($sale->created_at->diffInDays(now()) > 30) {
                return redirect()->back()->withErrors(['message' => 'Transaksi lebih dari 30 hari tidak dapat diretur.']);
            }

            $returnNumber = Sequence::nextNumber('RET');
            $totalRefund = 0;
            $preparedRows = [];

            foreach ($validated['items'] as $row) {
                /** @var SaleItem|null $saleItem */
                $saleItem = $sale->items->firstWhere('id', (int) $row['sale_item_id']);
                if (! $saleItem) {
                    return redirect()->back()->withErrors(['items' => 'Item retur tidak termasuk dalam nota ini.']);
                }

                $qty = (float) $row['quantity'];
                $alreadyReturned = (float) SaleReturnItem::where('sale_item_id', $saleItem->id)->sum('quantity');
                $maxReturnable = round((float) $saleItem->quantity - $alreadyReturned, 2);

                if ($qty > $maxReturnable) {
                    return redirect()->back()->withErrors([
                        'items' => "Jumlah retur {$saleItem->product_name_snapshot} melebihi sisa yang bisa diretur ({$maxReturnable}).",
                    ]);
                }

                $effectiveUnitPrice = $saleItem->quantity > 0
                    ? (int) round($saleItem->subtotal / $saleItem->quantity)
                    : (int) $saleItem->selling_price_snapshot;
                $lineRefund = (int) round($effectiveUnitPrice * $qty);
                $totalRefund += $lineRefund;

                $product = Product::where('id', $saleItem->product_id)->lockForUpdate()->first();
                if ($product) {
                    if ($product->product_type === 'BUNDLE') {
                        foreach ($product->bundleComponents()->get() as $bc) {
                            $comp = Product::where('id', $bc->item_product_id)->lockForUpdate()->first();
                            if ($comp) {
                                StockService::adjust(
                                    $comp,
                                    $qty * (float) $bc->quantity,
                                    'SALE_RETURN',
                                    $returnNumber,
                                    $user,
                                    "Retur sebagian {$sale->invoice_number} (Komponen bundle)"
                                );
                            }
                        }
                    } else {
                        $multiplier = 1.0;
                        if ($saleItem->unit_snapshot !== $product->unit) {
                            $conv = $product->unitConversions()->where('unit_name', $saleItem->unit_snapshot)->first();
                            $multiplier = $conv ? (float) $conv->multiplier : 1.0;
                        }
                        StockService::adjust(
                            $product,
                            $qty * $multiplier,
                            'SALE_RETURN',
                            $returnNumber,
                            $user,
                            "Retur penjualan {$sale->invoice_number}"
                        );
                    }
                }

                $preparedRows[] = [
                    'sale_item_id' => $saleItem->id,
                    'product_id' => $saleItem->product_id,
                    'quantity' => $qty,
                    'unit_price' => $effectiveUnitPrice,
                    'subtotal' => $lineRefund,
                ];
            }

            $alreadyRefunded = (int) SaleReturn::where('sale_id', $sale->id)->sum('total_refund');
            $totalRefund = min($totalRefund, max(0, (int) $sale->final_amount - $alreadyRefunded));

            $activeShift = CashierShift::where('cashier_id', $user->id)
                ->where('status', 'open')
                ->lockForUpdate()
                ->first();

            if ($validated['refund_method'] === 'CASH' && $activeShift) {
                $activeShift->increment('total_cash_returns', $totalRefund);
            } elseif ($validated['refund_method'] === 'CREDIT_NOTE' && $sale->receivable && $sale->receivable->remaining_balance > 0) {
                $receivable = CustomerReceivable::lockForUpdate()->find($sale->receivable->id);
                if ($receivable) {
                    $reduce = min($receivable->remaining_balance, $totalRefund);
                    $receivable->remaining_balance -= $reduce;
                    $receivable->status = $receivable->remaining_balance <= 0 ? 'PAID' : 'PARTIAL';
                    $receivable->save();
                }
            }

            $saleReturn = SaleReturn::create([
                'return_number' => $returnNumber,
                'sale_id' => $sale->id,
                'shift_id' => $activeShift?->id,
                'refund_method' => $validated['refund_method'],
                'total_refund' => $totalRefund,
                'points_restored' => 0,
                'reason' => $validated['reason'],
                'created_by' => $user->id,
            ]);

            foreach ($preparedRows as $r) {
                SaleReturnItem::create($r + ['sale_return_id' => $saleReturn->id]);
            }

            $sale->update(['has_returns' => true]);

            AuditLog::log('SALE_RETURN', 'Sale', $sale->id, null, [
                'return_number' => $returnNumber,
                'invoice' => $sale->invoice_number,
                'refund_method' => $validated['refund_method'],
                'total_refund' => $totalRefund,
                'reason' => $validated['reason'],
            ]);

            return redirect()->back()->with('success', "Retur {$returnNumber} sebesar Rp ".number_format($totalRefund, 0, ',', '.').' berhasil diproses.');
        });
    }
}
