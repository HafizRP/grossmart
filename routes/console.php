<?php

use App\Models\AuditLog;
use App\Models\CashierShift;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schedule;
use Illuminate\Support\Facades\Storage;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// 06.4 Backup database otomatis + rotasi 14 hari
Artisan::command('db:backup', function () {
    $driver = DB::connection()->getDriverName();
    $disk = Storage::disk('local');
    $disk->makeDirectory('backups');
    $stamp = now()->format('Y-m-d_His');

    if ($driver === 'sqlite') {
        $dbPath = DB::connection()->getDatabaseName();
        if (! $dbPath || $dbPath === ':memory:' || ! file_exists($dbPath)) {
            $dbPath = database_path('database.sqlite');
        }
        if (file_exists($dbPath)) {
            $dest = "backups/grossmart_{$stamp}.sqlite";
            $disk->put($dest, file_get_contents($dbPath));
            $this->info("SQLite backup saved: {$dest}");
        }
    } elseif (in_array($driver, ['mysql', 'mariadb'], true)) {
        $pdo = DB::connection()->getPdo();
        $sql = "-- Grossmart Automated Backup\n-- Generated: ".now()->toIso8601String()."\nSET FOREIGN_KEY_CHECKS=0;\n\n";
        $tables = $pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN);
        foreach ($tables as $table) {
            $safeTable = str_replace('`', '``', (string) $table);
            $createRow = $pdo->query("SHOW CREATE TABLE `{$safeTable}`")->fetch(PDO::FETCH_NUM);
            if (! empty($createRow[1])) {
                $sql .= "DROP TABLE IF EXISTS `{$safeTable}`;\n{$createRow[1]};\n\n";
            }
            $rows = $pdo->query("SELECT * FROM `{$safeTable}`")->fetchAll(PDO::FETCH_ASSOC);
            if (! empty($rows)) {
                $cols = implode(', ', array_map(fn ($c) => '`'.str_replace('`', '``', (string) $c).'`', array_keys($rows[0])));
                foreach (array_chunk($rows, 100) as $chunk) {
                    $vals = array_map(fn ($r) => '('.implode(', ', array_map(fn ($v) => $v === null ? 'NULL' : $pdo->quote((string) $v), array_values($r))).')', $chunk);
                    $sql .= "INSERT INTO `{$safeTable}` ({$cols}) VALUES\n".implode(",\n", $vals).";\n";
                }
                $sql .= "\n";
            }
        }
        $sql .= "SET FOREIGN_KEY_CHECKS=1;\n";
        $dest = "backups/grossmart_{$stamp}.sql";
        $disk->put($dest, $sql);
        $this->info("SQL backup saved: {$dest}");
    }

    // Rotasi simpan 14 file terbaru
    $all = collect($disk->files('backups'))
        ->filter(fn ($f) => str_ends_with($f, '.sqlite') || str_ends_with($f, '.sql'))
        ->sortByDesc(fn ($f) => $disk->lastModified($f))
        ->values();
    foreach ($all->slice(14) as $old) {
        $disk->delete($old);
    }
})->purpose('Simpan cadangan database harian dengan retensi 14 file');

// 06.1 Hapus log audit > 1 tahun
Artisan::command('audit:prune', function () {
    $deleted = AuditLog::where('created_at', '<', now()->subYear())->delete();
    $this->info("Pruned {$deleted} audit log entries older than 1 year.");
})->purpose('Bersihkan audit log berusia lebih dari 1 tahun');

// 03.5 Tutup otomatis shift menggantung > 24 jam
Artisan::command('shifts:close-hanging', function () {
    $hanging = CashierShift::where('status', 'open')
        ->where('start_time', '<', now()->subHours(24))
        ->get();

    foreach ($hanging as $shift) {
        $expected = $shift->calculateExpectedCashEnding();
        $shift->update([
            'end_time' => now(),
            'expected_cash_ending' => $expected,
            'actual_cash_ending' => $expected,
            'cash_difference' => 0,
            'difference_status' => 'OPEN',
            'status' => 'FORCE_CLOSED',
            'force_closed_at' => now(),
            'notes' => trim(($shift->notes ? $shift->notes.' | ' : '').'[AUTO FORCE CLOSED > 24 jam oleh sistem]'),
        ]);
        AuditLog::log('SHIFT_FORCE_CLOSE', 'CashierShift', $shift->id, null, [
            'reason' => 'Otomatis ditutup sistem (> 24 jam)',
            'expected_cash_ending' => $expected,
        ]);
    }
    $this->info("Force-closed {$hanging->count()} hanging shifts.");
})->purpose('Tutup paksa shift kasir yang menggantung lebih dari 24 jam');

Schedule::command('db:backup')->dailyAt('23:30');
Schedule::command('audit:prune')->dailyAt('02:00');
Schedule::command('shifts:close-hanging')->dailyAt('03:00');
