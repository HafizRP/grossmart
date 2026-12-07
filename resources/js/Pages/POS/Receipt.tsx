import React from 'react';
import { Head, Link } from '@inertiajs/react';
import { formatRupiah, formatTanggalWaktu } from '@/Utils/format';
import { Button } from '@/Components/UI/Button';
import { sound } from '@/Utils/sound';
import { ArrowLeft, Share2, Printer } from 'lucide-react';

export interface SaleItemData {
  id: number;
  product_name: string;
  unit_name: string;
  quantity: number;
  selling_price: number;
  discount_amount: number;
  subtotal: number;
}

export interface SalePaymentData {
  id: number;
  payment_method: string;
  amount: number;
  payment_reference?: string | null;
}

export interface SaleData {
  id: number;
  invoice_number: string;
  transaction_date: string;
  created_at: string;
  subtotal: number;
  discount_amount: number;
  points_redeemed_discount: number;
  rounding_amount: number;
  final_amount: number;
  payment_status: string;
  payment_method: string;
  cash_received?: number | null;
  change_amount?: number | null;
  notes?: string | null;
  cashier?: { name: string } | null;
  customer?: { name: string; phone?: string | null; current_points?: number } | null;
  items: SaleItemData[];
  payments: SalePaymentData[];
}

export interface ReceiptPageProps {
  sale: SaleData;
  settings?: Record<string, string>;
}

export const Receipt: React.FC<ReceiptPageProps> = ({ sale, settings = {} }) => {
  const storeName = settings.store_name || 'Grossmart';
  const storeAddress = settings.store_address || '';
  const storePhone = settings.store_phone || '';
  const receiptFooter = settings.receipt_footer || 'Terima kasih sudah berbelanja.';

  const handlePrint = () => {
    sound.playClick();
    window.print();
  };

  const handleShareWhatsApp = () => {
    sound.playClick();
    const phone = sale.customer?.phone ? sale.customer.phone.replace(/[^0-9]/g, '') : '';
    const cleanPhone = phone.startsWith('0') ? '62' + phone.slice(1) : phone;

    const messageLines = [
      `*NOTA BELANJA - ${storeName}*`,
      `No. Nota: ${sale.invoice_number}`,
      `Tanggal: ${formatTanggalWaktu(sale.transaction_date || sale.created_at)}`,
      `Kasir: ${sale.cashier?.name || 'Kasir'}`,
      sale.customer ? `Pelanggan: ${sale.customer.name}` : '',
      '--------------------------------',
      ...sale.items.map(
        (it) => `${it.product_name} x ${it.quantity} ${it.unit_name} = ${formatRupiah(it.subtotal)}`
      ),
      '--------------------------------',
      `Total: ${formatRupiah(sale.final_amount)}`,
      `Metode: ${sale.payment_method}`,
      sale.change_amount ? `Kembalian: ${formatRupiah(sale.change_amount)}` : '',
      '',
      receiptFooter,
    ].filter(Boolean);

    const encoded = encodeURIComponent(messageLines.join('\n'));
    const url = cleanPhone
      ? `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encoded}`
      : `https://api.whatsapp.com/send?text=${encoded}`;

    window.open(url, '_blank');
  };

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-slate-950 text-gray-900 flex flex-col items-center justify-center p-4 sm:p-6 print:bg-white print:p-0">
      <Head title={`Struk ${sale.invoice_number} - ${storeName}`} />

      <div className="w-full max-w-sm flex items-center justify-between mb-3 print:hidden">
        <Link
          href="/pos"
          className="text-sm font-medium text-gray-600 dark:text-slate-300 hover:text-gray-900 dark:hover:text-white flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali</span>
        </Link>

        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={handleShareWhatsApp}>
            <Share2 className="w-3.5 h-3.5" />
            <span>Kirim WA</span>
          </Button>
          <Button variant="primary" size="sm" onClick={handlePrint}>
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak</span>
          </Button>
        </div>
      </div>

      <div className="w-full max-w-sm bg-white text-gray-900 rounded-xl shadow-sm p-5 font-mono text-xs border border-gray-200 print:border-none print:shadow-none print:p-2 print:max-w-none print:w-full print:rounded-none">
        <div className="text-center space-y-0.5 pb-2.5 border-b border-dashed border-gray-400">
          <h1 className="text-sm font-bold uppercase text-gray-950">{storeName}</h1>
          {storeAddress && <p className="text-xs text-gray-600">{storeAddress}</p>}
          {storePhone && <p className="text-xs text-gray-600">Telp: {storePhone}</p>}
        </div>

        <div className="py-2.5 border-b border-dashed border-gray-400 space-y-0.5">
          <div className="flex justify-between">
            <span className="text-gray-600">No. Nota</span>
            <span className="font-bold">{sale.invoice_number}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">Waktu</span>
            <span>{formatTanggalWaktu(sale.transaction_date || sale.created_at)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">Kasir</span>
            <span>{sale.cashier?.name || 'Kasir'}</span>
          </div>
          {sale.customer && (
            <div className="flex justify-between">
              <span className="text-gray-600">Pelanggan</span>
              <span>{sale.customer.name}</span>
            </div>
          )}
        </div>

        <div className="py-2.5 border-b border-dashed border-gray-400 space-y-1.5">
          {sale.items.map((item) => (
            <div key={item.id} className="space-y-0.5">
              <div className="font-bold text-gray-900 truncate">{item.product_name}</div>
              <div className="flex justify-between text-gray-700">
                <span>
                  {item.quantity} {item.unit_name} x {formatRupiah(item.selling_price)}
                </span>
                <span className="font-bold tabular-nums">{formatRupiah(item.subtotal)}</span>
              </div>
              {item.discount_amount > 0 && (
                <div className="text-xs text-rose-600">Diskon -{formatRupiah(item.discount_amount)}</div>
              )}
            </div>
          ))}
        </div>

        <div className="py-2.5 border-b border-dashed border-gray-400 space-y-1">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span className="tabular-nums font-bold">{formatRupiah(sale.subtotal)}</span>
          </div>
          {sale.discount_amount > 0 && (
            <div className="flex justify-between text-rose-600">
              <span>Diskon</span>
              <span className="tabular-nums">-{formatRupiah(sale.discount_amount)}</span>
            </div>
          )}
          {sale.points_redeemed_discount > 0 && (
            <div className="flex justify-between text-rose-600">
              <span>Potongan Poin</span>
              <span className="tabular-nums">-{formatRupiah(sale.points_redeemed_discount)}</span>
            </div>
          )}
          {sale.rounding_amount !== 0 && (
            <div className="flex justify-between">
              <span>Pembulatan</span>
              <span className="tabular-nums">
                {sale.rounding_amount > 0 ? `+${formatRupiah(sale.rounding_amount)}` : formatRupiah(sale.rounding_amount)}
              </span>
            </div>
          )}
          <div className="flex justify-between text-sm font-bold text-gray-950 pt-1 border-t border-gray-300">
            <span>TOTAL</span>
            <span className="tabular-nums">{formatRupiah(sale.final_amount)}</span>
          </div>
          <div className="pt-1.5 space-y-0.5 text-gray-700">
            <div className="flex justify-between">
              <span>Metode</span>
              <span>{sale.payment_method}</span>
            </div>
            {sale.cash_received && sale.cash_received > 0 && (
              <div className="flex justify-between">
                <span>Tunai</span>
                <span className="tabular-nums">{formatRupiah(sale.cash_received)}</span>
              </div>
            )}
            {sale.change_amount !== null && sale.change_amount !== undefined && sale.change_amount > 0 && (
              <div className="flex justify-between font-bold text-gray-900">
                <span>Kembalian</span>
                <span className="tabular-nums">{formatRupiah(sale.change_amount)}</span>
              </div>
            )}
          </div>
        </div>

        <div className="pt-3 text-center space-y-1 text-xs text-gray-500 font-sans">
          <p>{receiptFooter}</p>
        </div>
      </div>
    </div>
  );
};

export default Receipt;
