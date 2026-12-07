import React, { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import { PosLayout } from '@/Layouts/PosLayout';
import { Button } from '@/Components/UI/Button';
import { Card } from '@/Components/UI/Card';
import { formatRupiah } from '@/Utils/format';
import { sound } from '@/Utils/sound';
import { useToast } from '@/Components/UI/Toast';
import { Wallet, ArrowRight, ArrowLeft } from 'lucide-react';

export interface OwnerOption {
  id: number;
  name: string;
}

export interface ShiftInfo {
  id: number;
  start_time: string;
  starting_cash: number;
  cashier?: {
    name: string;
  };
}

export interface CashDropPageProps {
  shift: ShiftInfo;
  owners: OwnerOption[];
}

export const CashDrop: React.FC<CashDropPageProps> = ({
  shift,
  owners = [],
}) => {
  const toast = useToast();
  const [amount, setAmount] = useState<number>(100000);
  const [receivedBy, setReceivedBy] = useState<number>(owners[0]?.id || 1);
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const quickAmounts = [100000, 200000, 500000, 1000000];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (amount < 1000) {
      toast.warning('Nominal setoran minimal Rp 1.000');
      sound.playError();
      return;
    }

    if (!receivedBy) {
      toast.warning('Pilih penerima setoran');
      return;
    }

    sound.playChime();
    setIsSubmitting(true);

    router.post('/pos/cash-drops', {
      amount,
      received_by: receivedBy,
      notes: notes.trim() || null,
    }, {
      onSuccess: () => setIsSubmitting(false),
      onError: (errors) => {
        setIsSubmitting(false);
        sound.playError();
        const errFirst = Object.values(errors)[0];
        toast.error(typeof errFirst === 'string' ? errFirst : 'Gagal mencatat setoran kas');
      },
    });
  };

  return (
    <PosLayout title="Setor Kas - Grossmart" shiftStartTime={shift?.start_time} scrollable>
      <Head title="Setor Kas - Grossmart" />

      <div className="max-w-lg mx-auto w-full py-4 sm:py-6">
        <Card className="p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-3 border-b border-gray-200 dark:border-slate-800 pb-4">
            <div className="w-10 h-10 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-gray-900 dark:text-slate-100">
                Setor Kas ke Pemilik
              </h1>
              <p className="text-sm text-gray-500 dark:text-slate-400">
                Catat pengambilan uang tunai dari laci kasir.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="cash-drop-amount" className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1.5">
                Jumlah Setoran
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-sm font-medium text-gray-500 select-none">
                  Rp
                </span>
                <input
                  id="cash-drop-amount"
                  type="number"
                  min="1000"
                  step="1000"
                  value={amount || ''}
                  onChange={(e) => setAmount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  placeholder="0"
                  className="w-full h-11 pl-10 pr-3.5 text-lg font-bold bg-white dark:bg-slate-950 text-gray-900 dark:text-slate-100 border border-gray-300 dark:border-slate-700 rounded-lg focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 tabular-nums"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
                {quickAmounts.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setAmount(q);
                    }}
                    className={`py-2 px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      amount === q
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {formatRupiah(q)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="cash-drop-received-by" className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1.5">
                Diterima Oleh
              </label>
              <select
                id="cash-drop-received-by"
                value={receivedBy}
                onChange={(e) => setReceivedBy(parseInt(e.target.value, 10))}
                className="w-full h-10 px-3 text-sm bg-white dark:bg-slate-950 text-gray-900 dark:text-slate-100 border border-gray-300 dark:border-slate-700 rounded-lg focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
              >
                {owners.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="cash-drop-notes" className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1.5">
                Catatan (Opsional)
              </label>
              <input
                id="cash-drop-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Setoran kas siang"
                className="w-full h-10 px-3 text-sm bg-white dark:bg-slate-950 text-gray-900 dark:text-slate-100 border border-gray-300 dark:border-slate-700 rounded-lg focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div className="flex gap-2.5 pt-2">
              <Button type="button" variant="secondary" onClick={() => router.visit('/pos')} className="shrink-0">
                <ArrowLeft className="w-4 h-4" />
                <span>Batal</span>
              </Button>
              <Button type="submit" variant="primary" isLoading={isSubmitting} className="flex-1 whitespace-nowrap">
                <span>Simpan Setoran</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </PosLayout>
  );
};

export default CashDrop;
