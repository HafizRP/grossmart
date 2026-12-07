<?php

namespace App\Http\Controllers\Owner;

use App\Http\Controllers\Controller;
use App\Models\CashierShift;
use App\Models\CustomerReceivable;
use App\Models\Product;
use App\Models\Purchase;
use App\Models\Sale;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /**
     * Dashboard Ringkasan Finansial & Operasional Pemilik Toko
     */
    public function index(Request $request): Response
    {
        $today = now()->toDateString();

        $todaySales = Sale::whereDate('created_at', $today)
            ->where('status', 'COMPLETED')
            ->sum('final_amount');

        $todayCount = Sale::whereDate('created_at', $today)
            ->where('status', 'COMPLETED')
            ->count();

        $unpaidPayables = Purchase::whereIn('status', ['UNPAID', 'PARTIAL'])->sum('remaining_balance');
        $unpaidReceivables = CustomerReceivable::whereIn('status', ['UNPAID', 'PARTIAL'])->sum('remaining_balance');

        $lowStockQuery = Product::where('is_active', true)
            ->whereColumn('current_stock', '<=', 'min_stock_alert')
            ->where('product_type', '!=', 'BUNDLE');

        $lowStockCount = (clone $lowStockQuery)->count();

        $lowStockProducts = (clone $lowStockQuery)
            ->orderBy('current_stock')
            ->take(8)
            ->get()
            ->map(fn ($p) => [
                'id' => $p->id,
                'name' => $p->name,
                'sku' => $p->sku,
                'current_stock' => (float) $p->current_stock,
                'min_stock_alert' => (int) $p->min_stock_alert,
                'unit' => $p->unit,
            ])
            ->all();

        $expiringSoonCount = Product::where('is_active', true)
            ->whereNotNull('expiry_date')
            ->where('expiry_date', '<=', now()->addDays(30)->toDateString())
            ->count();

        $hangingShiftsCount = CashierShift::where('status', 'open')
            ->where('start_time', '<', now()->subHours(12))
            ->count();

        $recentTransactions = Sale::with(['cashier', 'customer', 'payments'])
            ->where('status', 'COMPLETED')
            ->latest('id')
            ->take(8)
            ->get()
            ->map(function ($sale) {
                $distinctMethods = $sale->payments->pluck('payment_method')->unique()->values();
                if ($distinctMethods->count() > 1) {
                    $paymentMethod = 'SPLIT';
                } elseif ($distinctMethods->count() === 1) {
                    $method = (string) $distinctMethods->first();
                    $paymentMethod = $method === 'TEMPO' ? 'RECEIVABLE' : $method;
                } else {
                    $paymentMethod = 'CASH';
                }

                return [
                    'id' => $sale->id,
                    'invoice_number' => $sale->invoice_number,
                    'cashier_name' => $sale->cashier ? $sale->cashier->name : 'Kasir',
                    'customer_name' => $sale->customer ? $sale->customer->name : null,
                    'total_amount' => (int) $sale->final_amount,
                    'payment_method' => $paymentMethod,
                    'created_at' => $sale->created_at->toIso8601String(),
                ];
            })
            ->all();

        // 09.3 Onboarding 3 langkah
        $onboarding = [
            'has_products' => Product::count() > 0,
            'has_cashiers' => User::where('role', 'cashier')->count() > 0,
            'has_shifts' => CashierShift::count() > 0,
        ];

        return Inertia::render('Owner/Dashboard', [
            'metrics' => [
                'today_revenue' => (int) $todaySales,
                'today_transactions_count' => $todayCount,
                'total_customer_receivables' => (int) $unpaidReceivables,
                'total_supplier_payables' => (int) $unpaidPayables,
                'low_stock_count' => $lowStockCount,
                'expiring_soon_count' => $expiringSoonCount,
                'hanging_shifts_count' => $hangingShiftsCount,
            ],
            'recent_transactions' => $recentTransactions,
            'low_stock_products' => $lowStockProducts,
            'onboarding' => $onboarding,
            'user_name' => $request->user()->name,
        ]);
    }
}
