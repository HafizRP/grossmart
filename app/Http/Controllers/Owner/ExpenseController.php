<?php

namespace App\Http\Controllers\Owner;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\CashEntry;
use App\Models\CashierShift;
use App\Models\Expense;
use App\Models\Sequence;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class ExpenseController extends Controller
{
    /**
     * Tampilkan Riwayat Biaya Operasional & Kas Pemilik (Modal / Prive)
     */
    public function index(Request $request): Response
    {
        $category = $request->query('category');
        $source = $request->query('source');

        $query = Expense::with(['shift.cashier', 'creator'])->latest('id');

        if ($category) {
            $query->where('category', $category);
        }
        if ($source && in_array($source, ['CASHIER_DRAWER', 'OWNER_FUNDS', 'DRAWER', 'OWNER'])) {
            $dbSource = in_array($source, ['DRAWER', 'CASHIER_DRAWER']) ? 'CASHIER_DRAWER' : 'OWNER_FUNDS';
            $query->where('source', $dbSource);
        }
        $expenses = $query->paginate(20)->withQueryString();

        $cashEntries = CashEntry::with(['user', 'shift.cashier'])
            ->latest('id')
            ->paginate(20, ['*'], 'cash_page')
            ->withQueryString();

        $startOfMonth = now()->startOfMonth();
        $monthlyTotal = (int) Expense::where('created_at', '>=', $startOfMonth)->sum('amount');
        $drawerTotal = (int) Expense::where('source', 'CASHIER_DRAWER')->where('created_at', '>=', $startOfMonth)->sum('amount');
        $ownerTotal = (int) Expense::where('source', 'OWNER_FUNDS')->where('created_at', '>=', $startOfMonth)->sum('amount');
        $modalTotal = (int) CashEntry::where('direction', 'IN')->where('created_at', '>=', $startOfMonth)->sum('amount');
        $priveTotal = (int) CashEntry::where('direction', 'OUT')->where('created_at', '>=', $startOfMonth)->sum('amount');

        $categories = [
            'Listrik & Air Token',
            'Kantong Kresek & Plastik',
            'Iuran Kebersihan & Keamanan',
            'Transportasi & Bensin Kulakan',
            'Konsumsi & Makan Kasir',
            'Alat Tulis & Lakban',
            'Lain-lain',
        ];

        $openShift = CashierShift::with('cashier')->where('status', 'open')->latest('id')->first();

        return Inertia::render('Owner/Expenses/Index', [
            'expenses' => $expenses,
            'cash_entries' => $cashEntries,
            'open_shift' => $openShift ? [
                'id' => $openShift->id,
                'cashier_name' => $openShift->cashier?->name ?? 'Kasir',
                'expected_cash' => $openShift->calculateExpectedCashEnding(),
            ] : null,
            'summary' => [
                'monthly_total' => $monthlyTotal,
                'drawer_total' => $drawerTotal,
                'owner_total' => $ownerTotal,
                'modal_total' => $modalTotal,
                'prive_total' => $priveTotal,
            ],
            'categories' => $categories,
            'filters' => [
                'category' => $category,
                'source' => $source,
            ],
        ]);
    }

    /**
     * Simpan Pengeluaran Operasional Baru
     */
    public function store(Request $request)
    {
        $request->validate([
            'category' => 'required|string|max:100',
            'amount' => 'required|integer|min:1',
            'source' => 'required|in:DRAWER,OWNER,CASHIER_DRAWER,OWNER_FUNDS',
            'note' => 'nullable|string|max:500',
        ]);

        $user = $request->user();

        return DB::transaction(function () use ($request, $user) {
            $shiftId = null;

            $isDrawer = in_array($request->source, ['DRAWER', 'CASHIER_DRAWER']);
            $dbSource = $isDrawer ? 'CASHIER_DRAWER' : 'OWNER_FUNDS';

            if ($isDrawer) {
                $activeShift = CashierShift::where('status', 'open')->lockForUpdate()->latest('id')->first();
                if ($activeShift) {
                    $shiftId = $activeShift->id;
                    // 04.6: sinkronkan pengeluaran laci ke shift aktif
                    $activeShift->increment('total_cash_expenses', (int) $request->amount);
                }
            }

            $expense = Expense::create([
                'category' => $request->category,
                'amount' => $request->amount,
                'source' => $dbSource,
                'shift_id' => $shiftId,
                'note' => $request->note ?? '-',
                'created_by' => $user->id,
            ]);

            AuditLog::log('CREATE', 'Expense', $expense->id, null, [
                'category' => $expense->category,
                'amount' => $expense->amount,
                'source' => $expense->source,
            ]);

            return redirect()->back()->with('success', 'Biaya operasional sebesar Rp '.number_format($expense->amount, 0, ',', '.').' berhasil dicatat.');
        });
    }

    /**
     * Hapus Catatan Biaya
     */
    public function destroy(Request $request, $id)
    {
        return DB::transaction(function () use ($id) {
            $expense = Expense::lockForUpdate()->findOrFail($id);
            $amount = $expense->amount;
            $category = $expense->category;

            if ($expense->source === 'CASHIER_DRAWER' && $expense->shift_id) {
                $shift = CashierShift::lockForUpdate()->find($expense->shift_id);
                if ($shift && $shift->status === 'open' && $shift->total_cash_expenses >= $amount) {
                    $shift->decrement('total_cash_expenses', $amount);
                }
            }

            $expense->delete();

            AuditLog::log('DELETE', 'Expense', $id, [
                'category' => $category,
                'amount' => $amount,
            ], null);

            return redirect()->back()->with('success', "Catatan pengeluaran {$category} berhasil dihapus.");
        });
    }

    /**
     * Catat Kas Pemilik: Suntik Modal (IN) atau Tarik Prive (OUT) (04.1)
     */
    public function storeCashEntry(Request $request)
    {
        $validated = $request->validate([
            'direction' => 'required|in:IN,OUT',
            'category' => 'required|in:MODAL,PRIVE,LAINNYA',
            'amount' => 'required|integer|min:1',
            'attach_to_shift' => 'nullable|boolean',
            'notes' => 'nullable|string|max:500',
        ]);

        $user = $request->user();

        return DB::transaction(function () use ($validated, $user) {
            $shift = null;
            $attachShift = (bool) ($validated['attach_to_shift'] ?? true);

            if ($attachShift) {
                $shift = CashierShift::where('status', 'open')->lockForUpdate()->latest('id')->first();
            }

            if ($validated['direction'] === 'OUT' && $shift) {
                $drawerBalance = $shift->calculateExpectedCashEnding();
                if ((int) $validated['amount'] > $drawerBalance) {
                    return redirect()->back()->withErrors([
                        'amount' => 'Saldo kas laci shift aktif (Rp '.number_format($drawerBalance, 0, ',', '.').') tidak mencukupi untuk penarikan ini.',
                    ]);
                }
            }

            $entryNumber = Sequence::nextNumber('KAS');

            $entry = CashEntry::create([
                'entry_number' => $entryNumber,
                'direction' => $validated['direction'],
                'category' => $validated['category'],
                'amount' => (int) $validated['amount'],
                'notes' => $validated['notes'] ?? null,
                'user_id' => $user->id,
                'shift_id' => $shift?->id,
                'created_at' => now(),
            ]);

            if ($shift) {
                if ($validated['direction'] === 'IN') {
                    $shift->increment('total_cash_in', (int) $validated['amount']);
                } else {
                    $shift->increment('total_cash_out', (int) $validated['amount']);
                }
            }

            AuditLog::log('CREATE', 'CashEntry', $entry->id, null, [
                'entry_number' => $entryNumber,
                'direction' => $entry->direction,
                'category' => $entry->category,
                'amount' => $entry->amount,
                'shift_id' => $shift?->id,
            ]);

            $label = $validated['direction'] === 'IN' ? 'Kas masuk (Modal)' : 'Kas keluar (Prive)';

            return redirect()->back()->with('success', "{$label} sebesar Rp ".number_format($entry->amount, 0, ',', '.')." berhasil dicatat ({$entryNumber}).");
        });
    }
}
