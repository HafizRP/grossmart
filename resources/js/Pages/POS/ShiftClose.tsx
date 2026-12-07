import React, { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import { Button } from '@/Components/UI/Button';
import { Card } from '@/Components/UI/Card';
import { DenominationCalculatorModal, DenominationCounts } from '@/Components/POS/DenominationCalculatorModal';
import { formatRupiah, formatTanggalWaktu } from '@/Utils/format';
import { sound } from '@/Utils/sound';
import { ToastProvider } from '@/Components/UI/Toast';
import { Lock, Calculator, CheckCircle2, AlertTriangle, ArrowLeft, LogOut, Info } from 'lucide-react';
import { ThemeToggle } from '@/Components/UI/ThemeToggle';

export interface ShiftCloseProps {
  shift?: {
    id: number;
    start_time: string;
    cashier_name: string;
  };
  shiftId?: number;
  cashierName?: string;
  startTime?: string;
  isClosed?: boolean;
  summary?: {
    id: number;
    start_time: string;
    end_time?: string;
    starting_cash: number;
    total_cash_sales: number;
    expected_cash_ending: number;
    actual_cash_ending: number;
    cash_difference: number;
    notes?: string;
  } | null;
  expectedCashEnding?: number;
  actualCashEnding?: number;
  cashDifference?: number;
  totalSalesCount?: number;
}

export const ShiftClose: React.FC<ShiftCloseProps> = ({
  shift,
  cashierName,
  startTime,
  isClosed = false,
  summary,
  expectedCashEnding,
  actualCashEnding,
  cashDifference,
  totalSalesCount = 0,
}) => {
  const activeCashierName = shift?.cashier_name ?? cashierName ?? 'Kasir';
  const rawStartTime = shift?.start_time ?? startTime;
  const activeStartTime = rawStartTime ? formatTanggalWaktu(rawStartTime) : '-';

  const finalExpected = summary?.expected_cash_ending ?? expectedCashEnding ?? 0;
  const finalActual = summary?.actual_cash_ending ?? actualCashEnding ?? 0;
  const finalDiff = summary?.cash_difference ?? cashDifference ?? 0;
  const [actualCash, setActualCash] = useState<number>(0);
  const [isCalculatorOpen, setIsCalculatorOpen] = useState<boolean>(false);
  const [denominationCounts, setDenominationCounts] = useState<DenominationCounts>({});
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [notes, setNotes] = useState<string>('');

  const handleCloseShift = (e: React.FormEvent) => {
    e.preventDefault();
    if (actualCash < 0) {
      sound.playError();
      return;
    }

    if (!window.confirm('Pastikan uang di laci sudah dihitung. Lanjutkan tutup shift?')) {
      return;
    }

    sound.playChime();
    setIsSubmitting(true);

    router.post('/pos/shifts/close', {
      actual_cash_ending: actualCash,
      denomination_details: Object.keys(denominationCounts).length > 0 ? denominationCounts : null,
      notes: notes.trim() || null,
    }, {
      onError: () => {
        setIsSubmitting(false);
        sound.playError();
      },
      onFinish: () => setIsSubmitting(false),
    });
  };

  return (
    <ToastProvider>
      <Head title="Tutup Shift Kasir - Grossmart" />

      <div className="min-h-screen bg-gray-50 dark:bg-slate-950 text-gray-900 dark:text-slate-100 flex flex-col items-center justify-center p-4 relative">
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
          <ThemeToggle />
        </div>

        <Card className="max-w-md w-full p-6 sm:p-7 space-y-5">
          <div className="text-center space-y-1.5">
            <div className="w-11 h-11 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <Lock className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-slate-100">
              Tutup Shift Kasir
            </h1>
            <p className="text-sm text-gray-500 dark:text-slate-400">
              Kasir: <strong className="text-gray-800 dark:text-slate-200">{activeCashierName}</strong> &bull; Mulai {activeStartTime}
            </p>
          </div>

          {!isClosed && (
            <div className="p-3 bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 rounded-lg text-sm text-sky-900 dark:text-sky-200 flex items-start gap-2.5">
              <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
              <p className="text-xs leading-relaxed">
                Hitung semua uang tunai yang ada di laci saat ini, lalu masukkan jumlahnya di bawah sebelum melihat hasil rekap sistem.
              </p>
            </div>
          )}

          {isClosed ? (
            <div className="space-y-4">
              <div className="p-4 bg-gray-50 dark:bg-slate-950 rounded-lg border border-gray-200 dark:border-slate-800 space-y-2.5 text-sm">
                <div className="flex justify-between pb-2 border-b border-gray-200 dark:border-slate-800">
                  <span className="text-gray-500">Jumlah Transaksi</span>
                  <span className="font-semibold text-gray-900 dark:text-slate-100">{totalSalesCount} nota</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Catatan Sistem</span>
                  <span className="font-semibold tabular-nums">{formatRupiah(finalExpected)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Uang Dihitung</span>
                  <span className="font-semibold text-emerald-600 tabular-nums">{formatRupiah(finalActual)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-gray-200 dark:border-slate-800">
                  <span className="text-gray-600 font-medium">Selisih</span>
                  <span
                    className={`font-bold tabular-nums ${
                      finalDiff === 0
                        ? 'text-emerald-600'
                        : finalDiff > 0
                        ? 'text-sky-600'
                        : 'text-rose-600'
                    }`}
                  >
                    {finalDiff === 0
                      ? 'Sesuai (Rp 0)'
                      : `${finalDiff > 0 ? '+' : ''}${formatRupiah(finalDiff)}`}
                  </span>
                </div>
              </div>

              <div
                className={`p-3 rounded-lg border flex items-center gap-2.5 text-sm ${
                  finalDiff === 0
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
                    : finalDiff > 0
                    ? 'bg-sky-50 border-sky-200 text-sky-800 dark:bg-sky-950/40 dark:border-sky-800 dark:text-sky-200'
                    : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-200'
                }`}
              >
                {finalDiff === 0 ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
                    <span>Jumlah uang fisik sesuai dengan catatan transaksi.</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600" />
                    <span>
                      {finalDiff > 0
                        ? 'Uang fisik lebih besar dari catatan sistem.'
                        : 'Uang fisik kurang dari catatan sistem. Periksa kembali nota transaksi.'}
                    </span>
                  </>
                )}
              </div>

              <div className="flex gap-2 pt-1">
                <Button variant="secondary" size="md" fullWidth onClick={() => window.print()}>
                  Cetak Rekap
                </Button>
                <Button variant="danger" size="md" fullWidth onClick={() => router.post('/logout')}>
                  <LogOut className="w-4 h-4" />
                  <span>Selesai &amp; Keluar</span>
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleCloseShift} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="actual-cash-input" className="text-sm font-medium text-gray-700 dark:text-slate-300">
                    Total Uang Tunai di Laci
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setIsCalculatorOpen(true);
                    }}
                    className="text-xs font-medium text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 flex items-center gap-1 cursor-pointer"
                  >
                    <Calculator className="w-3.5 h-3.5" />
                    <span>Hitung Pecahan</span>
                  </button>
                </div>

                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-sm font-medium text-gray-500 select-none">
                    Rp
                  </span>
                  <input
                    id="actual-cash-input"
                    type="number"
                    min="0"
                    step="500"
                    value={actualCash || ''}
                    onChange={(e) => setActualCash(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    placeholder="0"
                    className="w-full h-12 pl-10 pr-3.5 text-xl font-bold bg-white dark:bg-slate-950 border border-gray-300 dark:border-slate-700 rounded-lg text-gray-900 dark:text-slate-100 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="close-notes" className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1.5">
                  Catatan (Opsional)
                </label>
                <textarea
                  id="close-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Sudah setor Rp 500.000 ke pemilik"
                  className="w-full text-sm bg-white dark:bg-slate-950 border border-gray-300 dark:border-slate-700 rounded-lg p-2.5 text-gray-900 dark:text-slate-100 placeholder-gray-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <Button type="button" variant="secondary" size="lg" onClick={() => router.visit('/pos')}>
                  <ArrowLeft className="w-4 h-4" />
                  <span>Kembali</span>
                </Button>

                <Button type="submit" variant="danger" size="lg" fullWidth isLoading={isSubmitting}>
                  <Lock className="w-4 h-4" />
                  <span>Tutup Shift</span>
                </Button>
              </div>
            </form>
          )}
        </Card>

        <DenominationCalculatorModal
          isOpen={isCalculatorOpen}
          initialCounts={denominationCounts}
          onClose={() => setIsCalculatorOpen(false)}
          onApply={(total, counts) => {
            setActualCash(total);
            setDenominationCounts(counts);
            setIsCalculatorOpen(false);
          }}
        />
      </div>
    </ToastProvider>
  );
};

export default ShiftClose;
