<?php

namespace App\Http\Controllers\Owner;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\CashierShift;
use App\Models\CustomerReceivable;
use App\Models\ReceivablePayment;
use App\Models\Sequence;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class ReceivableController extends Controller
{
    /**
     * Tampilkan Daftar Buku Bon Utang Pelanggan
     */
    public function index(Request $request): Response
    {
        $status = $request->query('status');
        $search = $request->query('search');
        $overdueOnly = $request->boolean('overdue');

        $query = CustomerReceivable::with(['customer', 'sale.cashier', 'payments.receiver'])
            ->latest('id');

        if ($status && in_array($status, ['UNPAID', 'PARTIAL', 'PAID'])) {
            $query->where('status', $status);
        }

        if ($overdueOnly) {
            $query->whereIn('status', ['UNPAID', 'PARTIAL'])
                ->whereNotNull('due_date')
                ->where('due_date', '<', now()->toDateString());
        }

        if ($search) {
            $query->whereHas('customer', function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%");
            });
        }

        $receivables = $query->paginate(20)->withQueryString();

        $totalOutstanding = (int) CustomerReceivable::whereIn('status', ['UNPAID', 'PARTIAL'])->sum('remaining_balance');
        $totalCustomersCount = CustomerReceivable::whereIn('status', ['UNPAID', 'PARTIAL'])->distinct('customer_id')->count('customer_id');
        $overdueCount = CustomerReceivable::whereIn('status', ['UNPAID', 'PARTIAL'])
            ->whereNotNull('due_date')
            ->where('due_date', '<', now()->toDateString())
            ->count();

        return Inertia::render('Owner/Receivables/Index', [
            'receivables' => $receivables,
            'summary' => [
                'total_outstanding' => $totalOutstanding,
                'customers_count' => $totalCustomersCount,
                'overdue_count' => $overdueCount,
            ],
            'filters' => [
                'status' => $status,
                'search' => $search,
                'overdue' => $overdueOnly,
            ],
        ]);
    }

    /**
     * Catat Setoran Cicilan / Pelunasan Bon Utang Pelanggan
     */
    public function pay(Request $request, $id)
    {
        $request->validate([
            'amount' => 'required|integer|min:1',
            'payment_method' => 'required|in:CASH,TRANSFER',
            'notes' => 'nullable|string|max:255',
        ]);

        $user = $request->user();

        return DB::transaction(function () use ($request, $id, $user) {
            $receivable = CustomerReceivable::with('customer')->lockForUpdate()->findOrFail($id);

            if ($receivable->status === 'PAID' || $receivable->remaining_balance <= 0) {
                return redirect()->back()->withErrors(['amount' => 'Bon utang ini sudah lunas.']);
            }

            $payAmount = (int) $request->amount;
            if ($payAmount > $receivable->remaining_balance) {
                return redirect()->back()->withErrors([
                    'amount' => "Nominal pembayaran (Rp {$payAmount}) melebihi sisa utang (Rp {$receivable->remaining_balance}).",
                ]);
            }

            $receiptNumber = Sequence::nextNumber('RCV');

            $activeShift = CashierShift::where('cashier_id', $user->id)
                ->where('status', 'open')
                ->lockForUpdate()
                ->first();

            ReceivablePayment::create([
                'receipt_number' => $receiptNumber,
                'receivable_id' => $receivable->id,
                'customer_id' => $receivable->customer_id,
                'amount' => $payAmount,
                'payment_method' => $request->payment_method,
                'notes' => $request->notes ?? 'Pelunasan bon kasir',
                'received_by' => $user->id,
                'shift_id' => $activeShift?->id,
            ]);

            // 04.6: catat di total_receivable_cash_paid (bukan total_cash_sales agar omzet tidak double-count)
            if ($request->payment_method === 'CASH' && $activeShift) {
                $activeShift->increment('total_receivable_cash_paid', $payAmount);
            }

            $receivable->decrement('remaining_balance', $payAmount);
            $receivable->refresh();

            $receivable->status = $receivable->remaining_balance <= 0 ? 'PAID' : 'PARTIAL';
            $receivable->save();

            AuditLog::log('PAYMENT', 'CustomerReceivable', $receivable->id, null, [
                'receipt_number' => $receiptNumber,
                'amount' => $payAmount,
                'payment_method' => $request->payment_method,
                'customer' => $receivable->customer ? $receivable->customer->name : 'Pelanggan',
                'remaining' => $receivable->remaining_balance,
            ]);

            return redirect()->back()->with('success', 'Pembayaran bon sebesar Rp '.number_format($payAmount, 0, ',', '.')." berhasil dicatat dengan No. {$receiptNumber}.");
        });
    }
}
