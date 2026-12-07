<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable
{
    use HasFactory, Notifiable, SoftDeletes;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    public const AVAILABLE_PERMISSIONS = [
        'sale.void' => 'Batalkan / Void Nota',
        'sale.return' => 'Proses Retur Penjualan',
        'stock.opname' => 'Stok Opname & Barang Rusak',
        'product.edit' => 'Kelola Produk & Harga',
        'report.view' => 'Lihat Laporan Keuangan',
        'setting.edit' => 'Ubah Pengaturan Toko',
    ];

    protected $fillable = [
        'username',
        'name',
        'email',
        'password',
        'role',
        'permissions',
        'is_active',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
            'permissions' => 'array',
        ];
    }

    public function hasPermission(string $permission): bool
    {
        if ($this->isOwner()) {
            return true;
        }

        return in_array($permission, $this->permissions ?? [], true);
    }

    /**
     * @return list<string>
     */
    public function effectivePermissions(): array
    {
        if ($this->isOwner()) {
            return array_keys(self::AVAILABLE_PERMISSIONS);
        }

        return array_values(array_map('strval', $this->permissions ?? []));
    }

    public function isOwner(): bool
    {
        return $this->role === 'owner';
    }

    public function isCashier(): bool
    {
        return $this->role === 'cashier';
    }

    public function shifts()
    {
        return $this->hasMany(CashierShift::class, 'cashier_id');
    }

    public function activeShift()
    {
        return $this->hasOne(CashierShift::class, 'cashier_id')->where('status', 'open')->latest('id');
    }
}
