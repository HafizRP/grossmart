<?php

namespace App\Http\Controllers\Owner;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\CashierShift;
use App\Models\Product;
use App\Models\Purchase;
use App\Models\PurchaseItem;
use App\Models\PurchaseReturn;
use App\Models\PurchaseReturnItem;
use App\Models\Sequence;
use App\Models\Supplier;
use App\Models\SupplierPayablePayment;
use App\Services\StockService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class PurchaseController extends Controller
{
    /**
     * Tampilkan Halaman Riwayat Kulakan / Penerimaan Barang Masuk
     */
    public function index(Request $request): Response
    {
        $purchases = Purchase::with([
            'supplier',
            'items.product',
            'creator',
            'payablePayments.creator',
            'returns.items',
        ])
            ->latest('id')
            ->paginate(15)
            ->withQueryString();

        $suppliers = Supplier::where('is_active', true)->orderBy('name')->get();
        $products = Product::where('is_active', true)
            ->where('product_type', '!=', 'BUNDLE')
            ->orderBy('name')
            ->get(['id', 'name', 'unit', 'cost_price', 'current_stock', 'barcode']);

        $openShift = CashierShift::with('cashier')->where('status', 'open')->latest('id')->first();

        $currentMonth = now()->startOfMonth();
        $monthlyTotal = (int) Purchase::whereDate('purchase_date', '>=', $currentMonth)->sum('total_amount');
        $unpaidPayables = (int) Purchase::whereIn('status', ['UNPAID', 'PARTIAL'])->sum('remaining_balance');
        $totalPurchasesCount = Purchase::count();

        return Inertia::render('Owner/Purchases/Index', [
            'purchases' => $purchases,
            'suppliers' => $suppliers,
            'products' => $products,
            'open_shift' => $openShift ? [
                'id' => $openShift->id,
                'cashier_name' => $openShift->cashier?->name ?? 'Kasir',
                'expected_cash' => $openShift->calculateExpectedCashEnding(),
            ] : null,
            'summary' => [
                'monthly_total' => $monthlyTotal,
                'unpaid_payables' => $unpaidPayables,
                'total_count' => $totalPurchasesCount,
            ],
        ]);
    }

    /**
     * Simpan Faktur Kulakan & Tambah Stok Rak Atomik (04.5 + 08.1)
     */
    public function store(Request $request)
    {
        $request->validate([
            'supplier_id' => 'nullable|exists:suppliers,id',
            'purchase_date' => 'required|date',
            'invoice_number' => 'nullable|string|max:100',
            'paid_amount' => 'required|integer|min:0',
            'payment_source' => 'nullable|in:CASHIER_DRAWER,OWNER_FUNDS',
            'notes' => 'nullable|string|max:500',
            'items' => 'required|array|min:1',
            'items.*.product_id' => 'required|exists:products,id',
            'items.*.quantity' => 'required|numeric|min:0.01',
            'items.*.cost_price' => 'required|integer|min:0',
        ]);

        $user = $request->user();
        $paymentSource = $request->input('payment_source', 'OWNER_FUNDS');

        return DB::transaction(function () use ($request, $user, $paymentSource) {
            $invoiceNumber = $request->invoice_number ?: Sequence::nextNumber('KUL');
            $supplier = $request->supplier_id ? Supplier::find($request->supplier_id) : null;

            $totalAmount = 0;
            $preparedItems = [];

            foreach ($request->items as $item) {
                $qty = (float) $item['quantity'];
                $cost = (int) $item['cost_price'];
                $subtotal = (int) round($qty * $cost);
                $totalAmount += $subtotal;

                $product = Product::where('id', $item['product_id'])->lockForUpdate()->firstOrFail();

                StockService::adjust(
                    $product,
                    $qty,
                    'PURCHASE',
                    $invoiceNumber,
                    $user,
                    'Penerimaan barang kulakan ('.($supplier ? $supplier->name : 'Supplier Umum').')'
                );

                $product->update(['cost_price' => $cost]);

                $preparedItems[] = [
                    'product_id' => $product->id,
                    'product_name_snapshot' => $product->name,
                    'unit_snapshot' => $product->unit,
                    'cost_price' => $cost,
                    'quantity' => $qty,
                    'subtotal' => $subtotal,
                ];
            }

            $paidAmount = min((int) $request->paid_amount, $totalAmount);
            $remaining = max(0, $totalAmount - $paidAmount);
            $status = $remaining === 0 ? 'PAID' : ($paidAmount > 0 ? 'PARTIAL' : 'UNPAID');

            if ($remaining > 0 && ! $supplier) {
                return redirect()->back()->withErrors([
                    'supplier_id' => 'Pembelian tempo (belum lunas) wajib memilih pemasok terdaftar.',
                ]);
            }

            $shift = null;
            if ($paymentSource === 'CASHIER_DRAWER' && $paidAmount > 0) {
                $shift = CashierShift::where('status', 'open')->lockForUpdate()->latest('id')->first();
                if (! $shift) {
                    return redirect()->back()->withErrors([
                        'payment_source' => 'Tidak ada shift kasir yang sedang aktif untuk pembayaran dari laci kasir.',
                    ]);
                }
                $drawerBalance = $shift->calculateExpectedCashEnding();
                if ($paidAmount > $drawerBalance) {
                    return redirect()->back()->withErrors([
                        'paid_amount' => 'Saldo kas laci shift aktif (Rp '.number_format($drawerBalance, 0, ',', '.').') tidak mencukupi.',
                    ]);
                }
                $shift->increment('total_supplier_paid_from_drawer', $paidAmount);
            }

            $purchase = Purchase::create([
                'invoice_number' => $invoiceNumber,
                'supplier_id' => $supplier?->id,
                'purchase_date' => $request->purchase_date,
                'total_amount' => $totalAmount,
                'paid_amount' => $paidAmount,
                'remaining_balance' => $remaining,
                'status' => $status,
                'payment_source' => $paymentSource,
                'shift_id' => $shift?->id,
                'notes' => $request->notes,
                'created_by' => $user->id,
            ]);

            foreach ($preparedItems as $pItem) {
                $pItem['purchase_id'] = $purchase->id;
                PurchaseItem::create($pItem);
            }

            AuditLog::log('CREATE', 'Purchase', $purchase->id, null, [
                'invoice' => $invoiceNumber,
                'total_amount' => $totalAmount,
                'paid_amount' => $paidAmount,
                'payment_source' => $paymentSource,
                'supplier' => $supplier ? $supplier->name : 'Supplier Umum',
            ]);

            return redirect()->route('owner.purchases.index')->with('success', "Faktur kulakan {$invoiceNumber} berhasil dicatat dan stok barang bertambah.");
        });
    }

    /**
     * Bayar Hutang Supplier / Cicilan Faktur Kulakan (02.4)
     */
    public function payPayable(Request $request, $id)
    {
        $validated = $request->validate([
            'amount' => 'required|integer|min:1',
            'payment_method' => 'required|in:CASH,TRANSFER',
            'payment_source' => 'nullable|in:CASHIER_DRAWER,OWNER_FUNDS',
            'notes' => 'nullable|string|max:255',
        ]);

        $user = $request->user();
        $paymentSource = $validated['payment_source'] ?? 'OWNER_FUNDS';

        return DB::transaction(function () use ($validated, $id, $user, $paymentSource) {
            $purchase = Purchase::with('supplier')->lockForUpdate()->findOrFail($id);

            if ($purchase->status === 'PAID' || $purchase->remaining_balance <= 0) {
                return redirect()->back()->withErrors(['amount' => 'Faktur kulakan ini sudah lunas.']);
            }
            if (! $purchase->supplier_id) {
                return redirect()->back()->withErrors(['amount' => 'Faktur tanpa pemasok terdaftar tidak mendukung cicilan.']);
            }

            $amount = (int) $validated['amount'];
            if ($amount > $purchase->remaining_balance) {
                return redirect()->back()->withErrors([
                    'amount' => 'Nominal pembayaran melebihi sisa hutang (Rp '.number_format($purchase->remaining_balance, 0, ',', '.').').',
                ]);
            }

            $shift = null;
            if ($validated['payment_method'] === 'CASH' && $paymentSource === 'CASHIER_DRAWER') {
                $shift = CashierShift::where('status', 'open')->lockForUpdate()->latest('id')->first();
                if (! $shift) {
                    return redirect()->back()->withErrors([
                        'payment_source' => 'Tidak ada shift kasir aktif untuk pembayaran dari laci kasir.',
                    ]);
                }
                $drawerBalance = $shift->calculateExpectedCashEnding();
                if ($amount > $drawerBalance) {
                    return redirect()->back()->withErrors([
                        'amount' => 'Saldo kas laci shift aktif tidak mencukupi.',
                    ]);
                }
                $shift->increment('total_supplier_paid_from_drawer', $amount);
            }

            $receiptNumber = Sequence::nextNumber('PAY');

            SupplierPayablePayment::create([
                'receipt_number' => $receiptNumber,
                'purchase_id' => $purchase->id,
                'supplier_id' => $purchase->supplier_id,
                'amount' => $amount,
                'payment_method' => $validated['payment_method'],
                'notes' => $validated['notes'] ?? null,
                'created_by' => $user->id,
                'shift_id' => $shift?->id,
            ]);

            $purchase->paid_amount += $amount;
            $purchase->remaining_balance -= $amount;
            $purchase->status = $purchase->remaining_balance <= 0 ? 'PAID' : 'PARTIAL';
            $purchase->save();

            AuditLog::log('PAYMENT', 'Purchase', $purchase->id, null, [
                'receipt_number' => $receiptNumber,
                'invoice' => $purchase->invoice_number,
                'amount' => $amount,
                'remaining' => $purchase->remaining_balance,
            ]);

            return redirect()->back()->with('success', "Pembayaran hutang {$purchase->invoice_number} sebesar Rp ".number_format($amount, 0, ',', '.')." berhasil dicatat ({$receiptNumber}).");
        });
    }

    /**
     * Retur Pembelian ke Supplier (02.3)
     */
    public function returnPurchase(Request $request, $id)
    {
        $validated = $request->validate([
            'reason' => 'required|string|min:3|max:500',
            'items' => 'required|array|min:1',
            'items.*.purchase_item_id' => 'required|integer|exists:purchase_items,id',
            'items.*.quantity' => 'required|numeric|min:0.01',
        ]);

        $user = $request->user();

        return DB::transaction(function () use ($validated, $id, $user) {
            $purchase = Purchase::with(['items', 'returns.items'])->lockForUpdate()->findOrFail($id);
            $returnNumber = Sequence::nextNumber('PR');

            $totalReturnAmount = 0;
            $preparedRows = [];

            foreach ($validated['items'] as $row) {
                $pItem = $purchase->items->firstWhere('id', (int) $row['purchase_item_id']);
                if (! $pItem) {
                    return redirect()->back()->withErrors(['items' => 'Barang tidak termasuk dalam faktur kulakan ini.']);
                }

                $qty = (float) $row['quantity'];
                $alreadyReturned = (float) PurchaseReturnItem::whereIn('return_id', $purchase->returns->pluck('id'))
                    ->where('product_id', $pItem->product_id)
                    ->sum('quantity');
                $maxQty = round((float) $pItem->quantity - $alreadyReturned, 2);

                if ($qty > $maxQty) {
                    return redirect()->back()->withErrors([
                        'items' => "Jumlah retur {$pItem->product_name_snapshot} melebihi sisa faktur ({$maxQty}).",
                    ]);
                }

                $product = Product::where('id', $pItem->product_id)->lockForUpdate()->firstOrFail();

                StockService::adjust(
                    $product,
                    -$qty,
                    'PURCHASE_RETURN',
                    $returnNumber,
                    $user,
                    "Retur kulakan {$purchase->invoice_number}: {$validated['reason']}",
                    'items'
                );

                $subtotal = (int) round($qty * $pItem->cost_price);
                $totalReturnAmount += $subtotal;

                $preparedRows[] = [
                    'product_id' => $product->id,
                    'product_name_snapshot' => $pItem->product_name_snapshot,
                    'unit_snapshot' => $pItem->unit_snapshot,
                    'cost_price' => $pItem->cost_price,
                    'quantity' => $qty,
                    'subtotal' => $subtotal,
                ];
            }

            $purchaseReturn = PurchaseReturn::create([
                'return_number' => $returnNumber,
                'purchase_id' => $purchase->id,
                'supplier_id' => $purchase->supplier_id,
                'total_amount' => $totalReturnAmount,
                'reason' => $validated['reason'],
                'status' => 'COMPLETED',
                'created_by' => $user->id,
            ]);

            foreach ($preparedRows as $r) {
                PurchaseReturnItem::create($r + ['return_id' => $purchaseReturn->id]);
            }

            // Kurangi sisa hutang supplier jika faktur belum lunas
            if ($purchase->remaining_balance > 0) {
                $reduceDebt = min($purchase->remaining_balance, $totalReturnAmount);
                $purchase->remaining_balance -= $reduceDebt;
                $purchase->status = $purchase->remaining_balance <= 0 ? 'PAID' : ($purchase->paid_amount > 0 ? 'PARTIAL' : 'UNPAID');
                $purchase->save();
            }

            AuditLog::log('PURCHASE_RETURN', 'Purchase', $purchase->id, null, [
                'return_number' => $returnNumber,
                'invoice' => $purchase->invoice_number,
                'total_amount' => $totalReturnAmount,
                'reason' => $validated['reason'],
            ]);

            return redirect()->back()->with('success', "Retur pembelian {$returnNumber} senilai Rp ".number_format($totalReturnAmount, 0, ',', '.').' berhasil diproses.');
        });
    }

    /**
     * Tambah Data Pemasok / Distributor Cepat (01.4)
     */
    public function storeSupplier(Request $request)
    {
        $request->validate([
            'name' => ['required', 'string', 'max:255', Rule::unique('suppliers', 'name')->whereNull('deleted_at')],
            'phone' => 'nullable|string|max:50',
            'address' => 'nullable|string|max:255',
        ]);

        $supplier = Supplier::create([
            'name' => $request->name,
            'phone' => $request->phone,
            'address' => $request->address,
            'is_active' => true,
        ]);

        AuditLog::log('CREATE', 'Supplier', $supplier->id, null, ['name' => $supplier->name]);

        return redirect()->back()->with('success', "Pemasok {$supplier->name} berhasil didaftarkan.");
    }

    /**
     * Perbarui Data Pemasok (01.4)
     */
    public function updateSupplier(Request $request, $id)
    {
        $supplier = Supplier::findOrFail($id);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255', Rule::unique('suppliers', 'name')->ignore($supplier->id)->whereNull('deleted_at')],
            'phone' => 'nullable|string|max:50',
            'address' => 'nullable|string|max:255',
        ]);

        $old = $supplier->only(['name', 'phone', 'address']);
        $supplier->update($validated);

        AuditLog::log('UPDATE', 'Supplier', $supplier->id, $old, $validated);

        return redirect()->back()->with('success', "Data pemasok {$supplier->name} berhasil diperbarui.");
    }

    /**
     * Hapus Pemasok (01.4)
     */
    public function destroySupplier($id)
    {
        $supplier = Supplier::findOrFail($id);

        if (Purchase::where('supplier_id', $supplier->id)->whereIn('status', ['UNPAID', 'PARTIAL'])->exists()) {
            return redirect()->back()->withErrors(['message' => 'Pemasok tidak dapat dihapus karena masih memiliki hutang kulakan belum lunas.']);
        }

        $name = $supplier->name;
        $supplier->delete();

        AuditLog::log('DELETE', 'Supplier', $id, ['name' => $name], null);

        return redirect()->back()->with('success', "Pemasok {$name} berhasil dihapus.");
    }
}
