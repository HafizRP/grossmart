<?php

namespace App\Http\Controllers\Owner;

use App\Http\Controllers\Controller;
use App\Models\AppSetting;
use App\Models\AuditLog;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SettingController extends Controller
{
    /**
     * Tampilkan Halaman Pengaturan Toko
     */
    public function index(Request $request): Response
    {
        $settings = [
            'store_name' => (string) AppSetting::get('store_name', 'Toko Kelontong Berkah Grossmart'),
            'store_address' => (string) AppSetting::get('store_address', 'Jl. Pasar Tradisional No. 18'),
            'store_phone' => (string) AppSetting::get('store_phone', '081234567890'),
            'receipt_footer' => (string) AppSetting::get('receipt_footer', 'Terima kasih telah berbelanja di Grossmart!'),
            'thermal_paper_width' => (string) AppSetting::get('thermal_paper_width', '58mm'),
            'sound_enabled' => AppSetting::get('sound_enabled', 'true') === 'true',
            'cash_rounding' => AppSetting::get('cash_rounding_unit', '100') !== '0',
            'idle_timeout_minutes' => (int) AppSetting::get('cashier_idle_timeout_minutes', 45),
            'points_earn_per_amount' => (int) AppSetting::get('points_earn_per_amount', 10000),
            'points_redeem_value' => (int) AppSetting::get('points_redeem_value', 100),
            'tax_enabled' => AppSetting::get('tax_enabled', 'false') === 'true',
            'tax_rate' => (float) AppSetting::get('tax_rate', 11),
            'require_discount_reason' => AppSetting::get('require_discount_reason', 'false') === 'true',
        ];

        return Inertia::render('Settings/Index', [
            'settings' => $settings,
            'is_owner' => $request->user()->isOwner(),
            'user_name' => $request->user()->name,
        ]);
    }

    /**
     * Simpan Perubahan Pengaturan Toko
     */
    public function update(Request $request)
    {
        $validated = $request->validate([
            'store_name' => 'required|string|max:100',
            'store_address' => 'required|string|max:255',
            'store_phone' => 'required|string|max:30',
            'receipt_footer' => 'required|string|max:255',
            'thermal_paper_width' => 'nullable|in:58mm,80mm',
            'sound_enabled' => 'nullable|boolean',
            'cash_rounding' => 'nullable|boolean',
            'idle_timeout_minutes' => 'required|integer|min:5|max:240',
            'points_earn_per_amount' => 'nullable|integer|min:0',
            'points_redeem_value' => 'nullable|integer|min:1',
            'tax_enabled' => 'nullable|boolean',
            'tax_rate' => 'nullable|numeric|min:0|max:50',
            'require_discount_reason' => 'nullable|boolean',
        ]);

        AppSetting::set('store_name', $validated['store_name']);
        AppSetting::set('store_address', $validated['store_address']);
        AppSetting::set('store_phone', $validated['store_phone']);
        AppSetting::set('receipt_footer', $validated['receipt_footer']);
        if (isset($validated['thermal_paper_width'])) {
            AppSetting::set('thermal_paper_width', $validated['thermal_paper_width']);
        }
        if ($request->has('sound_enabled')) {
            AppSetting::set('sound_enabled', $request->boolean('sound_enabled') ? 'true' : 'false');
        }
        AppSetting::set('cash_rounding_unit', $request->boolean('cash_rounding') ? '100' : '0');
        AppSetting::set('cashier_idle_timeout_minutes', (string) $validated['idle_timeout_minutes']);
        if ($request->has('points_earn_per_amount')) {
            AppSetting::set('points_earn_per_amount', (string) ((int) $validated['points_earn_per_amount']));
        }
        if ($request->has('points_redeem_value')) {
            AppSetting::set('points_redeem_value', (string) ((int) $validated['points_redeem_value']));
        }
        if ($request->has('tax_enabled')) {
            AppSetting::set('tax_enabled', $request->boolean('tax_enabled') ? 'true' : 'false');
        }
        if ($request->has('tax_rate')) {
            AppSetting::set('tax_rate', (string) ((float) $validated['tax_rate']));
        }
        if ($request->has('require_discount_reason')) {
            AppSetting::set('require_discount_reason', $request->boolean('require_discount_reason') ? 'true' : 'false');
        }

        AuditLog::log('UPDATE', 'AppSetting', null, null, $validated);

        return redirect()->back()->with('success', 'Pengaturan toko berhasil diperbarui.');
    }
}
