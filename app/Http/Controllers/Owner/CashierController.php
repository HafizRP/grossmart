<?php

namespace App\Http\Controllers\Owner;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\CashierShift;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class CashierController extends Controller
{
    public function index(Request $request): Response
    {
        $users = User::orderByRaw("CASE WHEN role = 'owner' THEN 0 ELSE 1 END")
            ->orderBy('name')
            ->get()
            ->map(function ($u) {
                $activeShift = CashierShift::where('cashier_id', $u->id)->where('status', 'open')->latest('id')->first();

                return [
                    'id' => $u->id,
                    'name' => $u->name,
                    'username' => $u->username,
                    'email' => $u->email,
                    'role' => $u->role,
                    'permissions' => $u->permissions ?? [],
                    'is_active' => (bool) $u->is_active,
                    'has_open_shift' => (bool) $activeShift,
                    'open_shift_id' => $activeShift?->id,
                    'created_at' => $u->created_at?->toIso8601String(),
                ];
            });

        $openShifts = CashierShift::with('cashier')
            ->where('status', 'open')
            ->orderBy('start_time')
            ->get()
            ->map(fn ($s) => [
                'id' => $s->id,
                'cashier_id' => $s->cashier_id,
                'cashier_name' => $s->cashier?->name ?? 'Kasir',
                'start_time' => $s->start_time->toIso8601String(),
                'hours_open' => (int) $s->start_time->diffInHours(now()),
                'starting_cash' => (int) $s->starting_cash,
                'expected_cash' => $s->calculateExpectedCashEnding(),
            ]);

        return Inertia::render('Owner/Cashiers/Index', [
            'users' => $users,
            'open_shifts' => $openShifts,
            'available_permissions' => User::AVAILABLE_PERMISSIONS,
            'current_user_id' => $request->user()->id,
        ]);
    }

    public function store(Request $request)
    {
        $allowedPermKeys = array_keys(User::AVAILABLE_PERMISSIONS);

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'username' => 'required|string|max:50|alpha_dash|unique:users,username',
            'email' => 'nullable|email|max:255|unique:users,email',
            'password' => 'required|string|min:6|max:100',
            'role' => 'nullable|in:cashier,owner',
            'permissions' => 'nullable|array',
            'permissions.*' => ['string', Rule::in($allowedPermKeys)],
        ]);

        $email = ! empty($validated['email']) ? $validated['email'] : ($validated['username'].'@grossmart.local');

        $user = User::create([
            'name' => trim($validated['name']),
            'username' => strtolower(trim($validated['username'])),
            'email' => $email,
            'password' => Hash::make($validated['password']),
            'role' => $validated['role'] ?? 'cashier',
            'permissions' => $validated['permissions'] ?? [],
            'is_active' => true,
        ]);

        AuditLog::log('CREATE', 'User', $user->id, null, [
            'name' => $user->name,
            'username' => $user->username,
            'role' => $user->role,
            'permissions' => $user->permissions,
        ]);

        return redirect()->back()->with('success', "Akun {$user->name} ({$user->username}) berhasil dibuat.");
    }

    public function update(Request $request, User $user)
    {
        $allowedPermKeys = array_keys(User::AVAILABLE_PERMISSIONS);

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'username' => ['required', 'string', 'max:50', 'alpha_dash', Rule::unique('users', 'username')->ignore($user->id)],
            'email' => ['nullable', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'password' => 'nullable|string|min:6|max:100',
            'is_active' => 'nullable|boolean',
            'permissions' => 'nullable|array',
            'permissions.*' => ['string', Rule::in($allowedPermKeys)],
        ]);

        if ($user->id === $request->user()->id && isset($validated['is_active']) && ! $validated['is_active']) {
            return redirect()->back()->withErrors(['message' => 'Anda tidak dapat menonaktifkan akun Anda sendiri.']);
        }

        $old = $user->only(['name', 'username', 'role', 'permissions', 'is_active']);

        $updateData = [
            'name' => trim($validated['name']),
            'username' => strtolower(trim($validated['username'])),
            'is_active' => $validated['is_active'] ?? $user->is_active,
            'permissions' => $validated['permissions'] ?? ($user->permissions ?? []),
        ];

        if (! empty($validated['email'])) {
            $updateData['email'] = $validated['email'];
        }
        if (! empty($validated['password'])) {
            $updateData['password'] = Hash::make($validated['password']);
        }

        $user->update($updateData);

        AuditLog::log('UPDATE', 'User', $user->id, $old, $user->only(['name', 'username', 'role', 'permissions', 'is_active']));

        return redirect()->back()->with('success', "Data pengguna {$user->name} berhasil diperbarui.");
    }
}
