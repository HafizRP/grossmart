<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('cash_entries', function (Blueprint $table) {
            $table->id();
            $table->string('entry_number')->unique();
            $table->enum('direction', ['IN', 'OUT']);
            $table->enum('category', ['MODAL', 'PRIVE', 'LAINNYA'])->default('LAINNYA');
            $table->unsignedInteger('amount');
            $table->text('notes')->nullable();
            $table->foreignId('user_id')->constrained('users');
            $table->foreignId('shift_id')->nullable()->constrained('cashier_shifts')->nullOnDelete();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['direction', 'created_at']);
            $table->index('shift_id');
        });

        Schema::create('daily_closings', function (Blueprint $table) {
            $table->id();
            $table->date('closing_date')->unique();
            $table->unsignedInteger('total_transactions')->default(0);
            $table->unsignedInteger('gross_sales')->default(0);
            $table->unsignedInteger('total_discount')->default(0);
            $table->unsignedInteger('total_tax')->default(0);
            $table->unsignedInteger('net_sales')->default(0);
            $table->unsignedInteger('total_cash_in')->default(0);
            $table->unsignedInteger('total_cash_out')->default(0);
            $table->integer('total_cash_difference')->default(0);
            $table->unsignedInteger('new_receivables')->default(0);
            $table->unsignedInteger('new_payables')->default(0);
            $table->json('snapshot');
            $table->foreignId('closed_by')->constrained('users');
            $table->timestamp('closed_at')->useCurrent();
            $table->timestamps();
        });

        Schema::table('users', function (Blueprint $table) {
            $table->json('permissions')->nullable()->after('role');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('permissions');
        });

        Schema::dropIfExists('daily_closings');
        Schema::dropIfExists('cash_entries');
    }
};
