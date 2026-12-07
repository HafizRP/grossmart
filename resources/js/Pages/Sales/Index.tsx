import React, { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import { PosLayout } from '@/Layouts/PosLayout';
import { Modal } from '@/Components/UI/Modal';
import { Button } from '@/Components/UI/Button';
import { Card, PageHeader } from '@/Components/UI/Card';
import { Badge } from '@/Components/UI/Badge';
import { ThermalReceipt } from '@/Components/POS/ThermalReceipt';
import { formatRupiah, formatTanggalWaktu } from '@/Utils/format';
import { sound } from '@/Utils/sound';
import { useToast } from '@/Components/UI/Toast';
import { ReceiptData, PaymentMethod } from '@/types/pos';
import { Search, FileText, Printer, Ban } from 'lucide-react';

export interface SaleItem {
  id: number;
  product_name: string;
  quantity: number;
  unit: string;
  unit_price: number;
  discount_amount: number;
  subtotal: number;
}

export interface SaleTransaction {
  id: number;
  invoice_number: string;
  cashier_name: string;
  customer_name?: string;
  customer_phone?: string;
  total_amount: number;
  payment_method: PaymentMethod;
  cash_paid: number;
  change_due: number;
  created_at: string;
  status: 'COMPLETED' | 'VOIDED';
  void_reason?: string;
  items: SaleItem[];
}

export interface SalesIndexProps {
  sales: SaleTransaction[];
  is_owner?: boolean;
  store: {
    name: string;
    address: string;
    phone: string;
    receipt_footer: string;
  };
}

export const SalesIndex: React.FC<SalesIndexProps> = ({
  sales = [],
  is_owner = false,
  store,
}) => {
  const toast = useToast();
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedSale, setSelectedSale] = useState<SaleTransaction | null>(null);
  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null);

  const [voidSale, setVoidSale] = useState<SaleTransaction | null>(null);
  const [voidReason, setVoidReason] = useState<string>('');
  const [isVoiding, setIsVoiding] = useState<boolean>(false);

  const handleOpenReceipt = (s: SaleTransaction) => {
    sound.playClick();
    const data: ReceiptData = {
      invoice_number: s.invoice_number,
      transaction_date: s.created_at,
      cashier_name: s.cashier_name,
      customer_name: s.customer_name,
      customer_phone: s.customer_phone,
      store_name: store?.name || 'GROSSMART TOKO KELONTONG',
      store_address: store?.address || 'Jl. Raya Desa No. 12',
      store_phone: store?.phone || '081234567890',
      receipt_footer_text: store?.receipt_footer || 'Terima kasih sudah berbelanja.',
      items: s.items.map((it) => ({
        name: it.product_name,
        quantity: it.quantity,
        unit: it.unit,
        unit_price: it.unit_price,
        discount_amount: it.discount_amount,
        subtotal: it.subtotal,
      })),
      subtotal: s.total_amount,
      discount_total: 0,
      points_discount: 0,
      rounding_amount: 0,
      grand_total: s.total_amount,
      payment_method: s.payment_method,
      cash_paid: s.cash_paid,
      transfer_paid: 0,
      receivable_paid: 0,
      change_returned: s.change_due,
    };
    setReceiptData(data);
  };

  const handleExecuteVoid = () => {
    if (!voidSale || !voidReason.trim()) {
      toast.warning('Alasan pembatalan nota wajib diisi');
      sound.playError();
      return;
    }

    setIsVoiding(true);
    sound.playClick();

    router.post(
      `/sales/${voidSale.id}/void`,
      { reason: voidReason.trim() },
      {
        onSuccess: () => {
          setIsVoiding(false);
          setVoidSale(null);
          setVoidReason('');
          toast.success(`Nota ${voidSale.invoice_number} berhasil dibatalkan`);
        },
        onError: () => {
          setIsVoiding(false);
          sound.playError();
          toast.error('Gagal membatalkan nota');
        },
      }
    );
  };

  const filteredSales = sales.filter((s) => {
    if (searchQuery.trim() === '') return true;
    const q = searchQuery.toLowerCase();
    return (
      s.invoice_number.toLowerCase().includes(q) ||
      s.cashier_name.toLowerCase().includes(q) ||
      (s.customer_name && s.customer_name.toLowerCase().includes(q))
    );
  });

  return (
    <PosLayout title="Riwayat Nota" scrollable>
      <Head title="Riwayat Nota Penjualan - Grossmart" />

      <div className="space-y-4 text-gray-900 dark:text-slate-100 max-w-7xl mx-auto w-full pb-4">
        <PageHeader
          title="Riwayat Nota Belanja"
          description="Cetak ulang struk kasir, kirim nota via WhatsApp, atau batalkan nota yang salah input."
          actions={
            <div className="w-full sm:w-72 relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nomor nota / pembeli..."
                className="w-full h-9 pl-9 pr-3 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg text-sm text-gray-900 dark:text-slate-100 placeholder-gray-400 focus:outline-none focus:border-emerald-600"
              />
            </div>
          }
        />

        <Card padding="none" className="hidden md:block overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-slate-950/80 text-gray-600 dark:text-slate-400 text-xs font-semibold border-b border-gray-200 dark:border-slate-800">
                  <th className="py-3 px-4">No. Nota</th>
                  <th className="py-3 px-4">Waktu &amp; Kasir</th>
                  <th className="py-3 px-4">Pembeli</th>
                  <th className="py-3 px-4">Metode</th>
                  <th className="py-3 px-4 text-right">Total Belanja</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                {filteredSales.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-sm text-gray-500 dark:text-slate-400">
                      Belum ada riwayat nota penjualan yang tercatat.
                    </td>
                  </tr>
                ) : (
                  filteredSales.map((s) => (
                    <tr key={s.id} className="hover:bg-gray-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4 font-semibold text-gray-900 dark:text-slate-100">
                        {s.invoice_number}
                      </td>

                      <td className="py-3 px-4">
                        <span className="block text-gray-800 dark:text-slate-200">{formatTanggalWaktu(s.created_at)}</span>
                        <span className="text-xs text-gray-500 dark:text-slate-400">Kasir: {s.cashier_name}</span>
                      </td>

                      <td className="py-3 px-4">
                        {s.customer_name ? (
                          <span className="font-medium text-gray-900 dark:text-slate-100">{s.customer_name}</span>
                        ) : (
                          <span className="text-gray-400 dark:text-slate-500">Pembeli Umum</span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <Badge variant="neutral">{s.payment_method}</Badge>
                      </td>

                      <td className="py-3 px-4 text-right font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {formatRupiah(s.total_amount)}
                      </td>

                      <td className="py-3 px-4 text-center">
                        <Badge variant={s.status === 'COMPLETED' ? 'success' : 'danger'}>
                          {s.status === 'COMPLETED' ? 'Lunas' : 'Dibatalkan'}
                        </Badge>
                      </td>

                      <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setSelectedSale(s)}
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Rincian</span>
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleOpenReceipt(s)}
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Cetak</span>
                        </Button>
                        {is_owner && s.status === 'COMPLETED' && (
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => {
                              sound.playClick();
                              setVoidSale(s);
                              setVoidReason('');
                            }}
                          >
                            <Ban className="w-3.5 h-3.5" />
                            <span>Batal</span>
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Tampilan Mobile */}
        <div className="md:hidden space-y-2.5">
          {filteredSales.length === 0 ? (
            <Card className="py-8 text-center text-sm text-gray-500 dark:text-slate-400">
              Belum ada riwayat nota penjualan yang tercatat.
            </Card>
          ) : (
            filteredSales.map((s) => (
              <Card key={s.id} padding="sm" className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-semibold text-sm text-gray-900 dark:text-slate-100">
                        {s.invoice_number}
                      </span>
                      <Badge variant={s.status === 'COMPLETED' ? 'success' : 'danger'}>
                        {s.status === 'COMPLETED' ? 'Lunas' : 'Dibatalkan'}
                      </Badge>
                    </div>
                    <span className="text-xs text-gray-500 dark:text-slate-400 block mt-0.5">
                      {formatTanggalWaktu(s.created_at)} &bull; Kasir: {s.cashier_name}
                    </span>
                  </div>
                  <Badge variant="neutral">{s.payment_method}</Badge>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-slate-800 text-xs">
                  <span className="text-gray-600 dark:text-slate-400 truncate">
                    {s.customer_name || 'Pembeli Umum'}
                  </span>
                  <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                    {formatRupiah(s.total_amount)}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 pt-2 border-t border-gray-100 dark:border-slate-800">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="flex-1"
                    onClick={() => setSelectedSale(s)}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Rincian</span>
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    className="flex-1"
                    onClick={() => handleOpenReceipt(s)}
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Cetak</span>
                  </Button>
                  {is_owner && s.status === 'COMPLETED' && (
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => {
                        sound.playClick();
                        setVoidSale(s);
                        setVoidReason('');
                      }}
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>Batal</span>
                    </Button>
                  )}
                </div>
              </Card>
            ))
          )}
        </div>
      </div>

      {selectedSale && (
        <Modal
          isOpen={true}
          onClose={() => setSelectedSale(null)}
          title={`Rincian Belanja: ${selectedSale.invoice_number}`}
          maxWidth="md"
        >
          <div className="space-y-3 text-gray-900 dark:text-slate-100">
            <div className="divide-y divide-gray-100 dark:divide-slate-800 text-sm">
              {selectedSale.items.map((it) => (
                <div key={it.id} className="py-2 flex justify-between items-center">
                  <div>
                    <span className="font-semibold block">{it.product_name}</span>
                    <span className="text-xs text-gray-500 dark:text-slate-400 tabular-nums">
                      {it.quantity} {it.unit} x {formatRupiah(it.unit_price)}
                    </span>
                  </div>
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {formatRupiah(it.subtotal)}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-gray-200 dark:border-slate-800 flex justify-between items-center text-sm font-bold">
              <span>Total Transaksi</span>
              <span className="text-lg text-emerald-700 dark:text-emerald-400 tabular-nums">
                {formatRupiah(selectedSale.total_amount)}
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-gray-200 dark:border-slate-800">
              <Button variant="secondary" size="sm" onClick={() => setSelectedSale(null)}>
                Tutup
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  handleOpenReceipt(selectedSale);
                  setSelectedSale(null);
                }}
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak Struk</span>
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {voidSale && (
        <Modal
          isOpen={true}
          onClose={() => setVoidSale(null)}
          title="Batalkan Nota Belanja"
          maxWidth="sm"
        >
          <div className="space-y-3 text-gray-900 dark:text-slate-100">
            <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-rose-800 dark:text-rose-300 text-xs">
              <span className="font-semibold block mb-0.5">Konfirmasi Pembatalan</span>
              Stok barang akan dikembalikan ke toko dan penjualan sebesar{' '}
              <strong className="tabular-nums">{formatRupiah(voidSale.total_amount)}</strong> akan dibatalkan.
            </div>

            <div>
              <label htmlFor="void-reason-input" className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Alasan Pembatalan (Wajib)
              </label>
              <textarea
                id="void-reason-input"
                rows={3}
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                placeholder="Contoh: Pembeli keliru memilih varian barang..."
                className="w-full bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg p-2.5 text-sm text-gray-900 dark:text-slate-100 placeholder-gray-400 focus:outline-none focus:border-rose-500"
                autoFocus
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-gray-200 dark:border-slate-800">
              <Button variant="secondary" size="sm" onClick={() => setVoidSale(null)}>
                Kembali
              </Button>
              <Button variant="danger" size="sm" isLoading={isVoiding} onClick={handleExecuteVoid}>
                Batalkan Nota
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {receiptData && (
        <ThermalReceipt
          isOpen={true}
          onClose={() => setReceiptData(null)}
          receiptData={receiptData}
          onNewTransaction={() => setReceiptData(null)}
        />
      )}
    </PosLayout>
  );
};

export default SalesIndex;
