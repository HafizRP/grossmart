import React, { useState } from 'react';
import { router, Link } from '@inertiajs/react';
import { OwnerLayout } from '@/Layouts/OwnerLayout';
import { Modal } from '@/Components/UI/Modal';
import { Button } from '@/Components/UI/Button';
import { Card, PageHeader, StatCard } from '@/Components/UI/Card';
import { Badge } from '@/Components/UI/Badge';
import { formatRupiah } from '@/Utils/format';
import { sound } from '@/Utils/sound';
import { useToast } from '@/Components/UI/Toast';
import { ShoppingCart, Search, Banknote, QrCode } from 'lucide-react';

interface PaymentHistory {
  id: number;
  receipt_number: string;
  amount: number;
  payment_method: string;
  notes?: string | null;
  created_at: string;
  receiver?: { name: string } | null;
}

interface ReceivableItem {
  id: number;
  sale_id: number;
  customer_id: number;
  total_amount: number;
  down_payment: number;
  remaining_balance: number;
  status: 'UNPAID' | 'PARTIAL' | 'PAID';
  due_date: string | null;
  created_at: string;
  customer?: {
    id: number;
    name: string;
    phone?: string | null;
  } | null;
  sale?: {
    invoice_number: string;
    cashier?: { name: string } | null;
  } | null;
  payments?: PaymentHistory[];
}

interface ReceivablesIndexProps {
  receivables: {
    data: ReceivableItem[];
    current_page: number;
    last_page: number;
    total: number;
  };
  summary: {
    total_outstanding: number;
    customers_count: number;
    overdue_count: number;
  };
  filters: {
    status?: string | null;
    search?: string | null;
  };
}

export default function ReceivablesIndex({
  receivables,
  summary,
  filters,
}: ReceivablesIndexProps) {
  const toast = useToast();
  const [search, setSearch] = useState(filters.search || '');
  const [selectedReceivable, setSelectedReceivable] = useState<ReceivableItem | null>(null);
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payMethod, setPayMethod] = useState<'CASH' | 'TRANSFER'>('CASH');
  const [payNotes, setPayNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    router.get('/owner/receivables', { search, status: filters.status || '' }, { preserveState: true });
  };

  const handleFilterStatus = (status: string) => {
    router.get('/owner/receivables', { search, status }, { preserveState: true });
  };

  const openPayModal = (item: ReceivableItem) => {
    sound.playClick();
    setSelectedReceivable(item);
    setPayAmount(item.remaining_balance);
    setPayMethod('CASH');
    setPayNotes('');
    setPayModalOpen(true);
  };

  const submitPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReceivable) return;
    if (payAmount <= 0) {
      toast.error('Nominal pembayaran harus lebih dari 0.');
      return;
    }
    if (payAmount > selectedReceivable.remaining_balance) {
      toast.error('Nominal melebihi sisa utang!');
      return;
    }

    setSubmitting(true);
    router.post(
      `/owner/receivables/${selectedReceivable.id}/pay`,
      {
        amount: payAmount,
        payment_method: payMethod,
        notes: payNotes,
      },
      {
        onSuccess: () => {
          sound.playChime();
          toast.success('Pembayaran bon berhasil dicatat!');
          setPayModalOpen(false);
          setSubmitting(false);
        },
        onError: (errs) => {
          sound.playError();
          toast.error(errs.amount || 'Gagal mencatat pembayaran.');
          setSubmitting(false);
        },
      }
    );
  };

  return (
    <OwnerLayout title="Buku Bon Pelanggan">
      <div className="space-y-4">
        <PageHeader
          title="Buku Bon Pelanggan"
          description="Catatan belanja tempo pelanggan, tanggal jatuh tempo, dan riwayat pembayaran cicilan."
          actions={
            <Link
              href="/pos"
              className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-sm shadow-sm transition-colors"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>Buka Kasir</span>
            </Link>
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <StatCard
            label="Total Piutang Belum Lunas"
            value={formatRupiah(summary.total_outstanding)}
            tone="warning"
            footer={<span>Dari transaksi belanja tempo</span>}
          />
          <StatCard
            label="Pelanggan Berutang"
            value={`${summary.customers_count} Orang`}
            tone="default"
            footer={<span>Pelanggan dengan bon aktif</span>}
          />
          <StatCard
            label="Lewat Jatuh Tempo"
            value={`${summary.overdue_count} Tagihan`}
            tone={summary.overdue_count > 0 ? 'danger' : 'success'}
            footer={<span>{summary.overdue_count > 0 ? 'Perlu diingatkan' : 'Semua masih tepat waktu'}</span>}
          />
        </div>

        {/* Filter & Pencarian */}
        <Card padding="sm" className="flex flex-col md:flex-row gap-2.5 items-center justify-between">
          <div className="flex flex-wrap gap-1.5 w-full md:w-auto">
            {[
              { value: '', label: 'Semua' },
              { value: 'UNPAID', label: 'Belum Bayar' },
              { value: 'PARTIAL', label: 'Dicicil Sebagian' },
              { value: 'PAID', label: 'Lunas' },
            ].map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => handleFilterStatus(tab.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  (filters.status || '') === tab.value
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white dark:bg-slate-900 text-gray-600 dark:text-slate-300 border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSearchSubmit} className="flex gap-2 w-full md:w-80">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari nama atau nomor HP..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full h-9 pl-9 pr-3 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg text-sm text-gray-900 dark:text-slate-100 placeholder-gray-400 focus:outline-none focus:border-emerald-600"
              />
            </div>
            <Button type="submit" variant="secondary" size="sm">
              Cari
            </Button>
          </form>
        </Card>

        {/* Tabel Piutang */}
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-950/80 text-xs font-semibold text-gray-600 dark:text-slate-400">
                  <th className="py-3 px-4">Faktur / Tanggal</th>
                  <th className="py-3 px-4">Pelanggan</th>
                  <th className="py-3 px-4">Jatuh Tempo</th>
                  <th className="py-3 px-4 text-right">Total Bon</th>
                  <th className="py-3 px-4 text-right">Uang Muka</th>
                  <th className="py-3 px-4 text-right">Sisa Utang</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                {receivables.data.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-sm text-gray-500 dark:text-slate-400">
                      Tidak ada data bon pelanggan yang cocok.
                    </td>
                  </tr>
                ) : (
                  receivables.data.map((item) => {
                    const isOverdue =
                      item.status !== 'PAID' &&
                      item.due_date &&
                      new Date(item.due_date).getTime() < Date.now();

                    return (
                      <tr key={item.id} className="hover:bg-gray-50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-4">
                          <span className="font-semibold text-gray-900 dark:text-slate-100 block">
                            {item.sale?.invoice_number || `BON-#${item.id}`}
                          </span>
                          <span className="text-xs text-gray-500 dark:text-slate-400">
                            {new Date(item.created_at).toLocaleDateString('id-ID')}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-semibold text-gray-900 dark:text-slate-100 block">
                            {item.customer?.name || 'Pelanggan Umum'}
                          </span>
                          {item.customer?.phone && (
                            <span className="text-xs text-gray-500 dark:text-slate-400">
                              {item.customer.phone}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {item.due_date ? (
                            <span className={`text-xs font-medium ${isOverdue ? 'text-rose-600 dark:text-rose-400' : 'text-gray-700 dark:text-slate-300'}`}>
                              {new Date(item.due_date).toLocaleDateString('id-ID')}
                              {isOverdue && <span className="block text-xs font-semibold">Lewat Jatuh Tempo</span>}
                            </span>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-gray-900 dark:text-slate-100 tabular-nums">
                          {formatRupiah(item.total_amount)}
                        </td>
                        <td className="py-3 px-4 text-right text-gray-500 dark:text-slate-400 tabular-nums">
                          {formatRupiah(item.down_payment)}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                          {formatRupiah(item.remaining_balance)}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {item.status === 'PAID' && <Badge variant="success">Lunas</Badge>}
                          {item.status === 'PARTIAL' && <Badge variant="info">Sebagian</Badge>}
                          {item.status === 'UNPAID' && <Badge variant="warning">Belum Bayar</Badge>}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {item.status !== 'PAID' ? (
                            <Button variant="primary" size="sm" onClick={() => openPayModal(item)}>
                              Bayar Bon
                            </Button>
                          ) : (
                            <span className="text-xs text-gray-400 font-medium">Selesai</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Modal Bayar Bon */}
        <Modal
          isOpen={payModalOpen}
          onClose={() => setPayModalOpen(false)}
          title={`Pembayaran Bon: ${selectedReceivable?.customer?.name || 'Pelanggan'}`}
          maxWidth="sm"
        >
          <form onSubmit={submitPayment} className="space-y-3.5 text-gray-900 dark:text-slate-100">
            <div className="bg-gray-50 dark:bg-slate-950 p-3 rounded-xl border border-gray-200 dark:border-slate-800 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-500 dark:text-slate-400">Nomor Nota</span>
                <span className="font-semibold">{selectedReceivable?.sale?.invoice_number}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500 dark:text-slate-400">Sisa Utang</span>
                <span className="font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                  {formatRupiah(selectedReceivable?.remaining_balance || 0)}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Nominal Setoran (Rp)
              </label>
              <input
                type="number"
                min="1"
                max={selectedReceivable?.remaining_balance || 1}
                value={payAmount || ''}
                onChange={(e) => setPayAmount(parseInt(e.target.value) || 0)}
                className="w-full h-11 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg px-3 text-base font-bold text-emerald-700 dark:text-emerald-400 tabular-nums focus:border-emerald-600 focus:outline-none"
                required
              />
              <button
                type="button"
                onClick={() => setPayAmount(selectedReceivable?.remaining_balance || 0)}
                className="text-xs text-emerald-700 dark:text-emerald-400 hover:underline font-medium mt-1.5 cursor-pointer"
              >
                Bayar Lunas Semua
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Metode Pembayaran
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPayMethod('CASH')}
                  className={`py-2.5 px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                    payMethod === 'CASH'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white dark:bg-slate-900 text-gray-700 dark:text-slate-300 border-gray-300 dark:border-slate-700 hover:bg-gray-50'
                  }`}
                >
                  <Banknote className="w-4 h-4" />
                  <span>Uang Tunai</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPayMethod('TRANSFER')}
                  className={`py-2.5 px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                    payMethod === 'TRANSFER'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white dark:bg-slate-900 text-gray-700 dark:text-slate-300 border-gray-300 dark:border-slate-700 hover:bg-gray-50'
                  }`}
                >
                  <QrCode className="w-4 h-4" />
                  <span>Transfer / QRIS</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Catatan (Opsional)
              </label>
              <input
                type="text"
                placeholder="Contoh: Cicilan ke-2"
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                className="w-full h-10 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg px-3 text-sm text-gray-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-gray-200 dark:border-slate-800">
              <Button variant="secondary" size="sm" onClick={() => setPayModalOpen(false)} disabled={submitting}>
                Batal
              </Button>
              <Button variant="primary" size="sm" type="submit" isLoading={submitting} disabled={payAmount <= 0}>
                Simpan Pembayaran
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    </OwnerLayout>
  );
}
