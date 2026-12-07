<?php

use App\Http\Controllers\Owner\AuditLogController;
use App\Http\Controllers\Owner\BackupController;
use App\Http\Controllers\Owner\CashierController;
use App\Http\Controllers\Owner\CategoryController;
use App\Http\Controllers\Owner\ConsignmentController;
use App\Http\Controllers\Owner\CustomerController;
use App\Http\Controllers\Owner\DailyClosingController;
use App\Http\Controllers\Owner\DashboardController;
use App\Http\Controllers\Owner\ExpenseController;
use App\Http\Controllers\Owner\ProductController;
use App\Http\Controllers\Owner\PurchaseController;
use App\Http\Controllers\Owner\ReceivableController;
use App\Http\Controllers\Owner\ReportController;
use App\Http\Controllers\Owner\SettingController;
use App\Http\Controllers\Owner\StockConversionController;
use App\Http\Controllers\Owner\StockOpnameController;
use App\Http\Controllers\Owner\VoucherController;
use App\Http\Controllers\Pos\CashDropController;
use App\Http\Controllers\Pos\CashierShiftController;
use App\Http\Controllers\Pos\HeldCartController;
use App\Http\Controllers\Pos\PosController;
use App\Http\Controllers\Pos\SaleController;
use App\Http\Controllers\ProfileController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

// Root landing page: redirect ke modul sesuai role jika login, atau tampilkan Welcome/Login jika guest
Route::get('/', function () {
    if (auth()->check()) {
        if (auth()->user()->isOwner()) {
            return redirect()->route('owner.dashboard');
        }

        return redirect()->route('pos.index');
    }

    return Inertia::render('Welcome', [
        'canLogin' => true,
        'canRegister' => false,
    ]);
});

// Struk Cetak / E-Receipt Publik
Route::get('/receipt/{invoice}', [PosController::class, 'receipt'])->name('receipt.show')->middleware('signed');

// Modul Kasir (POS)
Route::middleware(['auth'])->group(function () {
    // Alur buka shift (tidak dicegat oleh ShiftGuard)
    Route::get('/pos/shifts/open', [CashierShiftController::class, 'openForm'])->name('pos.shifts.open');
    Route::post('/pos/shifts/open', [CashierShiftController::class, 'open'])->name('pos.shifts.store');

    // Verifikasi buka kunci idle POS (03.4) & log cetak ulang struk (03.7)
    Route::post('/pos/unlock', [PosController::class, 'verifyUnlock'])->name('pos.unlock')->middleware('throttle:15,1');
    Route::post('/pos/receipts/{invoice}/reprint', [PosController::class, 'logReprint'])->name('pos.receipts.reprint');

    // Riwayat Penjualan / Nota (void & retur diperiksa via Gate::allows / permission)
    Route::get('/sales', [SaleController::class, 'index'])->name('sales.index');
    Route::post('/sales/{id}/void', [SaleController::class, 'void'])->name('sales.void')->middleware('throttle:10,1');
    Route::post('/sales/{id}/return', [SaleController::class, 'returnItems'])->name('sales.return')->middleware('throttle:10,1');

    // Menu POS diproteksi ShiftGuard (harus sudah buka shift)
    Route::middleware(['shift.open'])->group(function () {
        Route::get('/pos', [PosController::class, 'index'])->name('pos.index');
        Route::post('/pos/checkout', [PosController::class, 'checkout'])->name('pos.checkout')->middleware('throttle:60,1');
        Route::post('/pos/vouchers/check', [VoucherController::class, 'validateCode'])->name('pos.vouchers.check')->middleware('throttle:60,1');
        Route::post('/pos/customers', [CustomerController::class, 'store'])->name('pos.customers.store')->middleware('throttle:30,1');

        // Tutup shift kasir (Blind cash-up)
        Route::get('/pos/shifts/close', [CashierShiftController::class, 'closeForm'])->name('pos.shifts.close');
        Route::post('/pos/shifts/close', [CashierShiftController::class, 'close'])->name('pos.shifts.close.store');

        // Setor uang laci ke brankas (Cash drop)
        Route::get('/pos/cash-drops/create', [CashDropController::class, 'create'])->name('pos.cash-drops.create');
        Route::post('/pos/cash-drops', [CashDropController::class, 'store'])->name('pos.cash-drops.store');

        // Parkir keranjang belanja (Held cart F3)
        Route::get('/pos/held-carts', [HeldCartController::class, 'index'])->name('pos.held-carts.index');
        Route::post('/pos/held-carts', [HeldCartController::class, 'store'])->name('pos.held-carts.store');
        Route::delete('/pos/held-carts/{id}', [HeldCartController::class, 'destroy'])->name('pos.held-carts.destroy');
    });
});

// Modul Pemilik Toko (Owner + izin spesifik untuk kasir senior via middleware role:owner,<permission>)
Route::middleware(['auth'])->prefix('owner')->name('owner.')->group(function () {
    Route::middleware(['role:owner'])->group(function () {
        Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');

        // Kategori Produk (01.1)
        Route::post('/categories', [CategoryController::class, 'store'])->name('categories.store');
        Route::put('/categories/{category}', [CategoryController::class, 'update'])->name('categories.update');
        Route::delete('/categories/{category}', [CategoryController::class, 'destroy'])->name('categories.destroy');

        // Pelanggan / Member (01.2)
        Route::get('/customers', [CustomerController::class, 'index'])->name('customers.index');
        Route::post('/customers', [CustomerController::class, 'store'])->name('customers.store');
        Route::put('/customers/{customer}', [CustomerController::class, 'update'])->name('customers.update');
        Route::delete('/customers/{customer}', [CustomerController::class, 'destroy'])->name('customers.destroy');

        // Manajemen Kasir & Izin + Tutup Shift Paksa & Selisih Kas (01.3, 03.5, 04.3, 06.2)
        Route::get('/cashiers', [CashierController::class, 'index'])->name('cashiers.index');
        Route::post('/cashiers', [CashierController::class, 'store'])->name('cashiers.store');
        Route::put('/cashiers/{user}', [CashierController::class, 'update'])->name('cashiers.update');
        Route::post('/shifts/{id}/force-close', [CashierShiftController::class, 'forceClose'])->name('shifts.force-close');
        Route::post('/shifts/{id}/resolve-discrepancy', [CashierShiftController::class, 'resolveDiscrepancy'])->name('shifts.resolve-discrepancy');

        // Pecah Satuan Dus ke Pcs
        Route::get('/conversions', [StockConversionController::class, 'index'])->name('conversions.index');
        Route::post('/conversions', [StockConversionController::class, 'store'])->name('conversions.store');

        // Buku Bon Utang Pelanggan (Kasbon Warung)
        Route::get('/receivables', [ReceivableController::class, 'index'])->name('receivables.index');
        Route::post('/receivables/{id}/pay', [ReceivableController::class, 'pay'])->name('receivables.pay');

        // Kulakan, Hutang Supplier, Retur Pembelian & CRUD Pemasok (01.4, 02.3, 02.4, 04.5)
        Route::get('/purchases', [PurchaseController::class, 'index'])->name('purchases.index');
        Route::post('/purchases', [PurchaseController::class, 'store'])->name('purchases.store');
        Route::post('/purchases/{id}/pay', [PurchaseController::class, 'payPayable'])->name('purchases.pay');
        Route::post('/purchases/{id}/return', [PurchaseController::class, 'returnPurchase'])->name('purchases.return');
        Route::post('/purchases/suppliers', [PurchaseController::class, 'storeSupplier'])->name('purchases.suppliers.store');
        Route::put('/purchases/suppliers/{id}', [PurchaseController::class, 'updateSupplier'])->name('purchases.suppliers.update');
        Route::delete('/purchases/suppliers/{id}', [PurchaseController::class, 'destroySupplier'])->name('purchases.suppliers.destroy');

        // Biaya Operasional & Kas Pemilik (Modal / Prive) (04.1)
        Route::get('/expenses', [ExpenseController::class, 'index'])->name('expenses.index');
        Route::post('/expenses', [ExpenseController::class, 'store'])->name('expenses.store');
        Route::delete('/expenses/{id}', [ExpenseController::class, 'destroy'])->name('expenses.destroy');
        Route::post('/expenses/cash-entries', [ExpenseController::class, 'storeCashEntry'])->name('expenses.cash-entries.store');

        // Makanan Titipan Warga (Konsinyasi) & CRUD Penitip (01.8, 04.6)
        Route::get('/consignments', [ConsignmentController::class, 'index'])->name('consignments.index');
        Route::post('/consignments/consignors', [ConsignmentController::class, 'storeConsignor'])->name('consignments.consignors.store');
        Route::put('/consignments/consignors/{id}', [ConsignmentController::class, 'updateConsignor'])->name('consignments.consignors.update');
        Route::delete('/consignments/consignors/{id}', [ConsignmentController::class, 'destroyConsignor'])->name('consignments.consignors.destroy');
        Route::post('/consignments/settlements', [ConsignmentController::class, 'storeSettlement'])->name('consignments.settlements.store');

        // Voucher & Promo Diskon (03.6)
        Route::get('/vouchers', [VoucherController::class, 'index'])->name('vouchers.index');
        Route::post('/vouchers', [VoucherController::class, 'store'])->name('vouchers.store');
        Route::put('/vouchers/{voucher}', [VoucherController::class, 'update'])->name('vouchers.update');
        Route::delete('/vouchers/{voucher}', [VoucherController::class, 'destroy'])->name('vouchers.destroy');

        // Tutup Buku Harian / Z-Report (04.2)
        Route::get('/daily-closings', [DailyClosingController::class, 'index'])->name('daily-closings.index');
        Route::post('/daily-closings', [DailyClosingController::class, 'store'])->name('daily-closings.store');

        // Audit Log Viewer (06.1)
        Route::get('/audit-logs', [AuditLogController::class, 'index'])->name('audit-logs.index');

        // Cadangan & Pemulihan Database (06.4)
        Route::get('/backup/database', [BackupController::class, 'downloadDatabase'])->name('backup.database');
        Route::get('/backup/list', [BackupController::class, 'listBackups'])->name('backup.list');
        Route::post('/backup/snapshot', [BackupController::class, 'createSavedBackup'])->name('backup.snapshot');
        Route::get('/backup/download/{filename}', [BackupController::class, 'downloadSavedBackup'])->name('backup.download');
        Route::post('/backup/restore', [BackupController::class, 'restoreDatabase'])->name('backup.restore');
    });

    // Produk & Kartu Stok (izinkan kasir dengan permission product.edit)
    Route::middleware(['role:owner,product.edit'])->group(function () {
        Route::get('/products/image-search', [ProductController::class, 'searchImages'])
            ->name('products.image-search')
            ->middleware('throttle:30,1');
        Route::get('/products/recycle-bin', [ProductController::class, 'recycleBin'])->name('products.recycle-bin');
        Route::post('/products/{id}/restore', [ProductController::class, 'restore'])->name('products.restore');
        Route::get('/products/{product}/mutations', [ProductController::class, 'mutations'])->name('products.mutations');
        Route::resource('products', ProductController::class)->except(['create', 'edit', 'show']);
    });

    // Stok Opname & Barang Rusak (izinkan kasir dengan permission stock.opname)
    Route::middleware(['role:owner,stock.opname'])->group(function () {
        Route::get('/stock-opnames', [StockOpnameController::class, 'index'])->name('stock-opnames.index');
        Route::post('/stock-opnames', [StockOpnameController::class, 'store'])->name('stock-opnames.store');
        Route::post('/stock-opnames/{id}/items', [StockOpnameController::class, 'updateItems'])->name('stock-opnames.items');
        Route::post('/stock-opnames/{id}/finalize', [StockOpnameController::class, 'finalize'])->name('stock-opnames.finalize');
        Route::post('/spoilages', [StockOpnameController::class, 'storeSpoilage'])->name('spoilages.store');
    });

    // Laporan Finansial & Ekspor CSV (izinkan kasir dengan permission report.view)
    Route::middleware(['role:owner,report.view'])->group(function () {
        Route::get('/reports', [ReportController::class, 'index'])->name('reports.index');
        Route::get('/reports/sales', [ReportController::class, 'sales'])->name('reports.sales');
        Route::get('/reports/profit-loss', [ReportController::class, 'profitLoss'])->name('reports.profit-loss');
        Route::get('/reports/cash-flow', [ReportController::class, 'cashFlow'])->name('reports.cash-flow');
        Route::get('/reports/export-sales', [BackupController::class, 'exportSalesCsv'])->name('reports.export-sales');
        Route::get('/reports/export/{type}', [BackupController::class, 'exportCsv'])->name('reports.export');
    });

    // Pengaturan Toko (izinkan kasir dengan permission setting.edit)
    Route::middleware(['role:owner,setting.edit'])->group(function () {
        Route::get('/settings', [SettingController::class, 'index'])->name('settings.index');
        Route::post('/settings', [SettingController::class, 'update'])->name('settings.update');
    });
});

// Profil Pengguna & Universal Dashboard Redirect
Route::middleware('auth')->group(function () {
    Route::get('/dashboard', function () {
        if (auth()->user()->isOwner()) {
            return redirect()->route('owner.dashboard');
        }

        return redirect()->route('pos.index');
    })->name('dashboard');

    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

require __DIR__.'/auth.php';
