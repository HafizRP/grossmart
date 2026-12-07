<?php

namespace App\Http\Controllers\Owner;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\CashierShift;
use App\Models\Product;
use App\Models\Sequence;
use App\Models\SpoilageLog;
use App\Models\StockOpname;
use App\Models\StockOpnameItem;
use App\Services\StockService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class StockOpnameController extends Controller
{
    /**
     * Daftar Stok Opname & Catatan Barang Rusak / Kadaluarsa (02.1 + 02.2)
     */
    public function index(Request $request): Response
    {
        $opnames = StockOpname::with(['items.product', 'creator', 'finalizer'])
            ->latest('id')
            ->paginate(10, ['*'], 'opname_page')
            ->withQueryString();

        $spoilages = SpoilageLog::with(['product', 'creator'])
            ->latest('id')
            ->paginate(15, ['*'], 'spoilage_page')
            ->withQueryString();

        $products = Product::where('is_active', true)
            ->where('product_type', '!=', 'BUNDLE')
            ->orderBy('name')
            ->get(['id', 'name', 'unit', 'current_stock', 'cost_price', 'expiry_date']);

        $monthlyLoss = (int) SpoilageLog::where('created_at', '>=', now()->startOfMonth())->sum('total_loss_amount');

        return Inertia::render('Owner/StockOpnames/Index', [
            'opnames' => $opnames,
            'spoilages' => $spoilages,
            'products' => $products,
            'summary' => [
                'monthly_spoilage_loss' => $monthlyLoss,
                'spoilage_count' => SpoilageLog::count(),
                'opname_done_count' => StockOpname::where('status', 'DONE')->count(),
                'opname_draft_count' => StockOpname::where('status', 'DRAFT')->count(),
            ],
        ]);
    }

    /**
     * Buat Draft Stok Opname Baru (Snapshot stok sistem saat ini) (02.1)
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'opname_date' => 'required|date',
            'notes' => 'nullable|string|max:500',
            'product_ids' => 'nullable|array',
            'product_ids.*' => 'exists:products,id',
        ]);

        $user = $request->user();

        return DB::transaction(function () use ($validated, $user) {
            $opnameNumber = Sequence::nextNumber('OPN');

            $opname = StockOpname::create([
                'opname_number' => $opnameNumber,
                'opname_date' => $validated['opname_date'],
                'status' => 'DRAFT',
                'notes' => $validated['notes'] ?? null,
                'created_by' => $user->id,
            ]);

            $productQuery = Product::where('is_active', true)->where('product_type', '!=', 'BUNDLE');
            if (! empty($validated['product_ids'])) {
                $productQuery->whereIn('id', $validated['product_ids']);
            }
            $products = $productQuery->orderBy('name')->get();

            foreach ($products as $prod) {
                StockOpnameItem::create([
                    'stock_opname_id' => $opname->id,
                    'product_id' => $prod->id,
                    'system_qty' => (float) $prod->current_stock,
                    'physical_qty' => (float) $prod->current_stock,
                    'difference' => 0,
                ]);
            }

            AuditLog::log('CREATE', 'StockOpname', $opname->id, null, [
                'opname_number' => $opnameNumber,
                'items_count' => $products->count(),
            ]);

            return redirect()->back()->with('success', "Draft stok opname {$opnameNumber} berhasil dibuat ({$products->count()} produk).");
        });
    }

    /**
     * Update qty fisik item pada draft opname (02.1)
     */
    public function updateItems(Request $request, $id)
    {
        $validated = $request->validate([
            'items' => 'required|array|min:1',
            'items.*.id' => 'required|exists:stock_opname_items,id',
            'items.*.physical_qty' => 'required|numeric|min:0',
            'items.*.notes' => 'nullable|string|max:255',
        ]);

        return DB::transaction(function () use ($validated, $id) {
            $opname = StockOpname::lockForUpdate()->findOrFail($id);

            if ($opname->status === 'DONE') {
                return redirect()->back()->withErrors(['message' => 'Stok opname yang sudah selesai tidak dapat diubah.']);
            }

            foreach ($validated['items'] as $row) {
                $item = StockOpnameItem::where('stock_opname_id', $opname->id)
                    ->where('id', $row['id'])
                    ->firstOrFail();

                $physical = (float) $row['physical_qty'];
                $item->update([
                    'physical_qty' => $physical,
                    'difference' => round($physical - (float) $item->system_qty, 2),
                    'notes' => $row['notes'] ?? $item->notes,
                ]);
            }

            return redirect()->back()->with('success', "Angka hitung fisik opname {$opname->opname_number} berhasil disimpan.");
        });
    }

    /**
     * Finalisasi Stok Opname: tulis mutasi OPNAME & kunci status DONE (02.1)
     */
    public function finalize(Request $request, $id)
    {
        $user = $request->user();

        return DB::transaction(function () use ($request, $id, $user) {
            $opname = StockOpname::with('items.product')->lockForUpdate()->findOrFail($id);

            if ($opname->status === 'DONE') {
                return redirect()->back()->withErrors(['message' => 'Stok opname ini sudah difinalisasi sebelumnya.']);
            }

            // Opsional: terima update items sekaligus saat finalize
            if ($request->has('items') && is_array($request->items)) {
                foreach ($request->items as $row) {
                    if (empty($row['id']) || ! isset($row['physical_qty'])) {
                        continue;
                    }
                    $item = StockOpnameItem::where('stock_opname_id', $opname->id)
                        ->where('id', $row['id'])
                        ->first();
                    if ($item) {
                        $physical = max(0.0, (float) $row['physical_qty']);
                        $item->update([
                            'physical_qty' => $physical,
                            'difference' => round($physical - (float) $item->system_qty, 2),
                            'notes' => $row['notes'] ?? $item->notes,
                        ]);
                    }
                }
                $opname->load('items.product');
            }

            $adjustedCount = 0;
            foreach ($opname->items as $item) {
                if ($item->physical_qty === null || ! $item->product) {
                    continue;
                }

                $mutation = StockService::setPhysicalStock(
                    $item->product,
                    (float) $item->physical_qty,
                    $opname->opname_number,
                    $user,
                    $item->notes ? "Stok Opname: {$item->notes}" : "Penyesuaian Stok Opname {$opname->opname_number}"
                );

                if ($mutation) {
                    $adjustedCount++;
                }
            }

            $opname->update([
                'status' => 'DONE',
                'finalized_by' => $user->id,
                'finalized_at' => now(),
            ]);

            AuditLog::log('FINALIZE', 'StockOpname', $opname->id, ['status' => 'DRAFT'], [
                'opname_number' => $opname->opname_number,
                'adjusted_products' => $adjustedCount,
                'finalized_by' => $user->name,
            ]);

            return redirect()->back()->with('success', "Stok opname {$opname->opname_number} selesai. {$adjustedCount} produk disesuaikan.");
        });
    }

    /**
     * Catat Barang Rusak / Kadaluarsa / Basi (Spoilage) (02.2)
     */
    public function storeSpoilage(Request $request)
    {
        $validated = $request->validate([
            'product_id' => 'required|exists:products,id',
            'quantity' => 'required|numeric|min:0.01',
            'reason' => 'required|string|min:3|max:255',
        ]);

        $user = $request->user();

        return DB::transaction(function () use ($validated, $user) {
            $product = Product::where('id', $validated['product_id'])->lockForUpdate()->firstOrFail();

            if ($product->product_type === 'BUNDLE') {
                return redirect()->back()->withErrors(['product_id' => 'Catat kerusakan langsung pada produk komponen, bukan paket bundle.']);
            }

            $qty = (float) $validated['quantity'];
            $spoilageNumber = Sequence::nextNumber('RSK');

            StockService::adjust(
                $product,
                -$qty,
                'SPOILAGE',
                $spoilageNumber,
                $user,
                "Barang rusak/kadaluarsa: {$validated['reason']}",
                'quantity'
            );

            $activeShift = CashierShift::where('cashier_id', $user->id)
                ->where('status', 'open')
                ->first();

            $costSnapshot = (int) $product->cost_price;
            $lossAmount = (int) round($qty * $costSnapshot);

            $spoilage = SpoilageLog::create([
                'spoilage_number' => $spoilageNumber,
                'product_id' => $product->id,
                'quantity' => $qty,
                'cost_price_snapshot' => $costSnapshot,
                'total_loss_amount' => $lossAmount,
                'reason' => $validated['reason'],
                'shift_id' => $activeShift?->id,
                'created_by' => $user->id,
            ]);

            AuditLog::log('SPOILAGE', 'SpoilageLog', $spoilage->id, null, [
                'spoilage_number' => $spoilageNumber,
                'product' => $product->name,
                'quantity' => $qty,
                'total_loss_amount' => $lossAmount,
                'reason' => $validated['reason'],
            ]);

            return redirect()->back()->with('success', "Kerusakan {$product->name} ({$spoilageNumber}) dicatat. Nilai kerugian HPP: Rp ".number_format($lossAmount, 0, ',', '.').'.');
        });
    }
}
