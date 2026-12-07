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
import { Users, Calculator } from 'lucide-react';

interface ConsignorProduct {
  id: number;
  name: string;
  selling_price: number;
  consignor_split_price?: number | null;
  cost_price: number;
}

interface ConsignorItem {
  id: number;
  name: string;
  phone?: string | null;
  address?: string | null;
  products?: ConsignorProduct[];
}

interface SettlementItemRow {
  id: number;
  product?: { name: string } | null;
  sold_quantity: number;
  consignor_split_price: number;
  selling_price_snapshot: number;
  total_payable: number;
  store_profit: number;
}

interface SettlementRecord {
  id: number;
  settlement_number: string;
  start_date: string;
  end_date: string;
  total_sold_quantity: number;
  total_payable_amount: number;
  total_store_profit: number;
  status: 'PAID' | 'PENDING';
  created_at: string;
  consignor?: ConsignorItem | null;
  items: SettlementItemRow[];
}

interface ConsignmentsIndexProps {
  settlements: {
    data: SettlementRecord[];
    current_page: number;
    last_page: number;
    total: number;
  };
  consignors: ConsignorItem[];
  summary: {
    consignors_count: number;
    products_count: number;
    total_paid: number;
    total_profit: number;
  };
}

export default function ConsignmentsIndex({
  settlements,
  consignors,
  summary,
}: ConsignmentsIndexProps) {
  const toast = useToast();

  const [consignorModalOpen, setConsignorModalOpen] = useState(false);
  const [cName, setCName] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cAddress, setCAddress] = useState('');

  const [settlementModalOpen, setSettlementModalOpen] = useState(false);
  const [selectedConsignorId, setSelectedConsignorId] = useState<number | ''>('');
  const [startDate, setStartDate] = useState(
    new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSaveConsignor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim()) return;

    router.post(
      '/owner/consignments/consignors',
      { name: cName, phone: cPhone, address: cAddress },
      {
        onSuccess: () => {
          sound.playChime();
          toast.success('Data penitip barang berhasil disimpan');
          setConsignorModalOpen(false);
          setCName('');
          setCPhone('');
          setCAddress('');
        },
      }
    );
  };

  const handleSaveSettlement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConsignorId) {
      toast.error('Pilih nama penitip.');
      return;
    }

    setSubmitting(true);
    router.post(
      '/owner/consignments/settlements',
      {
        consignor_id: selectedConsignorId,
        start_date: startDate,
        end_date: endDate,
        notes,
      },
      {
        onSuccess: () => {
          setSubmitting(false);
          setSettlementModalOpen(false);
          sound.playChime();
          toast.success('Bagi hasil konsinyasi berhasil dihitung');
          setNotes('');
        },
        onError: () => {
          setSubmitting(false);
          sound.playError();
          toast.error('Gagal menghitung bagi hasil');
        },
      }
    );
  };

  const inputClass =
    'w-full h-10 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg px-3 text-sm text-gray-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none';

  return (
    <OwnerLayout title="Titipan Barang (Konsinyasi)">
      <div className="space-y-4">
        <PageHeader
          title="Titipan Barang (Konsinyasi)"
          description="Kelola barang titipan tetangga atau pemasok dan hitung bagi hasil penjualannya."
          actions={
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  sound.playClick();
                  setConsignorModalOpen(true);
                }}
              >
                <Users className="w-4 h-4" />
                <span>Penitip Baru</span>
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  sound.playClick();
                  setSelectedConsignorId(consignors[0]?.id || '');
                  setSettlementModalOpen(true);
                }}
              >
                <Calculator className="w-4 h-4" />
                <span>Hitung Bagi Hasil</span>
              </Button>
            </>
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <StatCard label="Penitip Terdaftar" value={`${summary.consignors_count} Orang`} footer={<span>Pemilik barang titipan</span>} />
          <StatCard label="Produk Titipan" value={`${summary.products_count} Item`} footer={<span>Aktif dijual di toko</span>} />
          <StatCard label="Diserahkan ke Penitip" value={formatRupiah(summary.total_paid)} tone="success" footer={<span>Total bagi hasil dibayar</span>} />
          <StatCard label="Keuntungan Toko" value={formatRupiah(summary.total_profit)} tone="warning" footer={<span>Selisih harga jual toko</span>} />
        </div>

        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-950/80 text-xs font-semibold text-gray-600 dark:text-slate-400">
                  <th className="py-3 px-4">No. Rekap</th>
                  <th className="py-3 px-4">Penitip</th>
                  <th className="py-3 px-4">Periode</th>
                  <th className="py-3 px-4 text-center">Terjual</th>
                  <th className="py-3 px-4 text-right">Hak Penitip</th>
                  <th className="py-3 px-4 text-right">Margin Toko</th>
                  <th className="py-3 px-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                {settlements.data.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-sm text-gray-500 dark:text-slate-400">
                      Belum ada catatan bagi hasil barang titipan.
                    </td>
                  </tr>
                ) : (
                  settlements.data.map((item) => (
                    <tr key={item.id} className="hover:bg-gray-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4">
                        <span className="font-semibold text-gray-900 dark:text-slate-100 block">{item.settlement_number}</span>
                        <span className="text-xs text-gray-500 dark:text-slate-400">
                          {new Date(item.created_at).toLocaleDateString('id-ID')}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-medium text-gray-900 dark:text-slate-100">
                        {item.consignor?.name || 'Penitip Umum'}
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-600 dark:text-slate-400">
                        {new Date(item.start_date).toLocaleDateString('id-ID')} - {new Date(item.end_date).toLocaleDateString('id-ID')}
                      </td>
                      <td className="py-3 px-4 text-center font-medium tabular-nums">
                        {item.total_sold_quantity} Pcs
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {formatRupiah(item.total_payable_amount)}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                        {formatRupiah(item.total_store_profit)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <Badge variant="success">Selesai</Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Modal Penitip Baru */}
        <Modal
          isOpen={consignorModalOpen}
          onClose={() => setConsignorModalOpen(false)}
          title="Tambah Penitip Barang"
          maxWidth="sm"
        >
          <form onSubmit={handleSaveConsignor} className="space-y-3 text-gray-900 dark:text-slate-100">
            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Nama Penitip
              </label>
              <input
                type="text"
                placeholder="Contoh: Ibu Rina (Gorengan)"
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                className={inputClass}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Nomor Telepon / WhatsApp
              </label>
              <input
                type="text"
                placeholder="081234567890"
                value={cPhone}
                onChange={(e) => setCPhone(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Alamat
              </label>
              <input
                type="text"
                placeholder="Contoh: Rumah No. 12 RT 04"
                value={cAddress}
                onChange={(e) => setCAddress(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-gray-200 dark:border-slate-800">
              <Button variant="secondary" size="sm" onClick={() => setConsignorModalOpen(false)}>
                Batal
              </Button>
              <Button variant="primary" size="sm" type="submit">
                Simpan Penitip
              </Button>
            </div>
          </form>
        </Modal>

        {/* Modal Bagi Hasil */}
        <Modal
          isOpen={settlementModalOpen}
          onClose={() => setSettlementModalOpen(false)}
          title="Hitung Bagi Hasil Konsinyasi"
          maxWidth="md"
        >
          <form onSubmit={handleSaveSettlement} className="space-y-3.5 text-gray-900 dark:text-slate-100">
            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Pilih Penitip
              </label>
              <select
                value={selectedConsignorId}
                onChange={(e) => setSelectedConsignorId(e.target.value ? parseInt(e.target.value) : '')}
                className={inputClass}
                required
              >
                <option value="">-- Pilih Penitip --</option>
                {consignors.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.products?.length || 0} produk titipan)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                  Dari Tanggal
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className={inputClass}
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                  Sampai Tanggal
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className={inputClass}
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Catatan (Opsional)
              </label>
              <input
                type="text"
                placeholder="Contoh: Rekap mingguan"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="bg-gray-50 dark:bg-slate-950 p-3 rounded-xl border border-gray-200 dark:border-slate-800 text-xs text-gray-600 dark:text-slate-400">
              Sistem akan menghitung transaksi pada rentang tanggal di atas, memisahkan hak penitip dan keuntungan toko.
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-gray-200 dark:border-slate-800">
              <Button variant="secondary" size="sm" onClick={() => setSettlementModalOpen(false)}>
                Batal
              </Button>
              <Button variant="primary" size="sm" type="submit" isLoading={submitting}>
                Hitung Bagi Hasil
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    </OwnerLayout>
  );
}
