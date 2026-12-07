<?php

namespace App\Http\Controllers\Owner;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\CashEntry;
use App\Models\CashierShift;
use App\Models\CustomerReceivable;
use App\Models\DailyClosing;
use App\Models\Expense;
use App\Models\Purchase;
use App\Models\ReceivablePayment;
use App\Models\Sale;
use App\Models\SalePayment;
use App\Models\SaleReturn;
use App\Models\SpoilageLog;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DailyClosingController extends Controller
{
    public function index(Request $request): Response
    {
        $selectedDate = $request->query('date', now()->toDateString());

        $closings = DailyClosing::with('closer')
            ->orderByDesc('closing_date')
            ->paginate(15)
            ->withQueryString();

        $preview = $this->buildSnapshot($selectedDate);
        $alreadyClosed = DailyClosing::whereDate('closing_date', $selectedDate)->first();

        return Inertia::render('Owner/DailyClosings/Index', [
            'closings' => $closings,
            'selected_date' => $selectedDate,
            'preview' => $preview,
            'already_closed' => $alreadyClosed,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'closing_date' => 'required|date',
        ]);

        $date = $validated['closing_date'];

        if (DailyClosing::whereDate('closing_date', $date)->exists()) {
            return redirect()->back()->withErrors(['closing_date' => "Tutup buku untuk tanggal {$date} sudah pernah dilakukan."]);
        }

        $openShifts = CashierShift::where('status', 'open')
            ->whereDate('start_time', '<=', $date)
            ->count();

        if ($openShifts > 0) {
            return redirect()->back()->withErrors([
                'closing_date' => "Masih ada {$openShifts} shift kasir yang belum ditutup. Tutup semua shift terlebih dahulu.",
            ]);
        }

        $snapshot = $this->buildSnapshot($date);

        $closing = DailyClosing::create([
            'closing_date' => $date,
            'total_transactions' => $snapshot['total_transactions'],
            'gross_sales' => $snapshot['gross_sales'],
            'total_discount' => $snapshot['total_discount'],
            'total_tax' => $snapshot['total_tax'],
            'net_sales' => $snapshot['net_sales'],
            'total_cash_in' => $snapshot['total_cash_in'],
            'total_cash_out' => $snapshot['total_cash_out'],
            'total_cash_difference' => $snapshot['total_cash_difference'],
            'new_receivables' => $snapshot['new_receivables'],
            'new_payables' => $snapshot['new_payables'],
            'snapshot' => $snapshot,
            'closed_by' => $request->user()->id,
            'closed_at' => now(),
        ]);

        AuditLog::log('DAILY_CLOSING', 'DailyClosing', $closing->id, null, [
            'closing_date' => $date,
            'net_sales' => $snapshot['net_sales'],
            'total_transactions' => $snapshot['total_transactions'],
        ]);

        return redirect()->back()->with('success', "Tutup buku harian (Z-Report) tanggal {$date} berhasil disimpan.");
    }

    private function buildSnapshot(string $date): array
    {
        $salesQuery = Sale::whereDate('created_at', $date)->where('status', 'COMPLETED');

        $totalTransactions = (clone $salesQuery)->count();
        $grossSales = (int) (clone $salesQuery)->sum('subtotal');
        $totalDiscount = (int) ((clone $salesQuery)->sum('discount') + (clone $salesQuery)->sum('voucher_discount') + (clone $salesQuery)->sum('points_discount_amount'));
        $totalTax = (int) (clone $salesQuery)->sum('tax_amount');
        $netSales = (int) (clone $salesQuery)->sum('final_amount');
        $totalCogs = (int) (clone $salesQuery)->sum('total_cost_price');

        $saleIds = (clone $salesQuery)->pluck('id');
        $cashSales = (int) SalePayment::whereIn('sale_id', $saleIds)->where('payment_method', 'CASH')->sum('amount');
        $transferSales = (int) SalePayment::whereIn('sale_id', $saleIds)->where('payment_method', 'TRANSFER')->sum('amount');
        $receivableCashIn = (int) ReceivablePayment::whereDate('created_at', $date)->where('payment_method', 'CASH')->sum('amount');
        $modalIn = (int) CashEntry::whereDate('created_at', $date)->where('direction', 'IN')->sum('amount');

        $cashExpenses = (int) Expense::whereDate('created_at', $date)->where('source', 'CASHIER_DRAWER')->sum('amount');
        $priveOut = (int) CashEntry::whereDate('created_at', $date)->where('direction', 'OUT')->sum('amount');
        $drawerPurchase = (int) Purchase::whereDate('purchase_date', $date)->where('payment_source', 'CASHIER_DRAWER')->sum('paid_amount');
        $cashReturns = (int) SaleReturn::whereDate('created_at', $date)->where('refund_method', 'CASH')->sum('total_refund');

        $shifts = CashierShift::whereDate('start_time', $date)->get();
        $cashDiff = (int) $shifts->sum('cash_difference');

        $newReceivables = (int) CustomerReceivable::whereDate('created_at', $date)->sum('remaining_balance');
        $newPayables = (int) Purchase::whereDate('purchase_date', $date)->sum('remaining_balance');
        $spoilageLoss = (int) SpoilageLog::whereDate('created_at', $date)->sum('total_loss_amount');

        return [
            'date' => $date,
            'total_transactions' => $totalTransactions,
            'gross_sales' => $grossSales,
            'total_discount' => $totalDiscount,
            'total_tax' => $totalTax,
            'net_sales' => $netSales,
            'total_cogs' => $totalCogs,
            'cash_sales' => $cashSales,
            'transfer_sales' => $transferSales,
            'receivable_cash_in' => $receivableCashIn,
            'modal_in' => $modalIn,
            'total_cash_in' => $cashSales + $receivableCashIn + $modalIn,
            'cash_expenses' => $cashExpenses,
            'prive_out' => $priveOut,
            'drawer_purchase' => $drawerPurchase,
            'cash_returns' => $cashReturns,
            'total_cash_out' => $cashExpenses + $priveOut + $drawerPurchase + $cashReturns,
            'total_cash_difference' => $cashDiff,
            'shifts_count' => $shifts->count(),
            'open_shifts_count' => $shifts->where('status', 'open')->count(),
            'new_receivables' => $newReceivables,
            'new_payables' => $newPayables,
            'spoilage_loss' => $spoilageLoss,
        ];
    }
}
