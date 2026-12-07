import React, { useState, useMemo } from 'react';
import { Modal } from '@/Components/UI/Modal';
import { Button } from '@/Components/UI/Button';
import { Badge } from '@/Components/UI/Badge';
import { formatRupiah } from '@/Utils/format';
import { sound } from '@/Utils/sound';
import { RotateCcw, Check, Plus, Minus } from 'lucide-react';

export interface DenominationItem {
  id: string;
  nominal: number;
  label: string;
  type: 'lembar' | 'koin';
}

export type DenominationCounts = Record<string, number>;

export interface DenominationCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (total: number, counts: DenominationCounts) => void;
  initialCounts?: DenominationCounts;
  title?: string;
}

const denominations: DenominationItem[] = [
  { id: '100000', nominal: 100000, label: 'Rp 100.000', type: 'lembar' },
  { id: '50000', nominal: 50000, label: 'Rp 50.000', type: 'lembar' },
  { id: '20000', nominal: 20000, label: 'Rp 20.000', type: 'lembar' },
  { id: '10000', nominal: 10000, label: 'Rp 10.000', type: 'lembar' },
  { id: '5000', nominal: 5000, label: 'Rp 5.000', type: 'lembar' },
  { id: '2000', nominal: 2000, label: 'Rp 2.000', type: 'lembar' },
  { id: '1000_bill', nominal: 1000, label: 'Rp 1.000 (Lembar)', type: 'lembar' },
  { id: '1000_coin', nominal: 1000, label: 'Rp 1.000 (Koin)', type: 'koin' },
  { id: '500', nominal: 500, label: 'Rp 500 (Koin)', type: 'koin' },
  { id: '200', nominal: 200, label: 'Rp 200 (Koin)', type: 'koin' },
  { id: '100', nominal: 100, label: 'Rp 100 (Koin)', type: 'koin' },
];

export const DenominationCalculatorModal: React.FC<DenominationCalculatorModalProps> = ({
  isOpen,
  onClose,
  onApply,
  initialCounts = {},
  title = 'Hitung Pecahan Uang',
}) => {
  const [counts, setCounts] = useState<DenominationCounts>(initialCounts);

  const handleCountChange = (id: string, delta: number) => {
    sound.playClick();
    setCounts((prev) => {
      const current = prev[id] || 0;
      const next = Math.max(0, current + delta);
      return { ...prev, [id]: next };
    });
  };

  const handleDirectInput = (id: string, value: string) => {
    const parsed = parseInt(value, 10);
    const valid = isNaN(parsed) || parsed < 0 ? 0 : parsed;
    setCounts((prev) => ({ ...prev, [id]: valid }));
  };

  const handleReset = () => {
    sound.playClick();
    setCounts({});
  };

  const grandTotal = useMemo(() => {
    return denominations.reduce((acc, item) => {
      const qty = counts[item.id] || 0;
      return acc + qty * item.nominal;
    }, 0);
  }, [counts]);

  const handleSaveAndApply = () => {
    sound.playChime();
    onApply(grandTotal, counts);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      maxWidth="xl"
      footer={
        <div className="flex flex-col sm:flex-row items-center justify-between w-full gap-2.5">
          <Button
            variant="ghost"
            size="sm"
            soundFeedback="click"
            onClick={handleReset}
            className="text-rose-600 dark:text-rose-400 w-full sm:w-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Ulangi Hitungan</span>
          </Button>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Batal
            </Button>
            <Button variant="primary" size="sm" onClick={handleSaveAndApply}>
              <Check className="w-3.5 h-3.5" />
              <span>Gunakan ({formatRupiah(grandTotal)})</span>
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl p-4 text-center">
          <span className="text-xs font-medium text-emerald-800 dark:text-emerald-300 block">
            Total Uang Terhitung
          </span>
          <span className="text-2xl sm:text-3xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 block tabular-nums">
            {formatRupiah(grandTotal)}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[55vh] overflow-y-auto pr-1">
          {denominations.map((item) => {
            const count = counts[item.id] || 0;
            const subtotal = count * item.nominal;

            return (
              <div
                key={item.id}
                className="flex items-center justify-between p-2.5 bg-gray-50 dark:bg-slate-950 rounded-xl border border-gray-200 dark:border-slate-800"
              >
                <div className="min-w-0 flex-1 pr-2">
                  <div className="flex items-center gap-1.5">
                    <Badge variant={item.type === 'lembar' ? 'info' : 'warning'}>
                      {item.type}
                    </Badge>
                    <span className="text-xs font-semibold text-gray-900 dark:text-slate-100">
                      {item.label}
                    </span>
                  </div>

                  <span className="text-xs text-gray-500 dark:text-slate-400 block mt-0.5 tabular-nums">
                    = {formatRupiah(subtotal)}
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCountChange(item.id, -1)}
                    className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
                    aria-label="Kurangi"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>

                  <input
                    type="number"
                    min="0"
                    value={count || ''}
                    placeholder="0"
                    onChange={(e) => handleDirectInput(item.id, e.target.value)}
                    className="w-14 h-7 text-center text-xs font-semibold bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-md text-gray-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
                  />

                  <button
                    type="button"
                    onClick={() => handleCountChange(item.id, 1)}
                    className="w-7 h-7 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center cursor-pointer"
                    aria-label="Tambah"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Modal>
  );
};

export default DenominationCalculatorModal;
