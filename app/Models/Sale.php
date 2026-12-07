<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Sale extends Model
{
    use HasFactory;

    protected $fillable = [
        'invoice_number',
        'client_uuid',
        'cashier_id',
        'customer_id',
        'shift_id',
        'subtotal',
        'discount',
        'voucher_id',
        'voucher_discount',
        'discount_reason',
        'points_discount_amount',
        'points_redeemed',
        'points_earned',
        'tax_amount',
        'tax_rate',
        'rounding_amount',
        'grand_total',
        'final_amount',
        'total_cost_price',
        'cash_received',
        'cash_change',
        'status',
        'has_returns',
        'void_reason',
        'voided_at',
        'voided_by',
    ];

    protected $casts = [
        'subtotal' => 'integer',
        'discount' => 'integer',
        'voucher_discount' => 'integer',
        'points_discount_amount' => 'integer',
        'points_redeemed' => 'integer',
        'points_earned' => 'integer',
        'tax_amount' => 'integer',
        'tax_rate' => 'float',
        'rounding_amount' => 'integer',
        'grand_total' => 'integer',
        'final_amount' => 'integer',
        'total_cost_price' => 'integer',
        'cash_received' => 'integer',
        'cash_change' => 'integer',
        'has_returns' => 'boolean',
        'voided_at' => 'datetime',
    ];

    public function cashier()
    {
        return $this->belongsTo(User::class, 'cashier_id');
    }

    public function customer()
    {
        return $this->belongsTo(Customer::class);
    }

    public function shift()
    {
        return $this->belongsTo(CashierShift::class, 'shift_id');
    }

    public function voidedByUser()
    {
        return $this->belongsTo(User::class, 'voided_by');
    }

    public function items()
    {
        return $this->hasMany(SaleItem::class);
    }

    public function payments()
    {
        return $this->hasMany(SalePayment::class);
    }

    public function receivable()
    {
        return $this->hasOne(CustomerReceivable::class);
    }

    public function voucher()
    {
        return $this->belongsTo(Voucher::class);
    }

    public function returns()
    {
        return $this->hasMany(SaleReturn::class);
    }
}
