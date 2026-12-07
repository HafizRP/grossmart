import React, { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import { Button } from '@/Components/UI/Button';
import { Card } from '@/Components/UI/Card';
import { DenominationCalculatorModal, DenominationCounts } from '@/Components/POS/DenominationCalculatorModal';
import { sound } from '@/Utils/sound';
import { ToastProvider } from '@/Components/UI/Toast';
import { Calculator, ArrowRight, User, Store } from 'lucide-react';
import { ThemeToggle } from '@/Components/UI/ThemeToggle';

export interface ShiftOpenProps {
  cashier?: {
    id: number;
    name: string;
    username: string;
  };
  cashierName?: string;
}

export const ShiftOpen: React.FC<ShiftOpenProps> = ({ cashier, cashierName }) => {
  const displayName = cashier?.name || cashierName || 'Kasir';
  const [startingCash, setStartingCash] = useState<number>(100000);
  const [isCalculatorOpen, setIsCalculatorOpen] = useState<boolean>(false);
  const [denominationCounts, setDenominationCounts] = useState<DenominationCounts>({});
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [notes, setNotes] = useState<string>('');

  const modalPresets = [50000, 100000, 150000, 200000];

  const handleOpenShift = (e: React.FormEvent) => {
    e.preventDefault();
    if (startingCash < 0) {
      sound.playError();
      return;
    }

    sound.playChime();
    setIsSubmitting(true);

    router.post('/pos/shifts/open', {
      starting_cash: startingCash,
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
      <Head title="Buka Shift Kasir - Grossmart" />

      <div className="min-h-screen bg-gray-50 dark:bg-slate-950 text-gray-900 dark:text-slate-100 flex flex-col items-center justify-center p-4 relative">
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
          <ThemeToggle />
        </div>

        <Card className="max-w-md w-full p-6 sm:p-7 space-y-5">
          <div className="text-center space-y-2">
            <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center mx-auto">
              <Store className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-slate-100">
              Buka Shift Kasir
            </h1>
            <div className="inline-flex items-center gap-1.5 text-sm text-gray-600 dark:text-slate-400">
              <User className="w-4 h-4 text-emerald-600" />
              <span>Petugas: <strong className="text-gray-900 dark:text-slate-200">{displayName}</strong></span>
            </div>
          </div>

          <form onSubmit={handleOpenShift} className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="starting-cash-input" className="text-sm font-medium text-gray-700 dark:text-slate-300">
                  Modal Awal di Laci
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
                  id="starting-cash-input"
                  type="number"
                  min="0"
                  step="500"
                  value={startingCash || ''}
                  onChange={(e) => setStartingCash(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  placeholder="0"
                  className="w-full h-12 pl-10 pr-3.5 text-xl font-bold bg-white dark:bg-slate-950 border border-gray-300 dark:border-slate-700 rounded-lg text-gray-900 dark:text-slate-100 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 tabular-nums"
                />
              </div>

              <div className="grid grid-cols-4 gap-2 mt-2">
                {modalPresets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setStartingCash(preset);
                    }}
                    className={`py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      startingCash === preset
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    Rp {(preset / 1000).toLocaleString('id-ID')}.000
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="shift-notes" className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1.5">
                Catatan (Opsional)
              </label>
              <textarea
                id="shift-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Uang kembalian kecil sudah disiapkan"
                className="w-full text-sm bg-white dark:bg-slate-950 border border-gray-300 dark:border-slate-700 rounded-lg p-2.5 text-gray-900 dark:text-slate-100 placeholder-gray-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="xl"
              fullWidth
              isLoading={isSubmitting}
            >
              <span>Mulai Shift &amp; Buka Kasir</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>
        </Card>

        <DenominationCalculatorModal
          isOpen={isCalculatorOpen}
          initialCounts={denominationCounts}
          onClose={() => setIsCalculatorOpen(false)}
          onApply={(total, counts) => {
            setStartingCash(total);
            setDenominationCounts(counts);
            setIsCalculatorOpen(false);
          }}
        />
      </div>
    </ToastProvider>
  );
};

export default ShiftOpen;
