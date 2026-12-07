import React from 'react';
import { formatRupiah } from '@/Utils/format';
import { sound } from '@/Utils/sound';
import { Check, Plus } from 'lucide-react';

export interface QuickCashButtonsProps {
  totalAmount: number;
  currentCashGiven?: number;
  onSelectAmount: (amount: number) => void;
  onAddAmount?: (amount: number) => void;
}

interface BillPreset {
  value: number;
  label: string;
  sublabel: string;
  pillColor: string;
}

const billsConfig: BillPreset[] = [
  { value: 100000, label: '100.000', sublabel: 'Merah', pillColor: 'border-rose-200 text-rose-700 bg-rose-50 dark:border-rose-800 dark:text-rose-300 dark:bg-rose-950/40' },
  { value: 50000, label: '50.000', sublabel: 'Biru', pillColor: 'border-sky-200 text-sky-700 bg-sky-50 dark:border-sky-800 dark:text-sky-300 dark:bg-sky-950/40' },
  { value: 20000, label: '20.000', sublabel: 'Hijau', pillColor: 'border-emerald-200 text-emerald-700 bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300 dark:bg-emerald-950/40' },
  { value: 10000, label: '10.000', sublabel: 'Ungu', pillColor: 'border-purple-200 text-purple-700 bg-purple-50 dark:border-purple-800 dark:text-purple-300 dark:bg-purple-950/40' },
];

export const QuickCashButtons: React.FC<QuickCashButtonsProps> = ({
  totalAmount,
  currentCashGiven = 0,
  onSelectAmount,
  onAddAmount,
}) => {
  const dynamicSuggestions: number[] = [];
  if (totalAmount > 0) {
    const nextFiveThousand = Math.ceil(totalAmount / 5000) * 5000;
    if (nextFiveThousand > totalAmount && !dynamicSuggestions.includes(nextFiveThousand)) {
      dynamicSuggestions.push(nextFiveThousand);
    }

    const nextTenThousand = Math.ceil(totalAmount / 10000) * 10000;
    if (nextTenThousand > totalAmount && !dynamicSuggestions.includes(nextTenThousand)) {
      dynamicSuggestions.push(nextTenThousand);
    }

    const nextFiftyThousand = Math.ceil(totalAmount / 50000) * 50000;
    if (nextFiftyThousand > totalAmount && !dynamicSuggestions.includes(nextFiftyThousand)) {
      dynamicSuggestions.push(nextFiftyThousand);
    }
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => {
          sound.playClick();
          onSelectAmount(totalAmount);
        }}
        className="w-full h-11 px-4 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/60 transition-colors rounded-xl border border-emerald-200 dark:border-emerald-800 flex items-center justify-between cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-emerald-600 text-white flex items-center justify-center">
            <Check className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            Uang Pas
          </span>
        </div>
        <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
          {formatRupiah(totalAmount)}
        </span>
      </button>

      <div>
        <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1.5">
          Pilihan Pecahan
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {billsConfig.map((bill) => {
            const isSelected = currentCashGiven === bill.value;
            return (
              <button
                key={bill.value}
                type="button"
                onClick={() => {
                  sound.playClick();
                  onSelectAmount(bill.value);
                }}
                className={`p-2.5 rounded-xl border transition-colors flex flex-col justify-between text-left cursor-pointer ${
                  bill.pillColor
                } ${isSelected ? 'ring-2 ring-emerald-500' : ''}`}
              >
                <div className="flex items-center justify-between w-full text-xs opacity-80">
                  <span>{bill.sublabel}</span>
                  <span>Rp</span>
                </div>
                <span className="text-sm font-bold tabular-nums mt-0.5">
                  {bill.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        {dynamicSuggestions.map((sug) => (
          <button
            key={sug}
            type="button"
            onClick={() => {
              sound.playClick();
              onSelectAmount(sug);
            }}
            className="h-8 px-2.5 rounded-lg bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 border border-gray-200 dark:border-slate-700 text-xs font-medium tabular-nums cursor-pointer transition-colors"
          >
            {formatRupiah(sug)}
          </button>
        ))}

        {onAddAmount && (
          <>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onAddAmount(10000);
              }}
              className="h-8 px-2.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-gray-50 dark:hover:bg-slate-800 text-gray-600 dark:text-slate-300 border border-gray-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>10rb</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onAddAmount(50000);
              }}
              className="h-8 px-2.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-gray-50 dark:hover:bg-slate-800 text-gray-600 dark:text-slate-300 border border-gray-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>50rb</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export default QuickCashButtons;
