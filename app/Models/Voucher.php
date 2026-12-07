<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Voucher extends Model
{
    use HasFactory;

    protected $fillable = [
        'code',
        'name',
        'type',
        'value',
        'min_purchase',
        'quota',
        'used_count',
        'valid_until',
        'is_active',
    ];

    protected $casts = [
        'value' => 'integer',
        'min_purchase' => 'integer',
        'quota' => 'integer',
        'used_count' => 'integer',
        'valid_until' => 'date',
        'is_active' => 'boolean',
    ];

    public function isValidForAmount(int $amount): array
    {
        if (! $this->is_active) {
            return [false, 'Voucher sudah tidak aktif.'];
        }
        if ($this->valid_until && $this->valid_until->lt(now()->startOfDay())) {
            return [false, 'Masa berlaku voucher sudah habis.'];
        }
        if ($this->quota !== null && $this->used_count >= $this->quota) {
            return [false, 'Kuota pemakaian voucher sudah habis.'];
        }
        if ($amount < $this->min_purchase) {
            return [false, 'Minimal belanja untuk voucher ini adalah Rp '.number_format($this->min_purchase, 0, ',', '.').'.'];
        }

        return [true, null];
    }

    public function calculateDiscount(int $amount): int
    {
        if ($this->type === 'PERCENT') {
            return min($amount, (int) round($amount * ($this->value / 100)));
        }

        return min($amount, (int) $this->value);
    }
}
