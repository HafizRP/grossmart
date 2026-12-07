<?php

namespace App\Http\Controllers\Owner;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Voucher;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class VoucherController extends Controller
{
    public function index(): Response
    {
        $vouchers = Voucher::latest('id')->paginate(20)->withQueryString();

        return Inertia::render('Owner/Vouchers/Index', [
            'vouchers' => $vouchers,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'code' => 'required|string|max:50|alpha_dash|unique:vouchers,code',
            'name' => 'nullable|string|max:100',
            'type' => 'required|in:PERCENT,AMOUNT',
            'value' => 'required|integer|min:1',
            'min_purchase' => 'nullable|integer|min:0',
            'quota' => 'nullable|integer|min:1',
            'valid_until' => 'nullable|date',
            'is_active' => 'nullable|boolean',
        ]);

        if ($validated['type'] === 'PERCENT' && $validated['value'] > 100) {
            return redirect()->back()->withErrors(['value' => 'Diskon persentase maksimal 100%.']);
        }

        $voucher = Voucher::create([
            'code' => strtoupper(trim($validated['code'])),
            'name' => $validated['name'] ?? null,
            'type' => $validated['type'],
            'value' => $validated['value'],
            'min_purchase' => $validated['min_purchase'] ?? 0,
            'quota' => $validated['quota'] ?? null,
            'used_count' => 0,
            'valid_until' => $validated['valid_until'] ?? null,
            'is_active' => $validated['is_active'] ?? true,
        ]);

        AuditLog::log('CREATE', 'Voucher', $voucher->id, null, $voucher->toArray());

        return redirect()->back()->with('success', "Voucher {$voucher->code} berhasil dibuat.");
    }

    public function update(Request $request, Voucher $voucher)
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:50', 'alpha_dash', Rule::unique('vouchers', 'code')->ignore($voucher->id)],
            'name' => 'nullable|string|max:100',
            'type' => 'required|in:PERCENT,AMOUNT',
            'value' => 'required|integer|min:1',
            'min_purchase' => 'nullable|integer|min:0',
            'quota' => 'nullable|integer|min:1',
            'valid_until' => 'nullable|date',
            'is_active' => 'nullable|boolean',
        ]);

        if ($validated['type'] === 'PERCENT' && $validated['value'] > 100) {
            return redirect()->back()->withErrors(['value' => 'Diskon persentase maksimal 100%.']);
        }

        $old = $voucher->toArray();
        $voucher->update([
            'code' => strtoupper(trim($validated['code'])),
            'name' => $validated['name'] ?? null,
            'type' => $validated['type'],
            'value' => $validated['value'],
            'min_purchase' => $validated['min_purchase'] ?? 0,
            'quota' => $validated['quota'] ?? null,
            'valid_until' => $validated['valid_until'] ?? null,
            'is_active' => $validated['is_active'] ?? $voucher->is_active,
        ]);

        AuditLog::log('UPDATE', 'Voucher', $voucher->id, $old, $voucher->toArray());

        return redirect()->back()->with('success', "Voucher {$voucher->code} berhasil diperbarui.");
    }

    public function destroy(Voucher $voucher)
    {
        $code = $voucher->code;
        $id = $voucher->id;
        $voucher->delete();

        AuditLog::log('DELETE', 'Voucher', $id, ['code' => $code], null);

        return redirect()->back()->with('success', "Voucher {$code} berhasil dihapus.");
    }

    /**
     * Cek validitas voucher dari kasir POS (03.6)
     */
    public function validateCode(Request $request)
    {
        $validated = $request->validate([
            'code' => 'required|string|max:50',
            'subtotal' => 'required|integer|min:0',
        ]);

        $voucher = Voucher::where('code', strtoupper(trim($validated['code'])))->first();
        if (! $voucher) {
            return response()->json(['valid' => false, 'message' => 'Kode voucher tidak ditemukan.'], 422);
        }

        [$valid, $message] = $voucher->isValidForAmount((int) $validated['subtotal']);
        if (! $valid) {
            return response()->json(['valid' => false, 'message' => $message], 422);
        }

        return response()->json([
            'valid' => true,
            'code' => $voucher->code,
            'name' => $voucher->name,
            'type' => $voucher->type,
            'value' => $voucher->value,
            'discount_amount' => $voucher->calculateDiscount((int) $validated['subtotal']),
        ]);
    }
}
