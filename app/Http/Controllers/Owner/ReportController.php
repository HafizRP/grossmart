<?php

namespace App\Http\Controllers\Owner;

use App\Http\Controllers\Controller;
use App\Models\CashDrop;
use App\Models\CashEntry;
use App\Models\CashierShift;
use App\Models\ConsignmentSettlement;
use App\Models\CustomerReceivable;
use App\Models\Expense;
use App\Models\Product;
use App\Models\Purchase;
use App\Models\ReceivablePayment;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\SalePayment;
use App\Models\SaleReturn;
use App\Models\SpoilageLog;
use App\Models\SupplierPayablePayment;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class ReportController extends Controller
{
    /**
     * Ringkasan Laporan Terpadu, Nilai Persediaan & Pembanding Periode (Owner/Reports/Index)
     */
    public function index(Request $request): Response
    {
        $startDate = $request->query('start_date', now()->startOfMonth()->toDateString());
        $endDate = $request->query('end_date', now()->toDateString());
        $compare = $request->boolean('compare', true);

        $summary = $this->computePeriodSummary($startDate, $endDate);

        $comparison = null;
        if ($compare) {
            $startCarbon = Carbon::parse($startDate);
            $endCarbon = Carbon::parse($endDate);
            $days = max(1, (int) $startCarbon->diffInDays($endCarbon) + 1);
            $prevEnd = $startCarbon->copy()->subDay()->toDateString();
            $prevStart = $startCarbon->copy()->subDays($days)->toDateString();
            $prevSummary = $this->computePeriodSummary($prevStart, $prevEnd);

            $calcDelta = function (int $current, int $previous): ?float {
                if ($previous === 0) {
                    return $current === 0 ? 0.0 : null;
                }

                return round((($current - $previous) / abs($previous)) * 100, 1);
            };

            $comparison = [
                'prev_start_date' => $prevStart,
                'prev_end_date' => $prevEnd,
                'net_sales_prev' => $prevSummary['net_sales'],
                'net_sales_delta' => $calcDelta($summary['net_sales'], $prevSummary['net_sales']),
                'gross_profit_prev' => $prevSummary['gross_profit'],
                'gross_profit_delta' => $calcDelta($summary['gross_profit'], $prevSummary['gross_profit']),
                'net_profit_prev' => $prevSummary['net_profit'],
                'net_profit_delta' => $calcDelta($summary['net_profit'], $prevSummary['net_profit']),
                'transactions_prev' => $prevSummary['transactions_count'],
                'transactions_delta' => $calcDelta($summary['transactions_count'], $prevSummary['transactions_count']),
            ];
        }

        // Grafik harian (05.6)
        $dailyRows = Sale::whereDate('created_at', '>=', $startDate)
            ->whereDate('created_at', '<=', $endDate)
            ->where('status', 'COMPLETED')
            ->get(['created_at', 'grand_total', 'total_cost_price']);

        $dailyChart = $dailyRows->groupBy(fn ($s) => $s->created_at->toDateString())
            ->sortKeys()
            ->map(function ($rows, $date) {
                $rev = (int) $rows->sum('grand_total');
                $cogs = (int) $rows->sum('total_cost_price');

                return [
                    'date' => $date,
                    'revenue' => $rev,
                    'gross_profit' => $rev - $cogs,
                    'transactions' => $rows->count(),
                ];
            })
            ->values()
            ->all();

        // Nilai Persediaan / Stock Valuation + Dead Stock 30 hari (05.5)
        $recentSoldProductIds = SaleItem::whereHas('sale', function ($q) {
            $q->where('status', 'COMPLETED')
                ->where('created_at', '>=', now()->subDays(30));
        })->distinct()->pluck('product_id')->all();
        $soldLookup = array_flip($recentSoldProductIds);

        $inventoryProducts = Product::with('category')
            ->where('is_active', true)
            ->where('product_type', '!=', 'BUNDLE')
            ->get();

        $totalInventoryValue = 0;
        $byCategoryMap = [];
        $valuationItems = [];

        foreach ($inventoryProducts as $prod) {
            $val = (int) round((float) $prod->current_stock * (int) $prod->cost_price);
            $totalInventoryValue += $val;
            $catName = $prod->category?->name ?? 'Tanpa Kategori';

            if (! isset($byCategoryMap[$catName])) {
                $byCategoryMap[$catName] = ['category_name' => $catName, 'total_value' => 0, 'items_count' => 0];
            }
            $byCategoryMap[$catName]['total_value'] += $val;
            $byCategoryMap[$catName]['items_count']++;

            $isDeadStock = ((float) $prod->current_stock > 0) && ! isset($soldLookup[$prod->id]);
            $valuationItems[] = [
                'id' => $prod->id,
                'name' => $prod->name,
                'category_name' => $catName,
                'unit' => $prod->unit,
                'current_stock' => (float) $prod->current_stock,
                'cost_price' => (int) $prod->cost_price,
                'stock_value' => $val,
                'is_dead_stock' => $isDeadStock,
            ];
        }

        usort($valuationItems, fn ($a, $b) => $b['stock_value'] <=> $a['stock_value']);
        $byCategoryValuation = array_values($byCategoryMap);
        usort($byCategoryValuation, fn ($a, $b) => $b['total_value'] <=> $a['total_value']);

        // Daftar piutang pelanggan aktif
        $receivables = CustomerReceivable::with('customer')
            ->whereIn('status', ['UNPAID', 'PARTIAL'])
            ->orderByDesc('remaining_balance')
            ->get()
            ->map(function ($r) {
                return [
                    'id' => $r->id,
                    'customer_name' => $r->customer ? $r->customer->name : 'Pelanggan',
                    'phone' => $r->customer ? $r->customer->phone : null,
                    'total_debt' => (int) $r->remaining_balance,
                    'due_date' => $r->due_date ? $r->due_date->toDateString() : null,
                    'last_payment_date' => $r->updated_at ? $r->updated_at->toIso8601String() : null,
                ];
            })
            ->all();

        // Audit kas laci per shift
        $shifts = CashierShift::with('cashier')
            ->whereDate('start_time', '>=', $startDate)
            ->whereDate('start_time', '<=', $endDate)
            ->latest('id')
            ->take(30)
            ->get()
            ->map(function ($s) {
                return [
                    'id' => $s->id,
                    'cashier_name' => $s->cashier ? $s->cashier->name : 'Kasir',
                    'status' => $s->status,
                    'start_time' => $s->start_time->toIso8601String(),
                    'end_time' => $s->end_time ? $s->end_time->toIso8601String() : null,
                    'starting_cash' => (int) $s->starting_cash,
                    'total_cash_sales' => (int) $s->total_cash_sales,
                    'expected_cash' => $s->status === 'open' ? $s->calculateExpectedCashEnding() : (int) $s->expected_cash_ending,
                    'actual_cash' => $s->actual_cash_ending !== null ? (int) $s->actual_cash_ending : null,
                    'difference' => $s->cash_difference !== null ? (int) $s->cash_difference : null,
                    'difference_status' => $s->difference_status,
                    'difference_note' => $s->difference_note,
                ];
            })
            ->all();

        return Inertia::render('Owner/Reports/Index', [
            'summary' => $summary,
            'comparison' => $comparison,
            'daily_chart' => $dailyChart,
            'stock_valuation' => [
                'total_value' => $totalInventoryValue,
                'dead_stock_count' => count(array_filter($valuationItems, fn ($i) => $i['is_dead_stock'])),
                'by_category' => $byCategoryValuation,
                'items' => array_slice($valuationItems, 0, 100),
            ],
            'receivables' => $receivables,
            'shifts' => $shifts,
            'start_date' => $startDate,
            'end_date' => $endDate,
            'compare' => $compare,
            'user_name' => $request->user()->name,
        ]);
    }

    /**
     * Laporan Penjualan Harian / Per Transaksi (05.1)
     */
    public function sales(Request $request): Response
    {
        $startDate = $request->query('start_date', now()->startOfMonth()->toDateString());
        $endDate = $request->query('end_date', now()->toDateString());
        $methodFilter = $request->query('payment_method');
        $search = trim((string) $request->query('search', ''));

        $baseQuery = Sale::with(['cashier', 'customer', 'payments', 'returns'])
            ->whereDate('created_at', '>=', $startDate)
            ->whereDate('created_at', '<=', $endDate);

        if ($search !== '') {
            $baseQuery->where(function ($q) use ($search) {
                $q->where('invoice_number', 'like', "%{$search}%")
                    ->orWhereHas('customer', fn ($c) => $c->where('name', 'like', "%{$search}%"))
                    ->orWhereHas('cashier', fn ($c) => $c->where('name', 'like', "%{$search}%"));
            });
        }

        if ($methodFilter && in_array($methodFilter, ['CASH', 'TRANSFER', 'TEMPO'], true)) {
            $baseQuery->whereHas('payments', fn ($q) => $q->where('payment_method', $methodFilter));
        }

        $completedSaleIds = Sale::whereDate('created_at', '>=', $startDate)
            ->whereDate('created_at', '<=', $endDate)
            ->where('status', 'COMPLETED')
            ->pluck('id');

        $methodTotals = [
            'CASH' => (int) SalePayment::whereIn('sale_id', $completedSaleIds)->where('payment_method', 'CASH')->sum('amount'),
            'TRANSFER' => (int) SalePayment::whereIn('sale_id', $completedSaleIds)->where('payment_method', 'TRANSFER')->sum('amount'),
            'TEMPO' => (int) SalePayment::whereIn('sale_id', $completedSaleIds)->where('payment_method', 'TEMPO')->sum('amount'),
        ];

        $sales = $baseQuery->latest('id')->paginate(25)->withQueryString();
        $sales->getCollection()->transform(function ($sale) {
            $methods = $sale->payments->pluck('payment_method')->unique()->values();
            $pm = $methods->count() > 1 ? 'SPLIT' : ((string) ($methods->first() ?? 'CASH'));

            return [
                'id' => $sale->id,
                'invoice_number' => $sale->invoice_number,
                'created_at' => $sale->created_at->toIso8601String(),
                'cashier_name' => $sale->cashier?->name ?? 'Kasir',
                'customer_name' => $sale->customer?->name ?? 'Umum',
                'subtotal' => (int) $sale->subtotal,
                'discount' => (int) ($sale->discount + $sale->voucher_discount + $sale->points_discount_amount),
                'tax_amount' => (int) $sale->tax_amount,
                'rounding_amount' => (int) $sale->rounding_amount,
                'final_amount' => (int) $sale->final_amount,
                'total_cost_price' => (int) $sale->total_cost_price,
                'gross_profit' => (int) $sale->grand_total - (int) $sale->total_cost_price,
                'payment_method' => $pm,
                'status' => $sale->status,
                'has_returns' => (bool) $sale->has_returns,
                'total_refunded' => (int) $sale->returns->sum('total_refund'),
            ];
        });

        $summary = $this->computePeriodSummary($startDate, $endDate);

        return Inertia::render('Owner/Reports/Sales', [
            'sales' => $sales,
            'summary' => $summary,
            'method_totals' => $methodTotals,
            'filters' => [
                'start_date' => $startDate,
                'end_date' => $endDate,
                'payment_method' => $methodFilter,
                'search' => $search,
            ],
        ]);
    }

    /**
     * Laporan Laba Rugi & Margin per Produk/Kategori (05.1 + 05.3 + 05.7)
     */
    public function profitLoss(Request $request): Response
    {
        $startDate = $request->query('start_date', now()->startOfMonth()->toDateString());
        $endDate = $request->query('end_date', now()->toDateString());

        $summary = $this->computePeriodSummary($startDate, $endDate);

        $expensesByCategory = Expense::whereDate('created_at', '>=', $startDate)
            ->whereDate('created_at', '<=', $endDate)
            ->select('category', DB::raw('SUM(amount) as total_amount'), DB::raw('COUNT(*) as entries_count'))
            ->groupBy('category')
            ->orderByDesc('total_amount')
            ->get()
            ->map(fn ($e) => [
                'category' => $e->category,
                'total_amount' => (int) $e->total_amount,
                'entries_count' => (int) $e->entries_count,
            ])
            ->all();

        $spoilageList = SpoilageLog::with('product')
            ->whereDate('created_at', '>=', $startDate)
            ->whereDate('created_at', '<=', $endDate)
            ->latest('id')
            ->take(20)
            ->get()
            ->map(fn ($s) => [
                'id' => $s->id,
                'spoilage_number' => $s->spoilage_number,
                'product_name' => $s->product?->name ?? 'Produk',
                'quantity' => (float) $s->quantity,
                'total_loss_amount' => (int) $s->total_loss_amount,
                'reason' => $s->reason,
                'created_at' => $s->created_at?->toIso8601String(),
            ])
            ->all();

        // 05.3 Profitabilitas per Produk & Kategori
        $saleItems = SaleItem::with('product.category')
            ->whereHas('sale', function ($q) use ($startDate, $endDate) {
                $q->where('status', 'COMPLETED')
                    ->whereDate('created_at', '>=', $startDate)
                    ->whereDate('created_at', '<=', $endDate);
            })
            ->get();

        $byProduct = [];
        $byCategory = [];

        foreach ($saleItems as $si) {
            $pid = (int) $si->product_id;
            $qty = (float) $si->quantity;
            $revenue = (int) $si->subtotal;
            $cogs = (int) round((int) $si->cost_price_snapshot * $qty);
            $profit = $revenue - $cogs;
            $catName = $si->product?->category?->name ?? 'Tanpa Kategori';

            if (! isset($byProduct[$pid])) {
                $byProduct[$pid] = [
                    'product_id' => $pid,
                    'product_name' => $si->product_name_snapshot,
                    'category_name' => $catName,
                    'qty' => 0.0,
                    'revenue' => 0,
                    'cogs' => 0,
                    'profit' => 0,
                    'margin_percent' => 0.0,
                ];
            }
            $byProduct[$pid]['qty'] += $qty;
            $byProduct[$pid]['revenue'] += $revenue;
            $byProduct[$pid]['cogs'] += $cogs;
            $byProduct[$pid]['profit'] += $profit;

            if (! isset($byCategory[$catName])) {
                $byCategory[$catName] = [
                    'category_name' => $catName,
                    'qty' => 0.0,
                    'revenue' => 0,
                    'cogs' => 0,
                    'profit' => 0,
                    'margin_percent' => 0.0,
                ];
            }
            $byCategory[$catName]['qty'] += $qty;
            $byCategory[$catName]['revenue'] += $revenue;
            $byCategory[$catName]['cogs'] += $cogs;
            $byCategory[$catName]['profit'] += $profit;
        }

        $productMargins = array_map(function ($row) {
            $row['qty'] = round($row['qty'], 2);
            $row['margin_percent'] = $row['revenue'] > 0 ? round(($row['profit'] / $row['revenue']) * 100, 1) : 0.0;

            return $row;
        }, array_values($byProduct));
        usort($productMargins, fn ($a, $b) => $b['profit'] <=> $a['profit']);

        $categoryMargins = array_map(function ($row) {
            $row['qty'] = round($row['qty'], 2);
            $row['margin_percent'] = $row['revenue'] > 0 ? round(($row['profit'] / $row['revenue']) * 100, 1) : 0.0;

            return $row;
        }, array_values($byCategory));
        usort($categoryMargins, fn ($a, $b) => $b['profit'] <=> $a['profit']);

        return Inertia::render('Owner/Reports/ProfitLoss', [
            'summary' => $summary,
            'expenses_by_category' => $expensesByCategory,
            'spoilages' => $spoilageList,
            'product_margins' => $productMargins,
            'category_margins' => $categoryMargins,
            'start_date' => $startDate,
            'end_date' => $endDate,
        ]);
    }

    /**
     * Laporan Arus Kas & Audit Shift (05.1)
     */
    public function cashFlow(Request $request): Response
    {
        $startDate = $request->query('start_date', now()->startOfMonth()->toDateString());
        $endDate = $request->query('end_date', now()->toDateString());

        $completedSaleIds = Sale::whereDate('created_at', '>=', $startDate)
            ->whereDate('created_at', '<=', $endDate)
            ->where('status', 'COMPLETED')
            ->pluck('id');

        $cashSalesIn = (int) SalePayment::whereIn('sale_id', $completedSaleIds)->where('payment_method', 'CASH')->sum('amount');
        $transferSalesIn = (int) SalePayment::whereIn('sale_id', $completedSaleIds)->where('payment_method', 'TRANSFER')->sum('amount');
        $receivableCashIn = (int) ReceivablePayment::whereDate('created_at', '>=', $startDate)
            ->whereDate('created_at', '<=', $endDate)
            ->where('payment_method', 'CASH')
            ->sum('amount');
        $receivableTransferIn = (int) ReceivablePayment::whereDate('created_at', '>=', $startDate)
            ->whereDate('created_at', '<=', $endDate)
            ->where('payment_method', 'TRANSFER')
            ->sum('amount');
        $ownerModalIn = (int) CashEntry::whereDate('created_at', '>=', $startDate)
            ->whereDate('created_at', '<=', $endDate)
            ->where('direction', 'IN')
            ->sum('amount');

        $expensesDrawerOut = (int) Expense::whereDate('created_at', '>=', $startDate)
            ->whereDate('created_at', '<=', $endDate)
            ->where('source', 'CASHIER_DRAWER')
            ->sum('amount');
        $expensesOwnerOut = (int) Expense::whereDate('created_at', '>=', $startDate)
            ->whereDate('created_at', '<=', $endDate)
            ->where('source', 'OWNER_FUNDS')
            ->sum('amount');
        $purchasesDrawerOut = (int) Purchase::whereDate('purchase_date', '>=', $startDate)
            ->whereDate('purchase_date', '<=', $endDate)
            ->where('payment_source', 'CASHIER_DRAWER')
            ->sum('paid_amount');
        $purchasesOwnerOut = (int) Purchase::whereDate('purchase_date', '>=', $startDate)
            ->whereDate('purchase_date', '<=', $endDate)
            ->where('payment_source', 'OWNER_FUNDS')
            ->sum('paid_amount');
        $payablePaymentsOut = (int) SupplierPayablePayment::whereDate('created_at', '>=', $startDate)
            ->whereDate('created_at', '<=', $endDate)
            ->sum('amount');
        $ownerPriveOut = (int) CashEntry::whereDate('created_at', '>=', $startDate)
            ->whereDate('created_at', '<=', $endDate)
            ->where('direction', 'OUT')
            ->sum('amount');
        $saleReturnsCashOut = (int) SaleReturn::whereDate('created_at', '>=', $startDate)
            ->whereDate('created_at', '<=', $endDate)
            ->where('refund_method', 'CASH')
            ->sum('total_refund');
        $consignmentOut = (int) ConsignmentSettlement::whereDate('paid_at', '>=', $startDate)
            ->whereDate('paid_at', '<=', $endDate)
            ->where('status', 'PAID')
            ->sum('total_payable_amount');
        $cashDropsTotal = (int) CashDrop::whereDate('created_at', '>=', $startDate)
            ->whereDate('created_at', '<=', $endDate)
            ->sum('amount');

        $totalInflow = $cashSalesIn + $transferSalesIn + $receivableCashIn + $receivableTransferIn + $ownerModalIn;
        $totalOutflow = $expensesDrawerOut + $expensesOwnerOut + $purchasesDrawerOut + $purchasesOwnerOut
            + $payablePaymentsOut + $ownerPriveOut + $saleReturnsCashOut + $consignmentOut;

        $shifts = CashierShift::with('cashier')
            ->whereDate('start_time', '>=', $startDate)
            ->whereDate('start_time', '<=', $endDate)
            ->latest('id')
            ->take(50)
            ->get()
            ->map(fn ($s) => [
                'id' => $s->id,
                'cashier_name' => $s->cashier?->name ?? 'Kasir',
                'status' => $s->status,
                'start_time' => $s->start_time->toIso8601String(),
                'end_time' => $s->end_time?->toIso8601String(),
                'starting_cash' => (int) $s->starting_cash,
                'expected_cash' => $s->status === 'open' ? $s->calculateExpectedCashEnding() : (int) $s->expected_cash_ending,
                'actual_cash' => $s->actual_cash_ending !== null ? (int) $s->actual_cash_ending : null,
                'difference' => $s->cash_difference !== null ? (int) $s->cash_difference : null,
                'difference_status' => $s->difference_status,
                'difference_note' => $s->difference_note,
            ])
            ->all();

        $cashEntries = CashEntry::with('user')
            ->whereDate('created_at', '>=', $startDate)
            ->whereDate('created_at', '<=', $endDate)
            ->latest('id')
            ->take(50)
            ->get()
            ->map(fn ($e) => [
                'id' => $e->id,
                'entry_number' => $e->entry_number,
                'direction' => $e->direction,
                'category' => $e->category,
                'amount' => (int) $e->amount,
                'notes' => $e->notes,
                'user_name' => $e->user?->name ?? 'Owner',
                'created_at' => $e->created_at?->toIso8601String(),
            ])
            ->all();

        return Inertia::render('Owner/Reports/CashFlow', [
            'inflow' => [
                'cash_sales' => $cashSalesIn,
                'transfer_sales' => $transferSalesIn,
                'receivable_cash' => $receivableCashIn,
                'receivable_transfer' => $receivableTransferIn,
                'owner_modal' => $ownerModalIn,
                'total' => $totalInflow,
            ],
            'outflow' => [
                'expenses_drawer' => $expensesDrawerOut,
                'expenses_owner' => $expensesOwnerOut,
                'purchases_drawer' => $purchasesDrawerOut,
                'purchases_owner' => $purchasesOwnerOut,
                'payable_payments' => $payablePaymentsOut,
                'owner_prive' => $ownerPriveOut,
                'sale_returns_cash' => $saleReturnsCashOut,
                'consignment_settlements' => $consignmentOut,
                'cash_drops' => $cashDropsTotal,
                'total' => $totalOutflow,
            ],
            'net_cash_flow' => $totalInflow - $totalOutflow,
            'shifts' => $shifts,
            'cash_entries' => $cashEntries,
            'start_date' => $startDate,
            'end_date' => $endDate,
        ]);
    }

    /**
     * @return array<string, int>
     */
    private function computePeriodSummary(string $startDate, string $endDate): array
    {
        $completedQuery = Sale::whereDate('created_at', '>=', $startDate)
            ->whereDate('created_at', '<=', $endDate)
            ->where('status', 'COMPLETED');

        $transactionsCount = (clone $completedQuery)->count();
        $grossSales = (int) (clone $completedQuery)->sum('subtotal');
        $totalDiscount = (int) (
            (clone $completedQuery)->sum('discount')
            + (clone $completedQuery)->sum('voucher_discount')
            + (clone $completedQuery)->sum('points_discount_amount')
        );
        $totalTax = (int) (clone $completedQuery)->sum('tax_amount');
        $totalRounding = (int) (clone $completedQuery)->sum('rounding_amount');

        // 05.7: gunakan grand_total (tanpa rounding) & tanpa max(0, ...) agar rugi kotor tetap jujur
        $netSales = (int) (clone $completedQuery)->sum('grand_total');
        $totalCollected = (int) (clone $completedQuery)->sum('final_amount');
        $totalCogs = (int) (clone $completedQuery)->sum('total_cost_price');
        $grossProfit = $netSales - $totalCogs;

        $totalExpenses = (int) Expense::whereDate('created_at', '>=', $startDate)
            ->whereDate('created_at', '<=', $endDate)
            ->sum('amount');

        $totalSpoilageLoss = (int) SpoilageLog::whereDate('created_at', '>=', $startDate)
            ->whereDate('created_at', '<=', $endDate)
            ->sum('total_loss_amount');

        $writtenOffCashDiff = (int) CashierShift::whereDate('start_time', '>=', $startDate)
            ->whereDate('start_time', '<=', $endDate)
            ->where('difference_status', 'WRITTEN_OFF')
            ->sum('cash_difference');
        // cash_difference negatif berarti kurang kas (kerugian)
        $totalCashWriteoffLoss = $writtenOffCashDiff < 0 ? abs($writtenOffCashDiff) : -$writtenOffCashDiff;

        $totalReturns = (int) SaleReturn::whereDate('created_at', '>=', $startDate)
            ->whereDate('created_at', '<=', $endDate)
            ->sum('total_refund');

        $netProfit = $grossProfit - $totalExpenses - $totalSpoilageLoss - $totalCashWriteoffLoss;

        $totalReceivableOutstanding = (int) CustomerReceivable::whereIn('status', ['UNPAID', 'PARTIAL'])
            ->sum('remaining_balance');
        $totalPayableOutstanding = (int) Purchase::whereIn('status', ['UNPAID', 'PARTIAL'])
            ->sum('remaining_balance');

        return [
            'transactions_count' => $transactionsCount,
            'gross_sales' => $grossSales,
            'total_discount' => $totalDiscount,
            'total_tax' => $totalTax,
            'total_rounding' => $totalRounding,
            'net_sales' => $netSales,
            'total_collected' => $totalCollected,
            'total_cogs' => $totalCogs,
            'gross_profit' => $grossProfit,
            'total_expenses' => $totalExpenses,
            'total_spoilage_loss' => $totalSpoilageLoss,
            'total_cash_writeoff' => $totalCashWriteoffLoss,
            'total_returns' => $totalReturns,
            'net_profit' => $netProfit,
            'total_receivable_outstanding' => $totalReceivableOutstanding,
            'total_payable_outstanding' => $totalPayableOutstanding,
        ];
    }
}
