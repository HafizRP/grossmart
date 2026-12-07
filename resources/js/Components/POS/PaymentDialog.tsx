import React, { useState, useMemo, useEffect } from 'react';
import { Modal } from '@/Components/UI/Modal';
import { Button } from '@/Components/UI/Button';
import { Badge } from '@/Components/UI/Badge';
import { Customer, PaymentData, PaymentMethod } from '@/types/pos';
import { formatRupiah, calculateChangeBreakdown } from '@/Utils/format';
import { sound } from '@/Utils/sound';
import {
  Banknote,
  QrCode,
  BookOpen,
  Split,
  Printer,
  Coins,
  AlertCircle,
  Delete,
} from 'lucide-react';

export interface PaymentDialogProps {
  isOpen: boolean;
  onClose: () => void;
  grandTotal: number;
  customers: Customer[];
  activeCustomerId?: number | null;
  onProcessPayment: (payment: PaymentData) => void;
  isProcessing?: boolean;
}

export const PaymentDialog: React.FC<PaymentDialogProps> = ({
  isOpen,
  onClose,
  grandTotal,
  customers,
  activeCustomerId = null,
  onProcessPayment,
  isProcessing = false,
}) => {
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [cashGiven, setCashGiven] = useState<number>(0);
  const [transferAmount, setTransferAmount] = useState<number>(0);
  const [receivableAmount, setReceivableAmount] = useState<number>(0);
  const [receivableDueDate, setReceivableDueDate] = useState<string>('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(activeCustomerId);
  const [pointsToRedeem, setPointsToRedeem] = useState<number>(0);
  const [transferBank, setTransferBank] = useState<string>('BCA');
  const [transferRef, setTransferRef] = useState<string>('');
  const isRounded = true;

  useEffect(() => {
    if (isOpen) {
      setSelectedCustomerId(activeCustomerId);
      setCashGiven(0);
      setTransferAmount(0);
      setReceivableAmount(0);
      setPointsToRedeem(0);
      setMethod('CASH');
    }
  }, [isOpen, activeCustomerId]);

  const selectedCustomer = useMemo(() => {
    return customers.find((c) => c.id === selectedCustomerId) || null;
  }, [customers, selectedCustomerId]);

  const pointsDiscountValue = pointsToRedeem * 100;
  const netPayable = Math.max(0, grandTotal - pointsDiscountValue);

  const roundingAmount = useMemo(() => {
    if (!isRounded || method !== 'CASH') return 0;
    const remainder = netPayable % 100;
    return remainder === 0 ? 0 : 100 - remainder;
  }, [netPayable, isRounded, method]);

  const finalTotalToPay = netPayable + roundingAmount;

  const changeDue = useMemo(() => {
    if (method === 'CASH') {
      return Math.max(0, cashGiven - finalTotalToPay);
    }
    if (method === 'SPLIT') {
      const totalPaid = cashGiven + transferAmount + receivableAmount;
      return Math.max(0, totalPaid - finalTotalToPay);
    }
    return 0;
  }, [method, cashGiven, transferAmount, receivableAmount, finalTotalToPay]);

  const changeBreakdown = useMemo(() => {
    if (method === 'CASH' || (method === 'SPLIT' && changeDue > 0)) {
      return calculateChangeBreakdown(changeDue);
    }
    return [];
  }, [changeDue, method]);

  const isValid = useMemo(() => {
    if (isProcessing) return false;

    if (method === 'CASH') {
      return cashGiven >= finalTotalToPay;
    }
    if (method === 'TRANSFER') {
      return true;
    }
    if (method === 'RECEIVABLE') {
      if (!selectedCustomer) return false;
      const sisaLimit = selectedCustomer.max_receivable_limit - selectedCustomer.current_receivable;
      return sisaLimit >= finalTotalToPay;
    }
    if (method === 'SPLIT') {
      const totalCovered = cashGiven + transferAmount + receivableAmount;
      if (totalCovered < finalTotalToPay) return false;
      if (receivableAmount > 0) {
        if (!selectedCustomer) return false;
        const sisaLimit = selectedCustomer.max_receivable_limit - selectedCustomer.current_receivable;
        if (sisaLimit < receivableAmount) return false;
      }
      return true;
    }
    return false;
  }, [method, cashGiven, transferAmount, receivableAmount, finalTotalToPay, selectedCustomer, isProcessing]);

  const handleNumpadPress = (digit: string) => {
    sound.playClick();
    if (digit === 'C') {
      setCashGiven(0);
      return;
    }
    if (digit === 'BACK') {
      const str = cashGiven.toString();
      if (str.length <= 1) {
        setCashGiven(0);
      } else {
        setCashGiven(parseInt(str.slice(0, -1), 10) || 0);
      }
      return;
    }

    const currentStr = cashGiven === 0 ? '' : cashGiven.toString();
    const nextStr = currentStr + digit;
    const nextVal = parseInt(nextStr, 10);
    if (!isNaN(nextVal) && nextVal <= 100000000) {
      setCashGiven(nextVal);
    }
  };

  const handleExecutePayment = () => {
    if (!isValid || isProcessing) {
      sound.playError();
      return;
    }

    sound.playChime();
    const paymentData: PaymentData = {
      payment_method: method,
      cash_amount: method === 'CASH' ? finalTotalToPay : method === 'SPLIT' ? cashGiven : 0,
      transfer_amount: method === 'TRANSFER' ? finalTotalToPay : method === 'SPLIT' ? transferAmount : 0,
      receivable_amount: method === 'RECEIVABLE' ? finalTotalToPay : method === 'SPLIT' ? receivableAmount : 0,
      receivable_due_date: receivableDueDate || undefined,
      points_redeemed: pointsToRedeem > 0 ? pointsToRedeem : undefined,
      points_discount_value: pointsDiscountValue > 0 ? pointsDiscountValue : undefined,
      rounding_amount: roundingAmount,
      cash_given: cashGiven,
      change_due: changeDue,
      customer_id: selectedCustomerId || undefined,
      customer_name: selectedCustomer?.name,
      transfer_bank_name: transferBank || undefined,
      transfer_reference_number: transferRef || undefined,
    };

    onProcessPayment(paymentData);
  };

  const paymentMethods: Array<{ id: PaymentMethod; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'CASH', label: 'Tunai', icon: Banknote },
    { id: 'TRANSFER', label: 'QRIS / Transfer', icon: QrCode },
    { id: 'RECEIVABLE', label: 'Bon Tempo', icon: BookOpen },
    { id: 'SPLIT', label: 'Campur', icon: Split },
  ];

  const quickCashOptions = useMemo(() => {
    const list: number[] = [finalTotalToPay];
    const baseDenominations = [10000, 20000, 50000, 100000, 200000];
    for (const d of baseDenominations) {
      if (d > finalTotalToPay && !list.includes(d)) {
        list.push(d);
      }
    }
    return list.slice(0, 4);
  }, [finalTotalToPay]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Pembayaran"
      maxWidth="2xl"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-gray-900 dark:text-slate-100">
        {/* Kolom Kiri: Total, Metode & Pelanggan */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl p-4">
            <span className="text-xs font-medium text-emerald-800 dark:text-emerald-300 block">
              Total Tagihan
            </span>
            <div className="mt-1">
              <span className="text-2xl sm:text-3xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {formatRupiah(finalTotalToPay)}
              </span>
            </div>
            {roundingAmount > 0 && (
              <span className="text-xs text-emerald-700 dark:text-emerald-300 block mt-1 tabular-nums">
                Termasuk pembulatan +{formatRupiah(roundingAmount)}
              </span>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1.5">
              Metode Pembayaran
            </label>
            <div className="grid grid-cols-2 gap-2">
              {paymentMethods.map((m) => {
                const IconComp = m.icon;
                const isSelected = method === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setMethod(m.id);
                    }}
                    className={`h-11 px-3 rounded-lg text-xs font-semibold transition-colors border flex items-center justify-center gap-2 cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-200 border-gray-300 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    <IconComp className="w-4 h-4 shrink-0" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-3 bg-gray-50 dark:bg-slate-950 rounded-xl border border-gray-200 dark:border-slate-800 space-y-2">
            <label className="block text-xs font-medium text-gray-600 dark:text-slate-400">
              Pelanggan
            </label>
            <select
              value={selectedCustomerId || ''}
              onChange={(e) => setSelectedCustomerId(e.target.value ? Number(e.target.value) : null)}
              className="w-full h-10 px-3 text-sm bg-white dark:bg-slate-900 text-gray-900 dark:text-slate-100 border border-gray-300 dark:border-slate-700 rounded-lg focus:border-emerald-600 focus:outline-none"
            >
              <option value="">Pembeli Umum (Tanpa Akun)</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.phone ? `(${c.phone})` : ''} &bull; Sisa Limit: {formatRupiah(c.max_receivable_limit - c.current_receivable)}
                </option>
              ))}
            </select>

            {selectedCustomer && (
              <div className="pt-2 border-t border-gray-200 dark:border-slate-800 text-xs space-y-1.5 text-gray-700 dark:text-slate-300">
                <div className="flex justify-between items-center">
                  <span className="text-gray-500 dark:text-slate-400">Poin Belanja</span>
                  <Badge variant="success">{selectedCustomer.points} Poin</Badge>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-500 dark:text-slate-400">Sisa Limit Bon</span>
                  <span className="font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                    {formatRupiah(selectedCustomer.max_receivable_limit - selectedCustomer.current_receivable)}
                  </span>
                </div>

                {selectedCustomer.points >= 50 && (
                  <label className="pt-1 flex items-center justify-between cursor-pointer">
                    <span>Tukar 50 Poin (-Rp 5.000)</span>
                    <input
                      type="checkbox"
                      checked={pointsToRedeem > 0}
                      onChange={(e) => setPointsToRedeem(e.target.checked ? 50 : 0)}
                      className="w-4 h-4 rounded text-emerald-600 border-gray-300 dark:border-slate-700 dark:bg-slate-900 focus:ring-emerald-500"
                    />
                  </label>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Kolom Kanan: Input Nominal & Kembalian */}
        <div className="lg:col-span-7 space-y-4">
          {method === 'CASH' && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                  Uang Tunai Diterima
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-sm font-medium text-gray-500 select-none">
                    Rp
                  </span>
                  <input
                    type="number"
                    value={cashGiven || ''}
                    placeholder="0"
                    onChange={(e) => setCashGiven(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-full h-12 pl-10 pr-3 text-xl font-bold text-gray-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-gray-300 dark:border-slate-700 rounded-lg focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {quickCashOptions.map((amt, idx) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setCashGiven(amt);
                    }}
                    className={`h-9 px-2 rounded-lg text-xs font-semibold tabular-nums border transition-colors cursor-pointer ${
                      cashGiven === amt
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-gray-50 dark:bg-slate-800 text-gray-700 dark:text-slate-200 border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {idx === 0 ? 'Uang Pas' : formatRupiah(amt)}
                  </button>
                ))}
              </div>

              <div className="bg-gray-50 dark:bg-slate-950 p-2.5 rounded-xl border border-gray-200 dark:border-slate-800">
                <div className="grid grid-cols-3 gap-1.5">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'BACK'].map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleNumpadPress(key)}
                      className={`h-11 rounded-lg font-semibold text-sm transition-colors flex items-center justify-center cursor-pointer select-none border ${
                        key === 'BACK'
                          ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800 hover:bg-rose-100'
                          : 'bg-white dark:bg-slate-900 hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-800 dark:text-slate-100 border-gray-200 dark:border-slate-700'
                      }`}
                    >
                      {key === 'BACK' ? <Delete className="w-4 h-4" /> : key}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {method === 'TRANSFER' && (
            <div className="p-4 bg-gray-50 dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-xl space-y-3">
              <div className="flex items-center gap-2 text-sky-700 dark:text-sky-400">
                <QrCode className="w-5 h-5" />
                <h4 className="text-sm font-semibold">Transfer Bank / QRIS</h4>
              </div>
              <p className="text-xs text-gray-600 dark:text-slate-400 leading-relaxed">
                Pastikan pembayaran <strong className="text-gray-900 dark:text-slate-100 tabular-nums">{formatRupiah(finalTotalToPay)}</strong> sudah diterima sebelum menyelesaikan transaksi.
              </p>

              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                  Rekening / Tujuan
                </label>
                <select
                  value={transferBank}
                  onChange={(e) => setTransferBank(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white dark:bg-slate-900 text-gray-900 dark:text-slate-100 border border-gray-300 dark:border-slate-700 rounded-lg focus:border-emerald-600"
                >
                  <option value="BCA">BCA</option>
                  <option value="BRI">BRI</option>
                  <option value="MANDIRI">Bank Mandiri</option>
                  <option value="QRIS">QRIS Toko</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                  Nomor Referensi (Opsional)
                </label>
                <input
                  type="text"
                  value={transferRef}
                  onChange={(e) => setTransferRef(e.target.value)}
                  placeholder="Contoh: REF-881249"
                  className="w-full h-10 px-3 text-sm bg-white dark:bg-slate-900 text-gray-900 dark:text-slate-100 border border-gray-300 dark:border-slate-700 rounded-lg focus:border-emerald-600"
                />
              </div>
            </div>
          )}

          {method === 'RECEIVABLE' && (
            <div className="p-4 bg-gray-50 dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-xl space-y-3">
              <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
                <BookOpen className="w-5 h-5" />
                <h4 className="text-sm font-semibold">Catat Sebagai Bon Tempo</h4>
              </div>
              {!selectedCustomer ? (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-lg text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>Pilih pelanggan terlebih dahulu di kolom sebelah kiri.</span>
                </div>
              ) : (
                <>
                  <p className="text-xs text-gray-600 dark:text-slate-300 leading-relaxed">
                    Tagihan <strong className="text-amber-700 dark:text-amber-400 tabular-nums">{formatRupiah(finalTotalToPay)}</strong> akan dicatat ke piutang <strong className="text-gray-900 dark:text-slate-100">{selectedCustomer.name}</strong>.
                  </p>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                      Tanggal Jatuh Tempo
                    </label>
                    <input
                      type="date"
                      value={receivableDueDate}
                      onChange={(e) => setReceivableDueDate(e.target.value)}
                      className="w-full h-10 px-3 text-sm bg-white dark:bg-slate-900 text-gray-900 dark:text-slate-100 border border-gray-300 dark:border-slate-700 rounded-lg focus:border-emerald-600"
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {method === 'SPLIT' && (
            <div className="space-y-3 p-4 bg-gray-50 dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-xl">
              <h4 className="text-xs font-semibold text-gray-700 dark:text-slate-300">
                Pembagian Nominal Pembayaran
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs text-gray-600 dark:text-slate-400 mb-1">Tunai</label>
                  <input
                    type="number"
                    value={cashGiven || ''}
                    onChange={(e) => setCashGiven(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    placeholder="0"
                    className="w-full h-10 px-2.5 text-sm font-semibold text-gray-900 dark:text-slate-100 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-600 dark:text-slate-400 mb-1">Transfer</label>
                  <input
                    type="number"
                    value={transferAmount || ''}
                    onChange={(e) => setTransferAmount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    placeholder="0"
                    className="w-full h-10 px-2.5 text-sm font-semibold text-gray-900 dark:text-slate-100 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-600 dark:text-slate-400 mb-1">Bon Tempo</label>
                  <input
                    type="number"
                    value={receivableAmount || ''}
                    onChange={(e) => setReceivableAmount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    placeholder="0"
                    className="w-full h-10 px-2.5 text-sm font-semibold text-gray-900 dark:text-slate-100 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg tabular-nums"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Kembalian */}
          <div className="p-3.5 bg-gray-50 dark:bg-slate-950 rounded-xl border border-gray-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-gray-600 dark:text-slate-400">
                Uang Kembalian
              </span>
              {changeDue > 0 && <Badge variant="success">Kembalikan Uang</Badge>}
            </div>

            <div className="mt-1">
              <span
                className={`text-2xl font-bold tabular-nums ${
                  changeDue > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-gray-400 dark:text-slate-500'
                }`}
              >
                {formatRupiah(changeDue)}
              </span>
            </div>

            {changeBreakdown.length > 0 && (
              <div className="mt-2.5 pt-2.5 border-t border-gray-200 dark:border-slate-800">
                <span className="text-xs font-medium text-gray-600 dark:text-slate-400 mb-1.5 flex items-center gap-1">
                  <Coins className="w-3.5 h-3.5 text-amber-600" />
                  <span>Saran Pecahan Kembalian</span>
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {changeBreakdown.map((item) => (
                    <div
                      key={item.value}
                      className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-lg px-2 py-1 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-semibold tabular-nums">
                          {item.count}x
                        </span>
                        <span className="text-gray-800 dark:text-slate-200 font-medium tabular-nums">
                          {item.label}
                        </span>
                      </div>
                      <span className="text-xs text-gray-400">
                        {item.isCoin ? 'Koin' : 'Lbr'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <Button
            variant="primary"
            size="xl"
            fullWidth
            isLoading={isProcessing}
            disabled={!isValid}
            soundFeedback="chime"
            onClick={handleExecutePayment}
          >
            <Printer className="w-4 h-4" />
            <span>Selesaikan &amp; Cetak Struk</span>
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default PaymentDialog;
