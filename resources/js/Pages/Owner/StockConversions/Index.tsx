import React, { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import { OwnerLayout } from '@/Layouts/OwnerLayout';
import { Modal } from '@/Components/UI/Modal';
import { Button } from '@/Components/UI/Button';
import { Card, PageHeader } from '@/Components/UI/Card';
import { formatTanggalWaktu } from '@/Utils/format';
import { sound } from '@/Utils/sound';
import { useToast } from '@/Components/UI/Toast';
import { Plus, ArrowRight } from 'lucide-react';

export interface ProductOption {
  id: number;
  name: string;
  unit: string;
  current_stock: number;
}

export interface StockConversionItem {
  id: number;
  conversion_number: string;
  source_product_id: number;
  source_quantity: number;
  target_product_id: number;
  conversion_ratio: number;
  target_quantity: number;
  notes?: string | null;
  created_at: string;
  source_product?: {
    id: number;
    name: string;
    unit: string;
  };
  target_product?: {
    id: number;
    name: string;
    unit: string;
  };
  creator?: {
    id: number;
    name: string;
  };
}

export interface PaginatedConversions {
  data: StockConversionItem[];
  current_page: number;
  last_page: number;
  prev_page_url?: string | null;
  next_page_url?: string | null;
  total: number;
}

export interface StockConversionsIndexProps {
  conversions: PaginatedConversions;
  products: ProductOption[];
  user_name?: string;
}

export const StockConversionsIndex: React.FC<StockConversionsIndexProps> = ({
  conversions,
  products = [],
  user_name,
}) => {
  const toast = useToast();
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const [sourceProductId, setSourceProductId] = useState<number>(products[0]?.id || 0);
  const [targetProductId, setTargetProductId] = useState<number>(products[1]?.id || 0);
  const [sourceQuantity, setSourceQuantity] = useState<number>(1);
  const [conversionRatio, setConversionRatio] = useState<number>(12);
  const [notes, setNotes] = useState<string>('');

  const selectedSource = products.find((p) => p.id === sourceProductId);
  const selectedTarget = products.find((p) => p.id === targetProductId);
  const calculatedTargetQuantity = Number((sourceQuantity * conversionRatio).toFixed(2));

  const handleOpenModal = () => {
    sound.playClick();
    if (products.length >= 2) {
      setSourceProductId(products[0].id);
      setTargetProductId(products[1].id);
    }
    setSourceQuantity(1);
    setConversionRatio(12);
    setNotes('');
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!sourceProductId || !targetProductId) {
      toast.warning('Pilih barang asal dan barang tujuan');
      return;
    }

    if (sourceProductId === targetProductId) {
      toast.warning('Barang asal dan barang tujuan tidak boleh sama');
      return;
    }

    if (sourceQuantity <= 0 || conversionRatio <= 0) {
      toast.warning('Jumlah dan isi per kemasan harus lebih dari 0');
      return;
    }

    if (selectedSource && sourceQuantity > selectedSource.current_stock) {
      toast.error(`Stok ${selectedSource.name} tidak cukup (sisa ${selectedSource.current_stock} ${selectedSource.unit})`);
      sound.playError();
      return;
    }

    setIsSubmitting(true);
    sound.playChime();

    router.post(
      '/owner/conversions',
      {
        source_product_id: sourceProductId,
        target_product_id: targetProductId,
        source_quantity: sourceQuantity,
        conversion_ratio: conversionRatio,
        notes: notes.trim() || null,
      },
      {
        preserveScroll: true,
        onSuccess: () => {
          setIsModalOpen(false);
          setIsSubmitting(false);
          toast.success('Pecah satuan stok berhasil diproses');
        },
        onError: (errors) => {
          setIsSubmitting(false);
          sound.playError();
          const firstError = Object.values(errors)[0] as string;
          toast.error(firstError || 'Gagal memproses konversi stok');
        },
      }
    );
  };

  const inputClass =
    'w-full h-10 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg px-3 text-sm text-gray-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none';

  return (
    <OwnerLayout title="Pecah Satuan Stok" userName={user_name}>
      <Head title="Pecah Satuan Stok - Grossmart" />

      <div className="space-y-4">
        <PageHeader
          title="Pecah Satuan Stok (Dus ke Eceran)"
          description="Ubah stok kemasan besar seperti dus atau karton menjadi stok eceran secara otomatis."
          actions={
            <Button variant="primary" size="sm" onClick={handleOpenModal}>
              <Plus className="w-4 h-4" />
              <span>Pecah Satuan Baru</span>
            </Button>
          }
        />

        <Card padding="none" className="overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-200 dark:border-slate-800">
            <h2 className="text-xs font-semibold text-gray-600 dark:text-slate-400">
              Riwayat Pemecahan Stok ({conversions.total} catatan)
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-slate-950/80 text-gray-600 dark:text-slate-400 text-xs font-semibold border-b border-gray-200 dark:border-slate-800">
                  <th className="py-3 px-4">No. Referensi &amp; Waktu</th>
                  <th className="py-3 px-4">Barang Asal (Keluar)</th>
                  <th className="py-3 px-4 text-center">Rasio</th>
                  <th className="py-3 px-4">Barang Eceran (Masuk)</th>
                  <th className="py-3 px-4">Petugas</th>
                  <th className="py-3 px-4">Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                {conversions.data.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-sm text-gray-500 dark:text-slate-400">
                      Belum ada riwayat pemecahan satuan stok.
                    </td>
                  </tr>
                ) : (
                  conversions.data.map((c) => (
                    <tr key={c.id} className="hover:bg-gray-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4">
                        <span className="font-semibold text-gray-900 dark:text-slate-100 block">
                          {c.conversion_number}
                        </span>
                        <span className="text-xs text-gray-500 dark:text-slate-400 block mt-0.5">
                          {formatTanggalWaktu(c.created_at)}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <span className="text-rose-600 dark:text-rose-400 font-semibold block tabular-nums">
                          -{c.source_quantity} {c.source_product?.unit || 'Dus'}
                        </span>
                        <span className="text-xs text-gray-700 dark:text-slate-300">
                          {c.source_product?.name || `Produk #${c.source_product_id}`}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-center text-gray-600 dark:text-slate-400 tabular-nums">
                        1 : {c.conversion_ratio}
                      </td>

                      <td className="py-3 px-4">
                        <span className="text-emerald-700 dark:text-emerald-400 font-semibold block tabular-nums">
                          +{c.target_quantity} {c.target_product?.unit || 'Pcs'}
                        </span>
                        <span className="text-xs text-gray-700 dark:text-slate-300">
                          {c.target_product?.name || `Produk #${c.target_product_id}`}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-xs text-gray-700 dark:text-slate-300">
                        {c.creator?.name || 'Pemilik'}
                      </td>

                      <td className="py-3 px-4 text-xs text-gray-500 dark:text-slate-400">
                        {c.notes || '-'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {conversions.last_page > 1 && (
            <div className="p-3 border-t border-gray-200 dark:border-slate-800 flex items-center justify-between text-xs text-gray-500 dark:text-slate-400">
              <span>Halaman {conversions.current_page} dari {conversions.last_page}</span>
              <div className="flex gap-1.5">
                {conversions.prev_page_url && (
                  <Button variant="secondary" size="sm" onClick={() => router.visit(conversions.prev_page_url!)}>
                    Sebelumnya
                  </Button>
                )}
                {conversions.next_page_url && (
                  <Button variant="secondary" size="sm" onClick={() => router.visit(conversions.next_page_url!)}>
                    Berikutnya
                  </Button>
                )}
              </div>
            </div>
          )}
        </Card>
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Pecah Satuan Kemasan"
        maxWidth="md"
      >
        <form onSubmit={handleSubmit} className="space-y-3.5 text-gray-900 dark:text-slate-100">
          <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-800 dark:text-emerald-300 text-xs leading-relaxed">
            Stok kemasan besar akan dikurangi dan stok eceran bertambah sesuai jumlah isi per kemasan.
          </div>

          <div>
            <label htmlFor="source-product-select" className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
              Barang Kemasan Besar (Sumber)
            </label>
            <select
              id="source-product-select"
              value={sourceProductId}
              onChange={(e) => setSourceProductId(parseInt(e.target.value, 10))}
              className={inputClass}
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (Sisa: {p.current_stock} {p.unit})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="source-quantity-input" className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Jumlah Kemasan Dibuka
              </label>
              <div className="relative">
                <input
                  id="source-quantity-input"
                  type="number"
                  min="0.1"
                  step="any"
                  value={sourceQuantity}
                  onChange={(e) => setSourceQuantity(parseFloat(e.target.value) || 0)}
                  className={`${inputClass} pr-14 tabular-nums`}
                />
                <span className="absolute inset-y-0 right-0 pr-3 flex items-center text-xs text-gray-500">
                  {selectedSource?.unit || 'Dus'}
                </span>
              </div>
            </div>

            <div>
              <label htmlFor="conversion-ratio-input" className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Isi per Kemasan
              </label>
              <div className="relative">
                <input
                  id="conversion-ratio-input"
                  type="number"
                  min="1"
                  step="any"
                  value={conversionRatio}
                  onChange={(e) => setConversionRatio(parseFloat(e.target.value) || 0)}
                  className={`${inputClass} pr-16 tabular-nums`}
                />
                <span className="absolute inset-y-0 right-0 pr-3 flex items-center text-xs text-gray-500">
                  {selectedTarget?.unit || 'Pcs'}/{selectedSource?.unit || 'Dus'}
                </span>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="target-product-select" className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
              Barang Eceran Tujuan
            </label>
            <select
              id="target-product-select"
              value={targetProductId}
              onChange={(e) => setTargetProductId(parseInt(e.target.value, 10))}
              className={inputClass}
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (Sisa Sekarang: {p.current_stock} {p.unit})
                </option>
              ))}
            </select>
          </div>

          <div className="p-3 bg-gray-50 dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-xl flex items-center justify-between text-xs">
            <div>
              <span className="text-gray-500 dark:text-slate-400 block">
                Tambahan Stok Eceran
              </span>
              <span className="text-base font-bold text-emerald-700 dark:text-emerald-400 block mt-0.5 tabular-nums">
                +{calculatedTargetQuantity} {selectedTarget?.unit || 'Pcs'}
              </span>
            </div>
            <ArrowRight className="w-5 h-5 text-gray-400" />
          </div>

          <div>
            <label htmlFor="conversion-notes-input" className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
              Catatan (Opsional)
            </label>
            <input
              id="conversion-notes-input"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Pecah 1 dus untuk stok rak kasir"
              className={inputClass}
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-gray-200 dark:border-slate-800">
            <Button type="button" variant="secondary" size="sm" onClick={() => setIsModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={isSubmitting}>
              Proses Pecah Satuan
            </Button>
          </div>
        </form>
      </Modal>
    </OwnerLayout>
  );
};

export default StockConversionsIndex;
