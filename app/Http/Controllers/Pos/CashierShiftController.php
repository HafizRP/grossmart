<?php

namespace App\Http\Controllers\Pos;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\CashierShift;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;

class CashierShiftController extends Controller
{
    /**
     * Tampilkan halaman buka kasir (Input modal awal)
     */
    public function openForm(Request $request)
    {
        $user = $request->user();
        $activeShift = CashierShift::where('cashier_id', $user->id)
            ->where('status', 'open')
            ->latest('id')
            ->first();

        if ($activeShift) {
            return redirect()->route('pos.index');
        }

        // 03.5: Deteksi apakah ada shift lain yang menggantung > 12 jam
        $hangingShifts = CashierShift::with('cashier')
            ->where('status', 'open')
            ->where('start_time', '<', now()->subHours(12))
            ->get()
            ->map(fn ($s) => [
                'id' => $s->id,
                'cashier_name' => $s->cashier?->name ?? 'Kasir',
                'start_time' => $s->start_time->toIso8601String(),
                'hours_open' => (int) $s->start_time->diffInHours(now()),
            ])->all();

        return Inertia::render('POS/ShiftOpen', [
            'cashier' => [
                'id' => $user->id,
                'name' => $user->name,
                'username' => $user->username,
            ],
            'hanging_shifts' => $hangingShifts,
        ]);
    }

    /**
     * Buka shift kasir
     */
    public function open(Request $request)
    {
        $request->validate([
            'starting_cash' => 'required|integer|min:0',
            'notes' => 'nullable|string|max:500',
        ]);

        $user = $request->user();

        $existing = CashierShift::where('cashier_id', $user->id)
            ->where('status', 'open')
            ->first();

        if ($existing) {
            return redirect()->route('pos.index')->with('info', 'Anda sudah memiliki shift yang masih aktif.');
        }

        $shift = CashierShift::create([
            'cashier_id' => $user->id,
            'start_time' => now(),
            'starting_cash' => $request->starting_cash,
            'expected_cash_ending' => $request->starting_cash,
            'status' => 'open',
            'notes' => $request->notes,
        ]);

        AuditLog::log('SHIFT_OPEN', 'CashierShift', $shift->id, null, [
            'starting_cash' => $shift->starting_cash,
            'cashier' => $user->name,
        ]);

        return redirect()->route('pos.index')->with('success', 'Shift kasir berhasil dibuka! Selamat bertransaksi.');
    }

    /**
     * Halaman Tutup Shift (Blind Cash-Up: Sembunyikan expected_cash_ending)
     */
    public function closeForm(Request $request)
    {
        $user = $request->user();
        $activeShift = CashierShift::where('cashier_id', $user->id)
            ->where('status', 'open')
            ->latest('id')
            ->firstOrFail();

        return Inertia::render('POS/ShiftClose', [
            'shift' => [
                'id' => $activeShift->id,
                'start_time' => $activeShift->start_time,
                'cashier_name' => $user->name,
                'hours_open' => (int) $activeShift->start_time->diffInHours(now()),
            ],
            'isClosed' => false,
            'summary' => null,
        ]);
    }

    /**
     * Tutup shift kasir & buka hitungan selisih
     */
    public function close(Request $request)
    {
        $request->validate([
            'actual_cash_ending' => 'required|integer|min:0',
            'denomination_details' => 'nullable|array',
            'notes' => 'nullable|string|max:500',
        ]);

        $user = $request->user();
        $shift = CashierShift::where('cashier_id', $user->id)
            ->where('status', 'open')
            ->latest('id')
            ->firstOrFail();

        $expected = $shift->calculateExpectedCashEnding();
        $actual = (int) $request->actual_cash_ending;
        $difference = $actual - $expected;

        $shift->update([
            'end_time' => now(),
            'expected_cash_ending' => $expected,
            'actual_cash_ending' => $actual,
            'cash_difference' => $difference,
            'difference_status' => $difference === 0 ? 'EXPLAINED' : 'OPEN',
            'denomination_details' => $request->denomination_details,
            'notes' => $request->notes,
            'status' => 'closed',
        ]);

        if ($difference !== 0) {
            Log::warning('Selisih kas terdeteksi saat tutup shift', [
                'shift_id' => $shift->id,
                'cashier' => $user->name,
                'expected' => $expected,
                'actual' => $actual,
                'difference' => $difference,
            ]);
        }

        AuditLog::log('SHIFT_CLOSE', 'CashierShift', $shift->id, null, [
            'expected_cash_ending' => $expected,
            'actual_cash_ending' => $actual,
            'cash_difference' => $difference,
            'cashier' => $user->name,
        ]);

        return Inertia::render('POS/ShiftClose', [
            'shift' => [
                'id' => $shift->id,
                'start_time' => $shift->start_time,
                'cashier_name' => $user->name,
            ],
            'isClosed' => true,
            'summary' => [
                'id' => $shift->id,
                'start_time' => $shift->start_time,
                'end_time' => $shift->end_time,
                'starting_cash' => $shift->starting_cash,
                'total_cash_sales' => $shift->total_cash_sales,
                'total_down_payment_cash' => $shift->total_down_payment_cash,
                'total_receivable_cash_paid' => $shift->total_receivable_cash_paid,
                'total_cash_in' => $shift->total_cash_in,
                'total_cash_expenses' => $shift->total_cash_expenses,
                'total_cash_drops' => $shift->total_cash_drops,
                'total_supplier_paid_from_drawer' => $shift->total_supplier_paid_from_drawer,
                'total_cash_voided' => $shift->total_cash_voided,
                'total_cash_out' => $shift->total_cash_out,
                'total_cash_returns' => $shift->total_cash_returns,
                'expected_cash_ending' => $expected,
                'actual_cash_ending' => $actual,
                'cash_difference' => $difference,
                'notes' => $shift->notes,
            ],
        ]);
    }

    /**
     * Paksa tutup shift menggantung oleh Owner (03.5)
     */
    public function forceClose(Request $request, $id)
    {
        $validated = $request->validate([
            'actual_cash_ending' => 'required|integer|min:0',
            'notes' => 'required|string|min:3|max:500',
        ]);

        $owner = $request->user();

        return DB::transaction(function () use ($validated, $id, $owner) {
            $shift = CashierShift::with('cashier')->lockForUpdate()->findOrFail($id);

            if ($shift->status !== 'open') {
                return redirect()->back()->withErrors(['message' => 'Shift ini sudah ditutup sebelumnya.']);
            }

            $expected = $shift->calculateExpectedCashEnding();
            $actual = (int) $validated['actual_cash_ending'];
            $difference = $actual - $expected;

            $shift->update([
                'end_time' => now(),
                'expected_cash_ending' => $expected,
                'actual_cash_ending' => $actual,
                'cash_difference' => $difference,
                'difference_status' => $difference === 0 ? 'EXPLAINED' : 'OPEN',
                'notes' => trim(($shift->notes ? $shift->notes.' | ' : '')."[FORCE CLOSED oleh {$owner->name}]: {$validated['notes']}"),
                'status' => 'FORCE_CLOSED',
                'force_closed_by' => $owner->id,
                'force_closed_at' => now(),
            ]);

            AuditLog::log('SHIFT_FORCE_CLOSE', 'CashierShift', $shift->id, null, [
                'expected_cash_ending' => $expected,
                'actual_cash_ending' => $actual,
                'cash_difference' => $difference,
                'cashier' => $shift->cashier?->name,
                'forced_by' => $owner->name,
                'reason' => $validated['notes'],
            ]);

            return redirect()->back()->with('success', "Shift kasir {$shift->cashier?->name} berhasil ditutup paksa.");
        });
    }

    /**
     * Tindak Lanjut Selisih Kas Shift (04.3)
     */
    public function resolveDiscrepancy(Request $request, $id)
    {
        $validated = $request->validate([
            'difference_status' => 'required|in:EXPLAINED,WRITTEN_OFF',
            'difference_note' => 'required|string|min:3|max:500',
        ]);

        $shift = CashierShift::findOrFail($id);

        if ($shift->status === 'open') {
            return redirect()->back()->withErrors(['message' => 'Shift masih terbuka dan belum memiliki selisih final.']);
        }

        $old = $shift->only(['difference_status', 'difference_note']);
        $shift->update([
            'difference_status' => $validated['difference_status'],
            'difference_note' => $validated['difference_note'],
        ]);

        AuditLog::log('SHIFT_DISCREPANCY_RESOLVED', 'CashierShift', $shift->id, $old, [
            'difference_status' => $validated['difference_status'],
            'difference_note' => $validated['difference_note'],
            'cash_difference' => $shift->cash_difference,
        ]);

        return redirect()->back()->with('success', 'Status selisih kas shift berhasil diperbarui.');
    }
}
