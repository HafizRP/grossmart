<?php

namespace App\Services;

use App\Models\AppSetting;
use App\Models\AuditLog;
use App\Models\CashierShift;
use App\Models\Customer;
use App\Models\CustomerPointMutation;
use App\Models\CustomerReceivable;
use App\Models\Product;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\SalePayment;
use App\Models\Sequence;
use App\Models\User;
use App\Models\Voucher;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;

class SaleService
{
    /**
     * Proses checkout atomik. Harga SELALU dihitung ulang di server.
     *
     * @param  array<string, mixed>  $data  payload tervalidasi CheckoutRequest
     */
    public function checkout(User $user, array $data): Sale
    {
        return DB::transaction(function () use ($user, $data) {
            // 03.1 Idempotensi: jika client_uuid sudah pernah diproses, kembalikan nota yang sama
            $clientUuid = ! empty($data['client_uuid']) ? trim((string) $data['client_uuid']) : null;
            if ($clientUuid) {
                $existing = Sale::with(['items', 'payments', 'customer', 'voucher'])
                    ->where('client_uuid', $clientUuid)
                    ->first();
                if ($existing) {
                    return $existing;
                }
            }

            $shift = CashierShift::where('cashier_id', $user->id)
                ->where('status', 'open')
                ->lockForUpdate()
                ->firstOrFail();

            $customer = ! empty($data['customer_id'])
                ? Customer::lockForUpdate()->find($data['customer_id'])
                : null;

            $invoiceNumber = Sequence::nextNumber('TRX');
            $subtotal = 0;
            $totalCost = 0;
            $items = [];

            foreach ($data['items'] as $row) {
                $product = Product::where('id', $row['product_id'])
                    ->where('is_active', true)
                    ->lockForUpdate()
                    ->first();

                if (! $product) {
                    $this->fail('items', 'Produk tidak tersedia atau nonaktif.');
                }

                $qty = (float) $row['quantity'];
                [$unitName, $multiplier, $unitPrice] = $this->resolvePrice($product, $row['unit_name'] ?? null, $qty);

                $lineDiscount = (int) ($row['discount'] ?? 0);
                $gross = (int) round($unitPrice * $qty);
                if ($lineDiscount > $gross) {
                    $this->fail('items', "Diskon {$product->name} melebihi harga.");
                }

                $lineCost = $this->deductStock($product, $qty * $multiplier, $invoiceNumber, $user);
                $totalCost += $lineCost;
                $unitCostSnapshot = $qty > 0 ? (int) round($lineCost / $qty) : (int) $product->cost_price;

                $subtotal += $gross - $lineDiscount;
                $items[] = [
                    'product_id' => $product->id,
                    'product_name_snapshot' => $product->name,
                    'unit_snapshot' => $unitName,
                    'cost_price_snapshot' => $unitCostSnapshot,
                    'selling_price_snapshot' => $unitPrice,
                    'quantity' => $qty,
                    'discount' => $lineDiscount,
                    'subtotal' => $gross - $lineDiscount,
                ];
            }

            $discount = (int) ($data['discount'] ?? 0);
            $discountReason = ! empty($data['discount_reason']) ? trim((string) $data['discount_reason']) : null;
            if ($discount > 0 && AppSetting::get('require_discount_reason', 'false') === 'true' && ! $discountReason) {
                $this->fail('discount_reason', 'Alasan diskon wajib diisi.');
            }

            // 03.6 Voucher / promo tervalidasi server
            $voucher = null;
            $voucherDiscount = 0;
            if (! empty($data['voucher_code'])) {
                $code = strtoupper(trim((string) $data['voucher_code']));
                $voucher = Voucher::where('code', $code)->lockForUpdate()->first();
                if (! $voucher) {
                    $this->fail('voucher_code', 'Kode voucher tidak ditemukan.');
                }
                [$valid, $reason] = $voucher->isValidForAmount($subtotal);
                if (! $valid) {
                    $this->fail('voucher_code', $reason ?? 'Voucher tidak valid.');
                }
                $voucherDiscount = $voucher->calculateDiscount($subtotal);
            }

            $pointsRedeemed = (int) ($data['points_redeemed'] ?? 0);
            $pointsDiscount = $pointsRedeemed * (int) AppSetting::get('points_redeem_value', '100');

            if ($pointsRedeemed > 0 && (! $customer || $customer->loyalty_points < $pointsRedeemed)) {
                $this->fail('points_redeemed', 'Poin pelanggan tidak mencukupi untuk ditukarkan.');
            }
            if ($discount + $voucherDiscount + $pointsDiscount > $subtotal) {
                $this->fail('discount', 'Total diskon dan potongan melebihi total belanja.');
            }

            // 03.3 Pajak / PPN opsional
            $taxEnabled = AppSetting::get('tax_enabled', 'false') === 'true';
            $taxRate = $taxEnabled ? max(0.0, (float) AppSetting::get('tax_rate', '0')) : 0.0;
            $taxBase = max(0, $subtotal - $discount - $voucherDiscount - $pointsDiscount);
            $taxAmount = ($taxEnabled && $taxRate > 0) ? (int) round($taxBase * ($taxRate / 100)) : 0;

            $rounding = (int) ($data['rounding_amount'] ?? 0);
            $grandTotal = $taxBase + $taxAmount;
            $finalAmount = $grandTotal + $rounding;

            $earnPer = (int) AppSetting::get('points_earn_per_amount', '10000');
            $pointsEarned = ($customer && $earnPer > 0) ? (int) floor($finalAmount / $earnPer) : 0;

            $paid = ['CASH' => 0, 'TRANSFER' => 0, 'TEMPO' => 0];
            foreach ($data['payments'] as $pm) {
                $paid[$pm['payment_method']] += (int) $pm['amount'];
            }
            if (array_sum($paid) !== $finalAmount) {
                $this->fail('payments', 'Total pembayaran harus sama dengan total tagihan.');
            }

            if ($paid['TEMPO'] > 0) {
                $this->assertCreditAllowed($customer, $paid['TEMPO']);
            }

            $cashReceived = (int) ($data['cash_received'] ?? $paid['CASH']);
            if ($cashReceived < $paid['CASH']) {
                $this->fail('cash_received', 'Uang tunai diterima kurang dari porsi tunai.');
            }

            $sale = Sale::create([
                'invoice_number' => $invoiceNumber,
                'client_uuid' => $clientUuid,
                'cashier_id' => $user->id,
                'customer_id' => $customer?->id,
                'shift_id' => $shift->id,
                'subtotal' => $subtotal,
                'discount' => $discount,
                'voucher_id' => $voucher?->id,
                'voucher_discount' => $voucherDiscount,
                'discount_reason' => $discountReason,
                'points_discount_amount' => $pointsDiscount,
                'points_redeemed' => $pointsRedeemed,
                'points_earned' => $pointsEarned,
                'tax_amount' => $taxAmount,
                'tax_rate' => $taxRate,
                'rounding_amount' => $rounding,
                'grand_total' => $grandTotal,
                'final_amount' => $finalAmount,
                'total_cost_price' => $totalCost,
                'cash_received' => $cashReceived,
                'cash_change' => $cashReceived - $paid['CASH'],
                'status' => 'COMPLETED',
            ]);

            if ($voucher) {
                $voucher->increment('used_count');
            }

            foreach ($items as $item) {
                SaleItem::create($item + ['sale_id' => $sale->id]);
            }
            foreach ($data['payments'] as $pm) {
                SalePayment::create([
                    'sale_id' => $sale->id,
                    'payment_method' => $pm['payment_method'],
                    'amount' => $pm['amount'],
                    'payment_reference' => $pm['payment_reference'] ?? null,
                ]);
            }

            if ($paid['TEMPO'] > 0) {
                CustomerReceivable::create([
                    'sale_id' => $sale->id,
                    'customer_id' => $customer->id,
                    'total_amount' => $finalAmount,
                    'down_payment' => $paid['CASH'] + $paid['TRANSFER'],
                    'remaining_balance' => $paid['TEMPO'],
                    'status' => 'UNPAID',
                    'due_date' => $data['tempo_due_date'] ?? now()->addDays(14)->toDateString(),
                ]);
            }

            if ($customer) {
                $this->mutatePoints($customer, $sale, -$pointsRedeemed, 'REDEEM', "Tukar poin pada transaksi {$invoiceNumber}");
                $this->mutatePoints($customer, $sale, $pointsEarned, 'EARN', "Bonus poin belanja {$invoiceNumber}");
            }

            // Uang tunai transaksi tempo dicatat sebagai DP, bukan penjualan tunai (cegah double count).
            if ($paid['CASH'] > 0) {
                $shift->increment($paid['TEMPO'] > 0 ? 'total_down_payment_cash' : 'total_cash_sales', $paid['CASH']);
            }
            if ($paid['TRANSFER'] > 0) {
                $shift->increment('total_transfer_sales', $paid['TRANSFER']);
            }

            AuditLog::log('SALE', 'Sale', $sale->id, null, [
                'invoice' => $invoiceNumber,
                'final_amount' => $finalAmount,
                'tax_amount' => $taxAmount,
                'voucher_discount' => $voucherDiscount,
                'items_count' => count($items),
                'cashier' => $user->name,
            ]);

            return $sale->load(['items', 'payments', 'customer', 'voucher']);
        });
    }

    /**
     * @return array{0: string, 1: float, 2: int} [unit, pengali stok, harga satuan]
     */
    private function resolvePrice(Product $product, ?string $unitName, float $qty): array
    {
        if ($unitName && $unitName !== $product->unit) {
            $conv = $product->unitConversions()->where('unit_name', $unitName)->first();
            if (! $conv) {
                $this->fail('items', "Satuan {$unitName} tidak dikenal untuk {$product->name}.");
            }

            return [$conv->unit_name, (float) $conv->multiplier, (int) $conv->selling_price];
        }

        $tier = $product->priceTiers()->where('min_quantity', '<=', $qty)->orderByDesc('min_quantity')->first();

        return [$product->unit, 1.0, (int) ($tier?->unit_price ?? $product->selling_price)];
    }

    /** Kurangi stok (bundle: per komponen). Return total HPP. */
    private function deductStock(Product $product, float $baseQty, string $ref, User $user): int
    {
        if ($product->product_type !== 'BUNDLE') {
            $this->moveStock($product, $baseQty, $ref, $user, null);

            return (int) round($product->cost_price * $baseQty);
        }

        $cost = 0;
        $components = $product->bundleComponents()->get();
        if ($components->isEmpty()) {
            $this->fail('items', "Paket {$product->name} belum memiliki komponen produk.");
        }

        foreach ($components as $bc) {
            $comp = Product::where('id', $bc->item_product_id)->lockForUpdate()->firstOrFail();
            $need = $baseQty * (float) $bc->quantity;
            $this->moveStock($comp, $need, $ref, $user, "Penjualan paket hemat ({$product->name})");
            $cost += (int) round($comp->cost_price * $need);
        }

        return $cost;
    }

    private function moveStock(Product $product, float $qty, string $ref, User $user, ?string $note): void
    {
        StockService::adjust($product, -$qty, 'SALE', $ref, $user, $note, 'items');

        if ($product->min_stock_alert > 0 && $product->current_stock <= $product->min_stock_alert) {
            Log::warning('Stok produk menipis setelah transaksi', [
                'product_id' => $product->id,
                'product_name' => $product->name,
                'current_stock' => $product->current_stock,
                'min_stock_alert' => $product->min_stock_alert,
                'invoice' => $ref,
            ]);
        }
    }

    private function assertCreditAllowed(?Customer $customer, int $tempo): void
    {
        if (! $customer) {
            $this->fail('payments', 'Pembayaran tempo (bon) wajib memilih data pelanggan.');
        }

        $outstanding = (int) CustomerReceivable::where('customer_id', $customer->id)
            ->whereIn('status', ['UNPAID', 'PARTIAL'])
            ->sum('remaining_balance');

        if ($customer->credit_limit > 0 && $outstanding + $tempo > $customer->credit_limit) {
            $this->fail('payments', 'Melebihi batas bon pelanggan.');
        }
    }

    private function mutatePoints(Customer $customer, Sale $sale, int $change, string $type, string $note): void
    {
        if ($change === 0) {
            return;
        }

        $customer->increment('loyalty_points', $change);
        CustomerPointMutation::create([
            'customer_id' => $customer->id,
            'sale_id' => $sale->id,
            'type' => $type,
            'points_change' => $change,
            'points_balance_after' => $customer->loyalty_points,
            'notes' => $note,
            'created_at' => now(),
        ]);
    }

    private function fail(string $field, string $message): never
    {
        Log::warning('Validasi checkout POS gagal', [
            'field' => $field,
            'message' => $message,
            'user_id' => auth()->id(),
        ]);

        throw ValidationException::withMessages([$field => $message]);
    }
}
