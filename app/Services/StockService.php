<?php

namespace App\Services;

use App\Models\Product;
use App\Models\StockMutation;
use App\Models\User;
use Illuminate\Validation\ValidationException;

class StockService
{
    /**
     * Sesuaikan stok produk secara atomik (harus dijalankan di dalam DB::transaction).
     * Mengunci baris produk, mencegah stok negatif, dan mencatat StockMutation.
     */
    public static function adjust(
        Product $product,
        float $delta,
        string $type,
        ?string $referenceNumber,
        User $user,
        ?string $note = null,
        string $errorField = 'items'
    ): StockMutation {
        $locked = Product::where('id', $product->id)->lockForUpdate()->firstOrFail();

        $before = (float) $locked->current_stock;
        $after = round($before + $delta, 2);

        if ($after < 0) {
            throw ValidationException::withMessages([
                $errorField => "Stok tidak mencukupi untuk: {$locked->name}. Sisa: {$before}",
            ]);
        }

        $locked->current_stock = $after;
        $locked->save();

        // Sinkronkan instance caller agar pembacaan $product->current_stock tetap akurat
        $product->current_stock = $after;

        return StockMutation::create([
            'product_id' => $locked->id,
            'type' => $type,
            'quantity_change' => $delta,
            'stock_before' => $before,
            'stock_after' => $after,
            'reference_number' => $referenceNumber,
            'note' => $note,
            'created_by' => $user->id,
            'created_at' => now(),
        ]);
    }

    /**
     * Set stok fisik produk pada proses Stock Opname.
     */
    public static function setPhysicalStock(
        Product $product,
        float $physicalQty,
        string $referenceNumber,
        User $user,
        ?string $note = null
    ): ?StockMutation {
        $locked = Product::where('id', $product->id)->lockForUpdate()->firstOrFail();
        $before = (float) $locked->current_stock;
        $delta = round($physicalQty - $before, 2);

        if ($delta === 0.0) {
            return null;
        }

        if ($physicalQty < 0) {
            throw ValidationException::withMessages([
                'items' => "Stok fisik tidak boleh negatif untuk {$locked->name}.",
            ]);
        }

        $locked->current_stock = $physicalQty;
        $locked->save();
        $product->current_stock = $physicalQty;

        return StockMutation::create([
            'product_id' => $locked->id,
            'type' => 'OPNAME',
            'quantity_change' => $delta,
            'stock_before' => $before,
            'stock_after' => $physicalQty,
            'reference_number' => $referenceNumber,
            'note' => $note,
            'created_by' => $user->id,
            'created_at' => now(),
        ]);
    }
}
