<?php

namespace App\Http\Controllers\Owner;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Customer;
use App\Models\CustomerReceivable;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class CustomerController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));

        $query = Customer::orderBy('name');
        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%");
            });
        }

        $customers = $query->paginate(20)->withQueryString();
        $customers->getCollection()->transform(function ($c) {
            $outstanding = (int) CustomerReceivable::where('customer_id', $c->id)
                ->whereIn('status', ['UNPAID', 'PARTIAL'])
                ->sum('remaining_balance');

            return [
                'id' => $c->id,
                'name' => $c->name,
                'phone' => $c->phone,
                'address' => $c->address,
                'credit_limit' => (int) ($c->credit_limit ?? 0),
                'loyalty_points' => (int) $c->loyalty_points,
                'current_receivable' => $outstanding,
                'is_active' => (bool) $c->is_active,
                'created_at' => $c->created_at?->toIso8601String(),
            ];
        });

        return Inertia::render('Owner/Customers/Index', [
            'customers' => $customers,
            'filters' => [
                'search' => $search,
            ],
            'summary' => [
                'total_customers' => Customer::where('is_active', true)->count(),
                'total_points' => (int) Customer::where('is_active', true)->sum('loyalty_points'),
                'total_receivables' => (int) CustomerReceivable::whereIn('status', ['UNPAID', 'PARTIAL'])->sum('remaining_balance'),
            ],
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'phone' => 'nullable|string|max:50',
            'address' => 'nullable|string|max:500',
            'credit_limit' => 'nullable|integer|min:0',
        ]);

        $customer = Customer::create([
            'name' => trim($validated['name']),
            'phone' => $validated['phone'] ?? null,
            'address' => $validated['address'] ?? null,
            'credit_limit' => $validated['credit_limit'] ?? 0,
            'loyalty_points' => 0,
            'is_active' => true,
        ]);

        AuditLog::log('CREATE', 'Customer', $customer->id, null, [
            'name' => $customer->name,
            'phone' => $customer->phone,
            'credit_limit' => $customer->credit_limit,
        ]);

        if ($request->expectsJson() && ! $request->header('X-Inertia')) {
            return response()->json([
                'message' => "Pelanggan {$customer->name} berhasil didaftarkan.",
                'customer' => [
                    'id' => $customer->id,
                    'name' => $customer->name,
                    'phone' => $customer->phone,
                    'points' => 0,
                    'max_receivable_limit' => (int) ($customer->credit_limit ?? 0),
                    'current_receivable' => 0,
                ],
            ], 201);
        }

        return redirect()->back()->with('success', "Pelanggan {$customer->name} berhasil ditambahkan.");
    }

    public function update(Request $request, Customer $customer)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'phone' => 'nullable|string|max:50',
            'address' => 'nullable|string|max:500',
            'credit_limit' => 'nullable|integer|min:0',
            'is_active' => 'nullable|boolean',
        ]);

        $old = $customer->only(['name', 'phone', 'address', 'credit_limit', 'is_active']);
        $customer->update([
            'name' => trim($validated['name']),
            'phone' => $validated['phone'] ?? null,
            'address' => $validated['address'] ?? null,
            'credit_limit' => $validated['credit_limit'] ?? 0,
            'is_active' => $validated['is_active'] ?? $customer->is_active,
        ]);

        AuditLog::log('UPDATE', 'Customer', $customer->id, $old, $customer->only(['name', 'phone', 'address', 'credit_limit', 'is_active']));

        return redirect()->back()->with('success', "Data pelanggan {$customer->name} berhasil diperbarui.");
    }

    public function destroy(Customer $customer)
    {
        $outstanding = CustomerReceivable::where('customer_id', $customer->id)
            ->whereIn('status', ['UNPAID', 'PARTIAL'])
            ->exists();

        if ($outstanding) {
            return redirect()->back()->withErrors([
                'message' => "Pelanggan {$customer->name} masih memiliki bon utang aktif yang belum lunas.",
            ]);
        }

        $name = $customer->name;
        $id = $customer->id;
        $customer->delete();

        AuditLog::log('DELETE', 'Customer', $id, ['name' => $name], null);

        return redirect()->back()->with('success', "Pelanggan {$name} berhasil dihapus.");
    }
}
