<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('vouchers', function (Blueprint $table) {
            $table->id();
            $table->string('code', 50)->unique();
            $table->string('name')->nullable();
            $table->enum('type', ['PERCENT', 'AMOUNT'])->default('AMOUNT');
            $table->unsignedInteger('value');
            $table->unsignedInteger('min_purchase')->default(0);
            $table->unsignedInteger('quota')->nullable();
            $table->unsignedInteger('used_count')->default(0);
            $table->date('valid_until')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index(['code', 'is_active']);
        });

        Schema::table('sales', function (Blueprint $table) {
            $table->string('client_uuid', 64)->nullable()->unique()->after('invoice_number');
            $table->unsignedInteger('tax_amount')->default(0)->after('points_earned');
            $table->decimal('tax_rate', 5, 2)->default(0)->after('tax_amount');
            $table->foreignId('voucher_id')->nullable()->after('discount')->constrained('vouchers')->nullOnDelete();
            $table->unsignedInteger('voucher_discount')->default(0)->after('voucher_id');
            $table->string('discount_reason')->nullable()->after('voucher_discount');
            $table->boolean('has_returns')->default(false)->after('status');
        });

        Schema::table('sale_items', function (Blueprint $table) {
            $table->foreignId('consignment_settlement_id')
                ->nullable()
                ->after('subtotal')
                ->constrained('consignment_settlements')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('sale_items', function (Blueprint $table) {
            $table->dropForeign(['consignment_settlement_id']);
            $table->dropColumn('consignment_settlement_id');
        });

        Schema::table('sales', function (Blueprint $table) {
            $table->dropForeign(['voucher_id']);
            $table->dropColumn([
                'client_uuid',
                'tax_amount',
                'tax_rate',
                'voucher_id',
                'voucher_discount',
                'discount_reason',
                'has_returns',
            ]);
        });

        Schema::dropIfExists('vouchers');
    }
};
