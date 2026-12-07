import React, { useState } from 'react';
import { Modal } from '@/Components/UI/Modal';
import { Button } from '@/Components/UI/Button';
import { ReceiptData } from '@/types/pos';
import { formatRupiah, formatTanggalWaktu } from '@/Utils/format';
import { sound } from '@/Utils/sound';
import { Printer, Send, Plus } from 'lucide-react';

export interface ThermalReceiptProps {
  isOpen: boolean;
  onClose: () => void;
  receiptData: ReceiptData;
  onNewTransaction: () => void;
}

export const ThermalReceipt: React.FC<ThermalReceiptProps> = ({
  isOpen,
  onClose,
  receiptData,
  onNewTransaction,
}) => {
  const [paperWidth, setPaperWidth] = useState<'58mm' | '80mm'>('58mm');
  const [customerPhone, setCustomerPhone] = useState<string>(receiptData.customer_phone || '');

  const handlePrint = () => {
    sound.playClick();
    window.print();
  };

  const handleSendWhatsApp = () => {
    sound.playClick();
    const cleanPhone = customerPhone.replace(/\D/g, '');
    let targetPhone = cleanPhone;
    if (targetPhone.startsWith('0')) {
      targetPhone = '62' + targetPhone.substring(1);
    }

    const itemsSummary = receiptData.items
      .map((it) => `${it.name} (${it.quantity} ${it.unit}) = ${formatRupiah(it.subtotal)}`)
      .join('\n');

    const message = `*${receiptData.store_name}*\n` +
      `${receiptData.store_address}\n` +
      `Telp: ${receiptData.store_phone}\n\n` +
      `No. Nota: ${receiptData.invoice_number}\n` +
      `Waktu: ${formatTanggalWaktu(receiptData.transaction_date)}\n` +
      `Kasir: ${receiptData.cashier_name}\n` +
      (receiptData.customer_name ? `Pelanggan: ${receiptData.customer_name}\n` : '') +
      `--------------------------------\n` +
      `${itemsSummary}\n` +
      `--------------------------------\n` +
      `Total Belanja: *${formatRupiah(receiptData.grand_total)}*\n` +
      (receiptData.cash_paid > 0 ? `Uang Diterima: ${formatRupiah(receiptData.cash_paid)}\n` : '') +
      (receiptData.change_returned > 0 ? `Kembalian: ${formatRupiah(receiptData.change_returned)}\n` : '') +
      `\n${receiptData.receipt_footer_text || 'Terima kasih sudah berbelanja.'}`;

    const url = targetPhone
      ? `https://wa.me/${targetPhone}?text=${encodeURIComponent(message)}`
      : `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Struk Belanja"
      maxWidth="md"
      footer={
        <div className="flex items-center justify-between w-full gap-2.5">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Tutup
          </Button>

          <Button
            variant="primary"
            size="md"
            soundFeedback="chime"
            onClick={() => {
              onNewTransaction();
              onClose();
            }}
          >
            <Plus className="w-4 h-4" />
            <span>Transaksi Baru</span>
          </Button>
        </div>
      }
    >
      <div className="space-y-3.5">
        <div className="flex items-center justify-between p-2.5 bg-gray-50 dark:bg-slate-950 rounded-xl border border-gray-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-600 dark:text-slate-400 font-medium">Ukuran Kertas:</span>
            <div className="flex rounded-lg bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 p-0.5">
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setPaperWidth('58mm');
                }}
                className={`px-2 py-0.5 rounded text-xs font-medium transition-colors cursor-pointer ${
                  paperWidth === '58mm' ? 'bg-emerald-600 text-white' : 'text-gray-600 dark:text-slate-300'
                }`}
              >
                58mm
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setPaperWidth('80mm');
                }}
                className={`px-2 py-0.5 rounded text-xs font-medium transition-colors cursor-pointer ${
                  paperWidth === '80mm' ? 'bg-emerald-600 text-white' : 'text-gray-600 dark:text-slate-300'
                }`}
              >
                80mm
              </button>
            </div>
          </div>

          <Button variant="secondary" size="sm" onClick={handlePrint}>
            <Printer className="w-3.5 h-3.5 text-emerald-600" />
            <span>Cetak Struk</span>
          </Button>
        </div>

        <div className="flex justify-center bg-gray-100 dark:bg-slate-950 p-3 rounded-xl border border-gray-200 dark:border-slate-800 overflow-x-auto">
          <div
            id="thermal-receipt-printable"
            className={`bg-white text-gray-900 p-4 shadow-sm border border-gray-300 font-mono text-xs ${
              paperWidth === '58mm' ? 'w-[280px]' : 'w-[360px]'
            }`}
          >
            <div className="text-center pb-2 border-b border-dashed border-gray-400">
              <h2 className="text-sm font-bold uppercase">{receiptData.store_name}</h2>
              {receiptData.store_address && <p className="text-xs text-gray-600">{receiptData.store_address}</p>}
              {receiptData.store_phone && <p className="text-xs text-gray-600">Telp: {receiptData.store_phone}</p>}
            </div>

            <div className="py-2 border-b border-dashed border-gray-400 text-xs space-y-0.5">
              <div className="flex justify-between">
                <span>No. Nota:</span>
                <span className="font-bold">{receiptData.invoice_number}</span>
              </div>
              <div className="flex justify-between">
                <span>Waktu:</span>
                <span>{formatTanggalWaktu(receiptData.transaction_date)}</span>
              </div>
              <div className="flex justify-between">
                <span>Kasir:</span>
                <span>{receiptData.cashier_name}</span>
              </div>
              {receiptData.customer_name && (
                <div className="flex justify-between">
                  <span>Pelanggan:</span>
                  <span>{receiptData.customer_name}</span>
                </div>
              )}
            </div>

            <div className="py-2 border-b border-dashed border-gray-400 space-y-1.5">
              {receiptData.items.map((it, idx) => (
                <div key={idx} className="text-xs">
                  <div className="font-bold leading-tight">{it.name}</div>
                  <div className="flex justify-between text-gray-700">
                    <span>
                      {it.quantity} {it.unit} x {formatRupiah(it.unit_price)}
                    </span>
                    <span className="font-bold text-gray-900">{formatRupiah(it.subtotal)}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="py-2 border-b border-dashed border-gray-400 text-xs space-y-1">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span>{formatRupiah(receiptData.subtotal)}</span>
              </div>

              {receiptData.discount_total > 0 && (
                <div className="flex justify-between text-rose-600">
                  <span>Diskon:</span>
                  <span>-{formatRupiah(receiptData.discount_total)}</span>
                </div>
              )}

              {receiptData.rounding_amount > 0 && (
                <div className="flex justify-between text-gray-600">
                  <span>Pembulatan:</span>
                  <span>+{formatRupiah(receiptData.rounding_amount)}</span>
                </div>
              )}

              <div className="flex justify-between text-xs font-bold pt-1 border-t border-gray-300">
                <span>TOTAL:</span>
                <span>{formatRupiah(receiptData.grand_total)}</span>
              </div>

              {receiptData.cash_paid > 0 && (
                <div className="flex justify-between text-gray-700">
                  <span>Tunai:</span>
                  <span>{formatRupiah(receiptData.cash_paid)}</span>
                </div>
              )}

              {receiptData.change_returned > 0 && (
                <div className="flex justify-between text-gray-700">
                  <span>Kembalian:</span>
                  <span>{formatRupiah(receiptData.change_returned)}</span>
                </div>
              )}
            </div>

            <div className="text-center pt-2.5 text-xs text-gray-600 font-sans">
              <p>{receiptData.receipt_footer_text || 'Terima kasih sudah berbelanja.'}</p>
            </div>
          </div>
        </div>

        <div className="p-3 bg-gray-50 dark:bg-slate-950 rounded-xl border border-gray-200 dark:border-slate-800 space-y-1.5">
          <label htmlFor="wa-phone-input" className="block text-xs font-medium text-gray-600 dark:text-slate-400">
            Kirim Struk via WhatsApp
          </label>
          <div className="flex gap-2">
            <input
              id="wa-phone-input"
              type="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="08123456789 (kosongkan untuk pilih di WA)"
              className="flex-1 h-9 px-3 text-sm bg-white dark:bg-slate-900 text-gray-900 dark:text-slate-100 border border-gray-300 dark:border-slate-700 rounded-lg focus:border-emerald-600 focus:outline-none"
            />
            <Button variant="primary" size="sm" onClick={handleSendWhatsApp}>
              <Send className="w-3.5 h-3.5" />
              <span>Kirim</span>
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default ThermalReceipt;
