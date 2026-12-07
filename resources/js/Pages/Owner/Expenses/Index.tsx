import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import { OwnerLayout } from '@/Layouts/OwnerLayout';
import { Modal } from '@/Components/UI/Modal';
import { Button } from '@/Components/UI/Button';
import { Card, PageHeader, StatCard } from '@/Components/UI/Card';
import { Badge } from '@/Components/UI/Badge';
import { formatRupiah } from '@/Utils/format';
import { sound } from '@/Utils/sound';
import { useToast } from '@/Components/UI/Toast';
import { Plus, Trash2 } from 'lucide-react';

interface ExpenseItem {
  id: number;
  category: string;
  amount: number;
  source: 'CASHIER_DRAWER' | 'OWNER_FUNDS' | 'DRAWER' | 'OWNER';
  note?: string | null;
  created_at: string;
  shift?: {
    id: number;
    cashier?: { name: string } | null;
  } | null;
  creator?: { name: string } | null;
}

interface ExpensesIndexProps {
  expenses: {
    data: ExpenseItem[];
    current_page: number;
    last_page: number;
    total: number;
  };
  summary: {
    monthly_total: number;
    drawer_total: number;
    owner_total: number;
  };
  categories: string[];
  filters: {
    category?: string | null;
    source?: string | null;
  };
}

export default function ExpensesIndex({
  expenses,
  summary,
  categories,
  filters,
}: ExpensesIndexProps) {
  const toast = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [category, setCategory] = useState(categories[0] || 'Lain-lain');
  const [amount, setAmount] = useState<number>(0);
  const [source, setSource] = useState<'CASHIER_DRAWER' | 'OWNER_FUNDS'>('CASHIER_DRAWER');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleFilter = (key: 'category' | 'source', val: string) => {
    const nextFilters = {
      category: key === 'category' ? val : filters.category || '',
      source: key === 'source' ? val : filters.source || '',
    };
    router.get('/owner/expenses', nextFilters, { preserveState: true });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (amount <= 0) {
      toast.error('Nominal pengeluaran harus lebih dari 0.');
      return;
    }

    setSubmitting(true);
    router.post(
      '/owner/expenses',
      {
        category,
        amount,
        source,
        note,
      },
      {
        onSuccess: () => {
          sound.playChime();
          toast.success('Biaya operasional berhasil dicatat');
          setModalOpen(false);
          setAmount(0);
          setNote('');
          setSubmitting(false);
        },
        onError: () => {
          sound.playError();
          toast.error('Gagal mencatat pengeluaran.');
          setSubmitting(false);
        },
      }
    );
  };

  const handleDelete = (item: ExpenseItem) => {
    sound.playClick();
    if (window.confirm(`Hapus catatan biaya "${item.category}" sebesar ${formatRupiah(item.amount)}?`)) {
      router.delete(`/owner/expenses/${item.id}`, {
        onSuccess: () => toast.success('Catatan biaya berhasil dihapus'),
      });
    }
  };

  const inputClass =
    'w-full h-10 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg px-3 text-sm text-gray-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none';

  return (
    <OwnerLayout title="Biaya Operasional">
      <div className="space-y-4">
        <PageHeader
          title="Biaya & Pengeluaran Toko"
          description="Catat pengeluaran harian seperti listrik, kantong plastik, bensin, dan kebutuhan operasional lainnya."
          actions={
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                sound.playClick();
                setAmount(0);
                setNote('');
                setModalOpen(true);
              }}
            >
              <Plus className="w-4 h-4" />
              <span>Catat Pengeluaran</span>
            </Button>
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <StatCard
            label="Total Biaya Bulan Ini"
            value={formatRupiah(summary.monthly_total)}
            tone="danger"
            footer={<span>Mengurangi laba kotor toko</span>}
          />
          <StatCard
            label="Diambil dari Laci Kasir"
            value={formatRupiah(summary.drawer_total)}
            tone="warning"
            footer={<span>Mengurangi uang fisik di kasir</span>}
          />
          <StatCard
            label="Uang Pribadi Pemilik"
            value={formatRupiah(summary.owner_total)}
            tone="default"
            footer={<span>Dibayar langsung oleh pemilik</span>}
          />
        </div>

        {/* Filter */}
        <Card padding="sm" className="flex flex-wrap gap-2 items-center justify-between">
          <div className="flex flex-wrap gap-1.5">
            {[
              { value: '', label: 'Semua Sumber' },
              { value: 'CASHIER_DRAWER', label: 'Laci Kasir' },
              { value: 'OWNER_FUNDS', label: 'Uang Pemilik' },
            ].map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => handleFilter('source', item.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  (filters.source === 'DRAWER' ? 'CASHIER_DRAWER' : filters.source === 'OWNER' ? 'OWNER_FUNDS' : filters.source || '') === item.value
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white dark:bg-slate-900 text-gray-600 dark:text-slate-300 border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-800'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <select
            value={filters.category || ''}
            onChange={(e) => handleFilter('category', e.target.value)}
            className="h-9 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg px-3 text-xs text-gray-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
          >
            <option value="">Semua Kategori</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </Card>

        {/* Tabel */}
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-950/80 text-xs font-semibold text-gray-600 dark:text-slate-400">
                  <th className="py-3 px-4">Tanggal &amp; Waktu</th>
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4">Keterangan</th>
                  <th className="py-3 px-4">Sumber Dana</th>
                  <th className="py-3 px-4 text-right">Nominal</th>
                  <th className="py-3 px-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                {expenses.data.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-sm text-gray-500 dark:text-slate-400">
                      Belum ada catatan pengeluaran biaya operasional.
                    </td>
                  </tr>
                ) : (
                  expenses.data.map((item) => (
                    <tr key={item.id} className="hover:bg-gray-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4 text-xs text-gray-500 dark:text-slate-400">
                        {new Date(item.created_at).toLocaleString('id-ID')}
                      </td>
                      <td className="py-3 px-4 font-semibold text-gray-900 dark:text-slate-100">{item.category}</td>
                      <td className="py-3 px-4 text-gray-700 dark:text-slate-300">
                        {item.note || '-'}
                        {item.shift?.cashier && (
                          <span className="block text-xs text-gray-500 dark:text-slate-400 mt-0.5">
                            Kasir: {item.shift.cashier.name}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={item.source === 'CASHIER_DRAWER' || item.source === 'DRAWER' ? 'warning' : 'info'}>
                          {item.source === 'CASHIER_DRAWER' || item.source === 'DRAWER' ? 'Laci Kasir' : 'Uang Pemilik'}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                        {formatRupiah(item.amount)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                          title="Hapus catatan"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Modal Tambah Biaya */}
        <Modal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Catat Pengeluaran Operasional"
          maxWidth="sm"
        >
          <form onSubmit={handleSave} className="space-y-3.5 text-gray-900 dark:text-slate-100">
            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Kategori Pengeluaran
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputClass}
                required
              >
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Nominal Biaya (Rp)
              </label>
              <input
                type="number"
                min="100"
                step="100"
                placeholder="0"
                value={amount || ''}
                onChange={(e) => setAmount(parseInt(e.target.value) || 0)}
                className="w-full h-11 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg px-3 text-base font-bold text-rose-600 dark:text-rose-400 tabular-nums focus:border-emerald-600 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Sumber Dana
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSource('CASHIER_DRAWER')}
                  className={`py-2.5 px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    source === 'CASHIER_DRAWER'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white dark:bg-slate-900 text-gray-700 dark:text-slate-300 border-gray-300 dark:border-slate-700 hover:bg-gray-50'
                  }`}
                >
                  Laci Kasir
                </button>
                <button
                  type="button"
                  onClick={() => setSource('OWNER_FUNDS')}
                  className={`py-2.5 px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    source === 'OWNER_FUNDS'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white dark:bg-slate-900 text-gray-700 dark:text-slate-300 border-gray-300 dark:border-slate-700 hover:bg-gray-50'
                  }`}
                >
                  Uang Pemilik
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Keterangan
              </label>
              <input
                type="text"
                placeholder="Contoh: Token listrik PLN 50rb"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-gray-200 dark:border-slate-800">
              <Button variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
                Batal
              </Button>
              <Button variant="primary" size="sm" type="submit" isLoading={submitting}>
                Simpan Biaya
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    </OwnerLayout>
  );
}
