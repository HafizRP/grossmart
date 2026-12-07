<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class CashEntry extends Model
{
    use HasFactory;

    public $timestamps = false;

    protected $fillable = [
        'entry_number',
        'direction',
        'category',
        'amount',
        'notes',
        'user_id',
        'shift_id',
        'created_at',
    ];

    protected $casts = [
        'amount' => 'integer',
        'created_at' => 'datetime',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function shift()
    {
        return $this->belongsTo(CashierShift::class, 'shift_id');
    }
}
