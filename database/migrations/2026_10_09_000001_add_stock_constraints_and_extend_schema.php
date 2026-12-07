<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public $withinTransaction = false;

    public function up(): void
    {
        $driver = DB::connection()->getDriverName();

        // 1. Database-level constraint untuk stok produk >= 0 (08.1)
        // Catatan: MySQL < 8.0.16 mengabaikan CHECK constraint secara diam-diam.
        if ($driver === 'sqlite') {
            DB::statement("
                CREATE TRIGGER IF NOT EXISTS trg_products_stock_non_negative_insert
                BEFORE INSERT ON products
                FOR EACH ROW
                WHEN NEW.current_stock < 0
                BEGIN
                    SELECT RAISE(ABORT, 'Stok produk tidak boleh negatif');
                END
            ");
            DB::statement("
                CREATE TRIGGER IF NOT EXISTS trg_products_stock_non_negative_update
                BEFORE UPDATE OF current_stock ON products
                FOR EACH ROW
                WHEN NEW.current_stock < 0
                BEGIN
                    SELECT RAISE(ABORT, 'Stok produk tidak boleh negatif');
                END
            ");
        } elseif ($driver === 'mysql') {
            try {
                DB::statement('ALTER TABLE products ADD CONSTRAINT chk_products_current_stock CHECK (current_stock >= 0)');
            } catch (Throwable) {
                // Abaikan jika versi MySQL/MariaDB tidak mendukung atau constraint sudah ada
            }
        }

        // 2. Perluas enum stock_mutations.type (tambah OPNAME, SPOILAGE, SALE_RETURN)
        if ($driver === 'sqlite') {
            DB::statement('PRAGMA foreign_keys = OFF');

            DB::statement('
                CREATE TABLE stock_mutations_new (
                    id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
                    product_id INTEGER NOT NULL,
                    type VARCHAR NOT NULL CHECK (type IN (
                        \'SALE\', \'PURCHASE\', \'ADJUSTMENT_IN\', \'ADJUSTMENT_OUT\',
                        \'SALE_VOID\', \'SALE_RETURN\', \'PURCHASE_RETURN\',
                        \'CONVERSION_IN\', \'CONVERSION_OUT\', \'DAMAGE_OUT\',
                        \'OPNAME\', \'SPOILAGE\'
                    )),
                    quantity_change NUMERIC NOT NULL,
                    stock_before NUMERIC NOT NULL,
                    stock_after NUMERIC NOT NULL,
                    reference_number VARCHAR NULL,
                    note TEXT NULL,
                    created_by INTEGER NOT NULL,
                    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (product_id) REFERENCES products(id),
                    FOREIGN KEY (created_by) REFERENCES users(id)
                )
            ');
            DB::statement('INSERT INTO stock_mutations_new SELECT * FROM stock_mutations');
            DB::statement('DROP TABLE stock_mutations');
            DB::statement('ALTER TABLE stock_mutations_new RENAME TO stock_mutations');
            DB::statement('CREATE INDEX stock_mutations_product_id_created_at_index ON stock_mutations (product_id, created_at)');
            DB::statement('CREATE INDEX stock_mutations_reference_number_index ON stock_mutations (reference_number)');

            // 3. Perluas cashier_shifts (status FORCE_CLOSED, total_cash_in/out/returns, discrepancy tracking)
            DB::statement('
                CREATE TABLE cashier_shifts_new (
                    id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
                    cashier_id INTEGER NOT NULL,
                    start_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    end_time DATETIME NULL,
                    starting_cash INTEGER NOT NULL DEFAULT 0,
                    total_cash_sales INTEGER NOT NULL DEFAULT 0,
                    total_down_payment_cash INTEGER NOT NULL DEFAULT 0,
                    total_transfer_sales INTEGER NOT NULL DEFAULT 0,
                    total_receivable_cash_paid INTEGER NOT NULL DEFAULT 0,
                    total_cash_expenses INTEGER NOT NULL DEFAULT 0,
                    total_cash_drops INTEGER NOT NULL DEFAULT 0,
                    total_supplier_paid_from_drawer INTEGER NOT NULL DEFAULT 0,
                    total_cash_voided INTEGER NOT NULL DEFAULT 0,
                    total_cash_in INTEGER NOT NULL DEFAULT 0,
                    total_cash_out INTEGER NOT NULL DEFAULT 0,
                    total_cash_returns INTEGER NOT NULL DEFAULT 0,
                    expected_cash_ending INTEGER NOT NULL DEFAULT 0,
                    actual_cash_ending INTEGER NULL,
                    cash_difference INTEGER NULL,
                    difference_note TEXT NULL,
                    difference_status VARCHAR NOT NULL DEFAULT \'OPEN\' CHECK (difference_status IN (\'OPEN\', \'EXPLAINED\', \'WRITTEN_OFF\')),
                    denomination_details TEXT NULL,
                    notes TEXT NULL,
                    status VARCHAR NOT NULL DEFAULT \'open\' CHECK (status IN (\'open\', \'closed\', \'FORCE_CLOSED\')),
                    force_closed_by INTEGER NULL,
                    force_closed_at DATETIME NULL,
                    created_at DATETIME NULL,
                    updated_at DATETIME NULL,
                    FOREIGN KEY (cashier_id) REFERENCES users(id),
                    FOREIGN KEY (force_closed_by) REFERENCES users(id) ON DELETE SET NULL
                )
            ');
            DB::statement('
                INSERT INTO cashier_shifts_new (
                    id, cashier_id, start_time, end_time, starting_cash,
                    total_cash_sales, total_down_payment_cash, total_transfer_sales,
                    total_receivable_cash_paid, total_cash_expenses, total_cash_drops,
                    total_supplier_paid_from_drawer, total_cash_voided,
                    expected_cash_ending, actual_cash_ending, cash_difference,
                    denomination_details, notes, status, created_at, updated_at
                )
                SELECT
                    id, cashier_id, start_time, end_time, starting_cash,
                    total_cash_sales, total_down_payment_cash, total_transfer_sales,
                    total_receivable_cash_paid, total_cash_expenses, total_cash_drops,
                    total_supplier_paid_from_drawer, total_cash_voided,
                    expected_cash_ending, actual_cash_ending, cash_difference,
                    denomination_details, notes, status, created_at, updated_at
                FROM cashier_shifts
            ');
            DB::statement('DROP TABLE cashier_shifts');
            DB::statement('ALTER TABLE cashier_shifts_new RENAME TO cashier_shifts');
            DB::statement('CREATE INDEX cashier_shifts_cashier_id_status_index ON cashier_shifts (cashier_id, status)');
            DB::statement('CREATE INDEX cashier_shifts_start_time_index ON cashier_shifts (start_time)');

            // 4. Rebuild purchases agar supplier_id nullable + payment_source & shift_id (04.5)
            DB::statement('
                CREATE TABLE purchases_new (
                    id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
                    invoice_number VARCHAR NOT NULL UNIQUE,
                    supplier_id INTEGER NULL,
                    purchase_date DATE NOT NULL,
                    total_amount INTEGER NOT NULL,
                    paid_amount INTEGER NOT NULL DEFAULT 0,
                    remaining_balance INTEGER NOT NULL DEFAULT 0,
                    status VARCHAR NOT NULL DEFAULT \'UNPAID\' CHECK (status IN (\'PAID\', \'PARTIAL\', \'UNPAID\')),
                    payment_source VARCHAR NOT NULL DEFAULT \'OWNER_FUNDS\' CHECK (payment_source IN (\'CASHIER_DRAWER\', \'OWNER_FUNDS\')),
                    shift_id INTEGER NULL,
                    notes TEXT NULL,
                    created_by INTEGER NOT NULL,
                    created_at DATETIME NULL,
                    updated_at DATETIME NULL,
                    FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL,
                    FOREIGN KEY (shift_id) REFERENCES cashier_shifts(id) ON DELETE SET NULL,
                    FOREIGN KEY (created_by) REFERENCES users(id)
                )
            ');
            DB::statement('
                INSERT INTO purchases_new (
                    id, invoice_number, supplier_id, purchase_date, total_amount,
                    paid_amount, remaining_balance, status, notes, created_by, created_at, updated_at
                )
                SELECT
                    id, invoice_number, supplier_id, purchase_date, total_amount,
                    paid_amount, remaining_balance, status, notes, created_by, created_at, updated_at
                FROM purchases
            ');
            DB::statement('DROP TABLE purchases');
            DB::statement('ALTER TABLE purchases_new RENAME TO purchases');
            DB::statement('CREATE INDEX purchases_invoice_number_index ON purchases (invoice_number)');
            DB::statement('CREATE INDEX purchases_supplier_id_index ON purchases (supplier_id)');
            DB::statement('CREATE INDEX purchases_status_index ON purchases (status)');

            // 5. Rebuild purchase_returns agar supplier_id nullable (02.3)
            DB::statement('
                CREATE TABLE purchase_returns_new (
                    id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
                    return_number VARCHAR NOT NULL UNIQUE,
                    purchase_id INTEGER NOT NULL,
                    supplier_id INTEGER NULL,
                    total_amount INTEGER NOT NULL,
                    reason TEXT NOT NULL,
                    status VARCHAR NOT NULL DEFAULT \'COMPLETED\' CHECK (status IN (\'PENDING\', \'COMPLETED\')),
                    created_by INTEGER NOT NULL,
                    created_at DATETIME NULL,
                    updated_at DATETIME NULL,
                    FOREIGN KEY (purchase_id) REFERENCES purchases(id),
                    FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL,
                    FOREIGN KEY (created_by) REFERENCES users(id)
                )
            ');
            DB::statement('INSERT INTO purchase_returns_new SELECT * FROM purchase_returns');
            DB::statement('DROP TABLE purchase_returns');
            DB::statement('ALTER TABLE purchase_returns_new RENAME TO purchase_returns');
            DB::statement('CREATE INDEX purchase_returns_purchase_id_index ON purchase_returns (purchase_id)');
            DB::statement('CREATE INDEX purchase_returns_supplier_id_index ON purchase_returns (supplier_id)');

            DB::statement('PRAGMA foreign_keys = ON');
        } else {
            // MySQL / MariaDB
            DB::statement("
                ALTER TABLE stock_mutations MODIFY COLUMN type ENUM(
                    'SALE', 'PURCHASE', 'ADJUSTMENT_IN', 'ADJUSTMENT_OUT',
                    'SALE_VOID', 'SALE_RETURN', 'PURCHASE_RETURN',
                    'CONVERSION_IN', 'CONVERSION_OUT', 'DAMAGE_OUT',
                    'OPNAME', 'SPOILAGE'
                ) NOT NULL
            ");

            DB::statement("ALTER TABLE cashier_shifts MODIFY COLUMN status ENUM('open', 'closed', 'FORCE_CLOSED') NOT NULL DEFAULT 'open'");
            Schema::table('cashier_shifts', function (Blueprint $table) {
                $table->unsignedInteger('total_cash_in')->default(0)->after('total_cash_voided');
                $table->unsignedInteger('total_cash_out')->default(0)->after('total_cash_in');
                $table->unsignedInteger('total_cash_returns')->default(0)->after('total_cash_out');
                $table->text('difference_note')->nullable()->after('cash_difference');
                $table->enum('difference_status', ['OPEN', 'EXPLAINED', 'WRITTEN_OFF'])->default('OPEN')->after('difference_note');
                $table->foreignId('force_closed_by')->nullable()->after('status')->constrained('users')->nullOnDelete();
                $table->timestamp('force_closed_at')->nullable()->after('force_closed_by');
            });

            Schema::table('purchases', function (Blueprint $table) {
                $table->dropForeign(['supplier_id']);
            });
            DB::statement('ALTER TABLE purchases MODIFY COLUMN supplier_id BIGINT UNSIGNED NULL');
            Schema::table('purchases', function (Blueprint $table) {
                $table->foreign('supplier_id')->references('id')->on('suppliers')->nullOnDelete();
                $table->enum('payment_source', ['CASHIER_DRAWER', 'OWNER_FUNDS'])->default('OWNER_FUNDS')->after('status');
                $table->foreignId('shift_id')->nullable()->after('payment_source')->constrained('cashier_shifts')->nullOnDelete();
            });

            Schema::table('purchase_returns', function (Blueprint $table) {
                $table->dropForeign(['supplier_id']);
            });
            DB::statement('ALTER TABLE purchase_returns MODIFY COLUMN supplier_id BIGINT UNSIGNED NULL');
            Schema::table('purchase_returns', function (Blueprint $table) {
                $table->foreign('supplier_id')->references('id')->on('suppliers')->nullOnDelete();
            });
        }
    }

    public function down(): void
    {
        $driver = DB::connection()->getDriverName();

        if ($driver === 'sqlite') {
            DB::statement('DROP TRIGGER IF EXISTS trg_products_stock_non_negative_insert');
            DB::statement('DROP TRIGGER IF EXISTS trg_products_stock_non_negative_update');
        } elseif ($driver === 'mysql') {
            try {
                DB::statement('ALTER TABLE products DROP CHECK chk_products_current_stock');
            } catch (Throwable) {
            }
        }
    }
};
