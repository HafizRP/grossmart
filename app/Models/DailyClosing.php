<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class DailyClosing extends Model
{
    use HasFactory;

    protected $fillable = [
        'closing_date',
        'total_transactions',
        'gross_sales',
        'total_discount',
        'total_tax',
        'net_sales',
        'total_cash_in',
        'total_cash_out',
        'total_cash_difference',
        'new_receivables',
        'new_payables',
        'snapshot',
        'closed_by',
        'closed_at',
    ];

    protected $casts = [
        'closing_date' => 'date',
        'total_transactions' => 'integer',
        'gross_sales' => 'integer',
        'total_discount' => 'integer',
        'total_tax' => 'integer',
        'net_sales' => 'integer',
        'total_cash_in' => 'integer',
        'total_cash_out' => 'integer',
        'total_cash_difference' => 'integer',
        'new_receivables' => 'integer',
        'new_payables' => 'integer',
        'snapshot' => 'array',
        'closed_at' => 'datetime',
    ];

    public function closer()
    {
        return $this->belongsTo(User::class, 'closed_by');
    }
}
