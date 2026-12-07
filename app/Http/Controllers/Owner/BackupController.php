<?php

namespace App\Http\Controllers\Owner;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\ConsignmentSettlement;
use App\Models\CustomerReceivable;
use App\Models\Purchase;
use App\Models\Sale;
use App\Models\StockMutation;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class BackupController extends Controller
{
    /**
     * Daftar file cadangan otomatis/manual yang tersimpan di storage/app/backups (06.4)
     */
    public function listBackups()
    {
        $disk = Storage::disk('local');
        if (! $disk->exists('backups')) {
            return response()->json(['backups' => []]);
        }

        $files = collect($disk->files('backups'))
            ->filter(fn ($f) => str_ends_with($f, '.sqlite') || str_ends_with($f, '.sql'))
            ->map(fn ($f) => [
                'name' => basename($f),
                'size_bytes' => $disk->size($f),
                'last_modified' => date('c', $disk->lastModified($f)),
            ])
            ->sortByDesc('last_modified')
            ->values()
            ->all();

        return response()->json(['backups' => $files]);
    }

    /**
     * Buat snapshot backup ke storage sekarang (06.4)
     */
    public function createSavedBackup(Request $request)
    {
        Artisan::call('db:backup');
        AuditLog::log('BACKUP', 'Database', null, null, [
            'action' => 'manual_snapshot',
            'user' => $request->user()->name,
        ]);

        return redirect()->back()->with('success', 'Cadangan database berhasil disimpan di server.');
    }

    /**
     * Unduh file cadangan yang tersimpan di storage/app/backups/{name}
     */
    public function downloadSavedBackup(string $filename)
    {
        $safe = basename($filename);
        $path = storage_path('app/private/backups/'.$safe);
        if (! file_exists($path)) {
            $path = storage_path('app/backups/'.$safe);
        }
        if (! file_exists($path)) {
            abort(404, 'File backup tidak ditemukan.');
        }

        return response()->download($path, $safe);
    }

    /**
     * Pulihkan Database dari file backup (06.4)
     */
    public function restoreDatabase(Request $request)
    {
        $request->validate([
            'backup_file' => 'required|file|max:51200',
            'confirm_text' => 'required|in:RESTORE',
        ], [
            'confirm_text.in' => 'Ketik RESTORE persis dengan huruf kapital untuk konfirmasi.',
        ]);

        $file = $request->file('backup_file');
        $ext = strtolower($file->getClientOriginalExtension());
        $driver = DB::connection()->getDriverName();

        // Buat cadangan otomatis sebelum menimpa
        Artisan::call('db:backup');

        if ($driver === 'sqlite') {
            if ($ext !== 'sqlite' && $ext !== 'db') {
                return redirect()->back()->withErrors(['backup_file' => 'Database berjalan di SQLite; unggah berkas .sqlite yang valid.']);
            }
            $header = file_get_contents($file->getRealPath(), false, null, 0, 16);
            if ($header !== "SQLite format 3\0") {
                return redirect()->back()->withErrors(['backup_file' => 'Berkas bukan database SQLite yang valid.']);
            }
            $dbPath = DB::connection()->getDatabaseName();
            if (! $dbPath || $dbPath === ':memory:') {
                return redirect()->back()->withErrors(['backup_file' => 'Restore tidak didukung untuk database in-memory.']);
            }

            DB::disconnect();
            copy($file->getRealPath(), $dbPath);
            DB::reconnect();

            AuditLog::log('RESTORE', 'Database', null, null, [
                'driver' => 'sqlite',
                'file' => $file->getClientOriginalName(),
                'user' => $request->user()->name,
            ]);

            return redirect()->back()->with('success', 'Database SQLite berhasil dipulihkan. Cadangan pra-restore telah disimpan otomatis.');
        }

        if (in_array($driver, ['mysql', 'mariadb'], true)) {
            if ($ext !== 'sql') {
                return redirect()->back()->withErrors(['backup_file' => 'Database berjalan di MySQL; unggah berkas .sql yang valid.']);
            }
            $sql = file_get_contents($file->getRealPath());
            if ($sql === false || trim($sql) === '') {
                return redirect()->back()->withErrors(['backup_file' => 'Berkas SQL kosong atau tidak terbaca.']);
            }

            DB::unprepared($sql);

            AuditLog::log('RESTORE', 'Database', null, null, [
                'driver' => $driver,
                'file' => $file->getClientOriginalName(),
                'user' => $request->user()->name,
            ]);

            return redirect()->back()->with('success', 'Database MySQL berhasil dipulihkan.');
        }

        return redirect()->back()->withErrors(['backup_file' => 'Driver database saat ini tidak mendukung restore otomatis.']);
    }

    /**
     * Unduh File Cadangan Database Toko (SQLite atau MySQL/MariaDB)
     */
    public function downloadDatabase(Request $request)
    {
        $driver = DB::connection()->getDriverName();

        if ($driver === 'sqlite') {
            $dbPath = DB::connection()->getDatabaseName();
            if (! $dbPath || $dbPath === ':memory:' || ! file_exists($dbPath)) {
                $dbPath = database_path('database.sqlite');
            }

            if (! file_exists($dbPath)) {
                return redirect()->back()->withErrors(['message' => 'Berkas database SQLite tidak ditemukan pada peladen.']);
            }

            AuditLog::log('BACKUP', 'Database', null, null, [
                'action' => 'download_sqlite',
                'user' => $request->user()->name,
            ]);

            $fileName = 'grossmart_backup_'.now()->format('Y-m-d_His').'.sqlite';

            return response()->download($dbPath, $fileName, [
                'Content-Type' => 'application/x-sqlite3',
            ]);
        }

        if (in_array($driver, ['mysql', 'mariadb'], true)) {
            AuditLog::log('BACKUP', 'Database', null, null, [
                'action' => 'download_sql',
                'driver' => $driver,
                'user' => $request->user()->name,
            ]);

            $fileName = 'grossmart_backup_'.now()->format('Y-m-d_His').'.sql';

            return response()->streamDownload(function () {
                $pdo = DB::connection()->getPdo();
                $out = fopen('php://output', 'w');
                fwrite($out, "-- Grossmart SQL Backup\n-- Generated: ".now()->toIso8601String()."\nSET FOREIGN_KEY_CHECKS=0;\n\n");

                $tables = $pdo->query('SHOW TABLES')->fetchAll(\PDO::FETCH_COLUMN);
                foreach ($tables as $table) {
                    $safeTable = str_replace('`', '``', (string) $table);
                    $createRow = $pdo->query("SHOW CREATE TABLE `{$safeTable}`")->fetch(\PDO::FETCH_NUM);
                    if (! empty($createRow[1])) {
                        fwrite($out, "DROP TABLE IF EXISTS `{$safeTable}`;\n{$createRow[1]};\n\n");
                    }

                    $stmt = $pdo->query("SELECT * FROM `{$safeTable}`");
                    $rows = $stmt->fetchAll(\PDO::FETCH_ASSOC);
                    if (empty($rows)) {
                        continue;
                    }

                    $columns = array_map(fn ($col) => '`'.str_replace('`', '``', (string) $col).'`', array_keys($rows[0]));
                    $colList = implode(', ', $columns);

                    foreach (array_chunk($rows, 100) as $chunk) {
                        $valuesSql = [];
                        foreach ($chunk as $row) {
                            $vals = array_map(function ($v) use ($pdo) {
                                if ($v === null) {
                                    return 'NULL';
                                }

                                return $pdo->quote((string) $v);
                            }, array_values($row));
                            $valuesSql[] = '('.implode(', ', $vals).')';
                        }
                        fwrite($out, "INSERT INTO `{$safeTable}` ({$colList}) VALUES\n".implode(",\n", $valuesSql).";\n");
                    }
                    fwrite($out, "\n");
                }

                fwrite($out, "SET FOREIGN_KEY_CHECKS=1;\n");
                fclose($out);
            }, $fileName, [
                'Content-Type' => 'application/sql; charset=UTF-8',
            ]);
        }

        return redirect()->back()->withErrors(['message' => 'Driver database saat ini tidak mendukung pencadangan langsung.']);
    }

    /**
     * Ekspor Data Transaksi Penjualan ke Format CSV (05.7)
     */
    public function exportSalesCsv(Request $request): StreamedResponse
    {
        return $this->exportCsv($request, 'sales');
    }

    /**
     * Ekspor CSV Serbaguna: sales, purchases, receivables, consignments, stock (05.4)
     */
    public function exportCsv(Request $request, string $type): StreamedResponse
    {
        if (! in_array($type, ['sales', 'purchases', 'receivables', 'consignments', 'stock'], true)) {
            abort(404);
        }

        $request->validate([
            'start_date' => 'nullable|date_format:Y-m-d',
            'end_date' => 'nullable|date_format:Y-m-d',
        ]);

        $startDate = $request->query('start_date', now()->startOfMonth()->toDateString());
        $endDate = $request->query('end_date', now()->toDateString());
        $fileName = "{$type}_grossmart_{$startDate}_sd_{$endDate}.csv";

        $headers = [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => "attachment; filename=\"{$fileName}\"",
            'Pragma' => 'no-cache',
            'Cache-Control' => 'must-revalidate, post-check=0, pre-check=0',
            'Expires' => '0',
        ];

        $callback = function () use ($type, $startDate, $endDate) {
            $handle = fopen('php://output', 'w');
            fwrite($handle, "\xEF\xBB\xBF");

            if ($type === 'sales') {
                fputcsv($handle, [
                    'No. Nota / Faktur',
                    'Tanggal & Waktu',
                    'Nama Kasir',
                    'Pelanggan',
                    'Subtotal (Rp)',
                    'Diskon (Rp)',
                    'Pajak PPN (Rp)',
                    'Pembulatan (Rp)',
                    'Total Bersih (Rp)',
                    'Harga Pokok HPP (Rp)',
                    'Laba Kotor (Rp)',
                    'Metode Bayar',
                    'Uang Diterima (Rp)',
                    'Kembalian (Rp)',
                ]);

                $sales = Sale::with(['cashier', 'customer', 'payments'])
                    ->whereDate('created_at', '>=', $startDate)
                    ->whereDate('created_at', '<=', $endDate)
                    ->where('status', 'COMPLETED')
                    ->orderBy('id', 'desc')
                    ->get();

                foreach ($sales as $sale) {
                    $payment = $sale->payments->first();
                    $method = $payment ? $payment->payment_method : 'CASH';
                    // 05.7: laba kotor jujur tanpa clamp max(0) dan tanpa memasukkan pembulatan
                    $profit = (int) $sale->grand_total - (int) $sale->total_cost_price;
                    $totalDiscount = (int) $sale->discount + (int) $sale->voucher_discount + (int) $sale->points_discount_amount;

                    fputcsv($handle, [
                        $this->sanitizeCsvCell($sale->invoice_number),
                        $sale->created_at->format('Y-m-d H:i:s'),
                        $this->sanitizeCsvCell($sale->cashier?->name ?? 'Kasir'),
                        $this->sanitizeCsvCell($sale->customer?->name ?? 'Umum'),
                        $sale->subtotal,
                        $totalDiscount,
                        $sale->tax_amount,
                        $sale->rounding_amount,
                        $sale->final_amount,
                        $sale->total_cost_price,
                        $profit,
                        $this->sanitizeCsvCell($method),
                        $sale->cash_received,
                        $sale->cash_change,
                    ]);
                }
            } elseif ($type === 'purchases') {
                fputcsv($handle, [
                    'No. Faktur',
                    'Tanggal Kulakan',
                    'Pemasok',
                    'Sumber Dana',
                    'Total Faktur (Rp)',
                    'Sudah Dibayar (Rp)',
                    'Sisa Hutang (Rp)',
                    'Status',
                    'Catatan',
                ]);

                $purchases = Purchase::with('supplier')
                    ->whereDate('purchase_date', '>=', $startDate)
                    ->whereDate('purchase_date', '<=', $endDate)
                    ->orderBy('id', 'desc')
                    ->get();

                foreach ($purchases as $p) {
                    fputcsv($handle, [
                        $this->sanitizeCsvCell($p->invoice_number),
                        $p->purchase_date?->format('Y-m-d') ?? '',
                        $this->sanitizeCsvCell($p->supplier?->name ?? 'Supplier Umum'),
                        $p->payment_source ?? 'OWNER_FUNDS',
                        $p->total_amount,
                        $p->paid_amount,
                        $p->remaining_balance,
                        $p->status,
                        $this->sanitizeCsvCell($p->notes),
                    ]);
                }
            } elseif ($type === 'receivables') {
                fputcsv($handle, [
                    'ID',
                    'No. Nota',
                    'Pelanggan',
                    'Telepon',
                    'Total Bon (Rp)',
                    'DP Awal (Rp)',
                    'Sisa Utang (Rp)',
                    'Jatuh Tempo',
                    'Status',
                ]);

                $rows = CustomerReceivable::with(['customer', 'sale'])
                    ->whereDate('created_at', '>=', $startDate)
                    ->whereDate('created_at', '<=', $endDate)
                    ->orderBy('id', 'desc')
                    ->get();

                foreach ($rows as $r) {
                    fputcsv($handle, [
                        $r->id,
                        $this->sanitizeCsvCell($r->sale?->invoice_number ?? '-'),
                        $this->sanitizeCsvCell($r->customer?->name ?? 'Pelanggan'),
                        $this->sanitizeCsvCell($r->customer?->phone ?? ''),
                        $r->total_amount,
                        $r->down_payment,
                        $r->remaining_balance,
                        $r->due_date?->format('Y-m-d') ?? '',
                        $r->status,
                    ]);
                }
            } elseif ($type === 'consignments') {
                fputcsv($handle, [
                    'No. Settlement',
                    'Warga Penitip',
                    'Periode Mulai',
                    'Periode Akhir',
                    'Total Terjual',
                    'Hak Penitip (Rp)',
                    'Laba Toko (Rp)',
                    'Status',
                    'Tanggal Bayar',
                ]);

                $rows = ConsignmentSettlement::with('consignor')
                    ->whereDate('created_at', '>=', $startDate)
                    ->whereDate('created_at', '<=', $endDate)
                    ->orderBy('id', 'desc')
                    ->get();

                foreach ($rows as $c) {
                    fputcsv($handle, [
                        $this->sanitizeCsvCell($c->settlement_number),
                        $this->sanitizeCsvCell($c->consignor?->name ?? '-'),
                        $c->start_date,
                        $c->end_date,
                        $c->total_sold_quantity,
                        $c->total_payable_amount,
                        $c->total_store_profit,
                        $c->status,
                        $c->paid_at?->format('Y-m-d H:i:s') ?? '',
                    ]);
                }
            } elseif ($type === 'stock') {
                fputcsv($handle, [
                    'Waktu',
                    'Produk',
                    'Jenis Mutasi',
                    'Referensi',
                    'Perubahan',
                    'Stok Sebelum',
                    'Stok Sesudah',
                    'Catatan',
                    'Oleh',
                ]);

                $rows = StockMutation::with(['product', 'creator'])
                    ->whereDate('created_at', '>=', $startDate)
                    ->whereDate('created_at', '<=', $endDate)
                    ->orderBy('id', 'desc')
                    ->get();

                foreach ($rows as $m) {
                    fputcsv($handle, [
                        $m->created_at?->format('Y-m-d H:i:s') ?? '',
                        $this->sanitizeCsvCell($m->product?->name ?? 'Produk'),
                        $m->type,
                        $this->sanitizeCsvCell($m->reference_id),
                        $m->quantity_change,
                        $m->stock_before,
                        $m->stock_after,
                        $this->sanitizeCsvCell($m->notes),
                        $this->sanitizeCsvCell($m->creator?->name ?? 'Sistem'),
                    ]);
                }
            }

            fclose($handle);
        };

        return response()->stream($callback, 200, $headers);
    }

    private function sanitizeCsvCell(?string $value): string
    {
        $str = (string) ($value ?? '');
        if ($str !== '' && in_array($str[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
            return "'".$str;
        }

        return $str;
    }
}
