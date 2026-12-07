<?php

namespace App\Http\Middleware;

use App\Models\AppSetting;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that is loaded on the first page visit.
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determine the current asset version.
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();

        $appSettings = [
            'store_name' => 'Grossmart',
            'idle_timeout_minutes' => 45,
            'thermal_paper_width' => '58mm',
        ];

        try {
            $appSettings = [
                'store_name' => (string) AppSetting::get('store_name', 'Grossmart'),
                'idle_timeout_minutes' => (int) AppSetting::get('cashier_idle_timeout_minutes', 45),
                'thermal_paper_width' => (string) AppSetting::get('thermal_paper_width', '58mm'),
            ];
        } catch (\Throwable) {
            // DB belum termigrasi (mis. saat setup awal atau test tanpa RefreshDatabase)
        }

        return [
            ...parent::share($request),
            'auth' => [
                'user' => $user,
                'permissions' => $user ? $user->effectivePermissions() : [],
            ],
            'app_settings' => $appSettings,
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
                'info' => fn () => $request->session()->get('info'),
            ],
        ];
    }
}
