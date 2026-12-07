import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import { OwnerLayout } from '@/Layouts/OwnerLayout';
import { Card, PageHeader, StatCard } from '@/Components/UI/Card';
import { Badge } from '@/Components/UI/Badge';
import { Button } from '@/Components/UI/Button';
import { formatRupiah, formatTanggalWaktu } from '@/Utils/format';
import { sound } from '@/Utils/sound';
import { Printer, Download, Database, Search, MessageCircle } from 'lucide-react';

export interface ReportSummary {
  gross_sales: number;
  total_discount: number;
  net_sales: number;
  total_cogs: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  total_receivable_outstanding: number;
  total_payable_outstanding: number;
}

export interface ReceivableItem {
  id: number;
  customer_name: string;
  phone?: string;
  total_debt: number;
  due_date?: string;
  last_payment_date?: string;
}

export interface ShiftAuditItem {
  id: number;
  cashier_name: string;
  start_time: string;
  end_time?: string;
  starting_cash: number;
  total_cash_sales: number;
  expected_cash: number;
  actual_cash?: number;
  difference?: number;
}

export interface ReportsIndexProps {
  summary: ReportSummary;
  receivables: ReceivableItem[];
  shifts: ShiftAuditItem[];
  start_date?: string;
  end_date?: string;
  user_name?: string;
}

export const ReportsIndex: React.FC<ReportsIndexProps> = ({
  summary = {
    gross_sales: 0,
    total_discount: 0,
    net_sales: 0,
    total_cogs: 0,
    gross_profit: 0,
    total_expenses: 0,
    net_profit: 0,
    total_receivable_outstanding: 0,
    total_payable_outstanding: 0,
  },
  receivables = [],
  shifts = [],
  start_date,
  end_date,
  user_name,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'profit' | 'receivables' | 'shifts'>('profit');
  const [startDateInput, setStartDateInput] = useState<string>(start_date || new Date().toISOString().split('T')[0]);
  const [endDateInput, setEndDateInput] = useState<string>(end_date || new Date().toISOString().split('T')[0]);

  const handlePrint = () => {
    sound.playClick();
    window.print();
  };

  return (
    <OwnerLayout title="Laporan Keuangan" userName={user_name}>
      <div className="space-y-4">
        <PageHeader
          title="Laporan Keuangan & Arus Kas"
          description="Ringkasan laba rugi, modal barang, biaya toko, buku bon, dan catatan shift kasir."
          actions={
            <>
              <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg px-2 py-1">
                <input
                  type="date"
                  value={startDateInput}
                  onChange={(e) => setStartDateInput(e.target.value)}
                  className="h-7 px-1 text-xs bg-transparent text-gray-900 dark:text-slate-100 border-0 focus:outline-none"
                />
                <span className="text-xs text-gray-400">s/d</span>
                <input
                  type="date"
                  value={endDateInput}
                  onChange={(e) => setEndDateInput(e.target.value)}
                  className="h-7 px-1 text-xs bg-transparent text-gray-900 dark:text-slate-100 border-0 focus:outline-none"
                />
              </div>

              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  sound.playClick();
                  router.get(
                    '/owner/reports',
                    { start_date: startDateInput, end_date: endDateInput },
                    { preserveState: true }
                  );
                }}
              >
                <Search className="w-3.5 h-3.5" />
                <span>Terapkan</span>
              </Button>

              <Button variant="secondary" size="sm" onClick={handlePrint}>
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak</span>
              </Button>

              <a
                href={`/owner/reports/export-sales?start_date=${startDateInput}&end_date=${endDateInput}`}
                onClick={() => sound.playClick()}
                className="h-9 px-3 rounded-lg bg-white dark:bg-slate-800 hover:bg-gray-50 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 text-xs font-medium border border-gray-300 dark:border-slate-700 inline-flex items-center gap-1 transition-colors"
                download
              >
                <Download className="w-3.5 h-3.5" />
                <span>Ekspor CSV</span>
              </a>

              <a
                href="/owner/backup/database"
                onClick={() => sound.playClick()}
                className="h-9 px-3 rounded-lg bg-white dark:bg-slate-800 hover:bg-gray-50 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 text-xs font-medium border border-gray-300 dark:border-slate-700 inline-flex items-center gap-1 transition-colors"
                download
              >
                <Database className="w-3.5 h-3.5" />
                <span>Backup Data</span>
              </a>
            </>
          }
        />

        {/* Tab */}
        <div className="flex flex-wrap gap-1.5 border-b border-gray-200 dark:border-slate-800 pb-2">
          {[
            { id: 'profit' as const, label: 'Laba Rugi & Penjualan' },
            { id: 'receivables' as const, label: `Buku Bon Pembeli (${receivables.length})` },
            { id: 'shifts' as const, label: 'Riwayat Kas Shift' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSubTab(tab.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                activeSubTab === tab.id
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white dark:bg-slate-900 text-gray-600 dark:text-slate-300 border-gray-200 dark:border-slate-800 hover:bg-gray-50 dark:hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab 1: Laba Rugi */}
        {activeSubTab === 'profit' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <StatCard
                label="Penjualan Bersih"
                value={formatRupiah(summary.net_sales)}
                tone="success"
                footer={<span>Kotor: {formatRupiah(summary.gross_sales)} (Diskon: -{formatRupiah(summary.total_discount)})</span>}
              />
              <StatCard
                label="Laba Kotor"
                value={formatRupiah(summary.gross_profit)}
                tone="info"
                footer={<span>Modal barang (HPP): {formatRupiah(summary.total_cogs)}</span>}
              />
              <StatCard
                label="Laba Bersih Toko"
                value={formatRupiah(summary.net_profit)}
                tone={summary.net_profit >= 0 ? 'success' : 'danger'}
                footer={<span>Dikurangi biaya toko: -{formatRupiah(summary.total_expenses)}</span>}
              />
            </div>

            <Card className="space-y-3">
              <h2 className="text-sm font-semibold text-gray-900 dark:text-slate-100">
                Rincian Perhitungan Laba Rugi
              </h2>

              <div className="divide-y divide-gray-100 dark:divide-slate-800 text-sm">
                <div className="py-2.5 flex justify-between">
                  <span className="text-gray-700 dark:text-slate-300">1. Total Penjualan Kotor</span>
                  <span className="font-medium tabular-nums">{formatRupiah(summary.gross_sales)}</span>
                </div>
                <div className="py-2.5 flex justify-between text-rose-600 dark:text-rose-400">
                  <span>2. Potongan Harga &amp; Diskon</span>
                  <span className="font-medium tabular-nums">-{formatRupiah(summary.total_discount)}</span>
                </div>
                <div className="py-2.5 px-3 flex justify-between font-semibold bg-gray-50 dark:bg-slate-950 rounded-lg text-emerald-700 dark:text-emerald-400">
                  <span>Pendapatan Penjualan Bersih</span>
                  <span className="tabular-nums">{formatRupiah(summary.net_sales)}</span>
                </div>
                <div className="py-2.5 flex justify-between text-gray-600 dark:text-slate-400">
                  <span>3. Modal Pokok Barang Terjual (HPP)</span>
                  <span className="font-medium tabular-nums">-{formatRupiah(summary.total_cogs)}</span>
                </div>
                <div className="py-2.5 px-3 flex justify-between font-semibold bg-gray-50 dark:bg-slate-950 rounded-lg text-sky-700 dark:text-sky-400">
                  <span>Laba Kotor Usaha</span>
                  <span className="tabular-nums">{formatRupiah(summary.gross_profit)}</span>
                </div>
                <div className="py-2.5 flex justify-between text-rose-600 dark:text-rose-400">
                  <span>4. Biaya Operasional Toko</span>
                  <span className="font-medium tabular-nums">-{formatRupiah(summary.total_expenses)}</span>
                </div>
                <div className="py-3 px-3 flex justify-between font-bold text-sm bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 rounded-xl mt-1">
                  <span>Laba Bersih Toko</span>
                  <span className="tabular-nums">{formatRupiah(summary.net_profit)}</span>
                </div>
              </div>
            </Card>
          </div>
        )}

        {/* Tab 2: Buku Bon Pembeli */}
        {activeSubTab === 'receivables' && (
          <Card padding="none" className="overflow-hidden">
            <div className="p-4 border-b border-gray-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-gray-900 dark:text-slate-100">
                Daftar Bon Pelanggan
              </h2>
              <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">
                Total bon belum dibayar: <strong className="text-amber-700 dark:text-amber-400 tabular-nums">{formatRupiah(summary.total_receivable_outstanding)}</strong>
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-gray-50 dark:bg-slate-950/80 border-b border-gray-200 dark:border-slate-800 text-xs font-semibold text-gray-600 dark:text-slate-400">
                    <th className="py-3 px-4">Nama Pembeli</th>
                    <th className="py-3 px-4">No. HP / WA</th>
                    <th className="py-3 px-4">Sisa Bon</th>
                    <th className="py-3 px-4">Jatuh Tempo</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                  {receivables.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-sm text-gray-500 dark:text-slate-400">
                        Tidak ada catatan bon pembeli aktif.
                      </td>
                    </tr>
                  ) : (
                    receivables.map((r) => (
                      <tr key={r.id} className="hover:bg-gray-50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-4 font-semibold text-gray-900 dark:text-slate-100">{r.customer_name}</td>
                        <td className="py-3 px-4 text-gray-500 dark:text-slate-400">{r.phone || '-'}</td>
                        <td className="py-3 px-4 font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                          {formatRupiah(r.total_debt)}
                        </td>
                        <td className="py-3 px-4 text-gray-600 dark:text-slate-400">{r.due_date || 'Tanpa Batas'}</td>
                        <td className="py-3 px-4 text-right">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              const phone = (r.phone || '').replace(/\D/g, '');
                              const text = `Halo Ibu/Bapak ${r.customer_name}, mengingatkan catatan bon belanja di Toko kami sebesar ${formatRupiah(r.total_debt)}. Terima kasih.`;
                              window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, '_blank');
                            }}
                          >
                            <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Kirim WA</span>
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* Tab 3: Audit Shift */}
        {activeSubTab === 'shifts' && (
          <Card padding="none" className="overflow-hidden">
            <div className="p-4 border-b border-gray-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-gray-900 dark:text-slate-100">
                Riwayat Tutup Kasir &amp; Hitung Uang Laci
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-gray-50 dark:bg-slate-950/80 border-b border-gray-200 dark:border-slate-800 text-xs font-semibold text-gray-600 dark:text-slate-400">
                    <th className="py-3 px-4">Kasir / Waktu</th>
                    <th className="py-3 px-4">Modal Awal</th>
                    <th className="py-3 px-4">Penjualan Tunai</th>
                    <th className="py-3 px-4">Saldo Sistem</th>
                    <th className="py-3 px-4">Uang Dihitung</th>
                    <th className="py-3 px-4 text-right">Selisih</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                  {shifts.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-sm text-gray-500 dark:text-slate-400">
                        Belum ada riwayat penutupan shift kasir.
                      </td>
                    </tr>
                  ) : (
                    shifts.map((s) => (
                      <tr key={s.id} className="hover:bg-gray-50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-4">
                          <span className="font-semibold text-gray-900 dark:text-slate-100 block">{s.cashier_name}</span>
                          <span className="text-xs text-gray-500 dark:text-slate-400">
                            {formatTanggalWaktu(s.start_time)}
                          </span>
                        </td>
                        <td className="py-3 px-4 tabular-nums">{formatRupiah(s.starting_cash)}</td>
                        <td className="py-3 px-4 font-medium text-emerald-700 dark:text-emerald-400 tabular-nums">
                          {formatRupiah(s.total_cash_sales)}
                        </td>
                        <td className="py-3 px-4 tabular-nums">{formatRupiah(s.expected_cash)}</td>
                        <td className="py-3 px-4 tabular-nums">
                          {s.actual_cash !== null && s.actual_cash !== undefined ? formatRupiah(s.actual_cash) : '-'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <Badge
                            variant={
                              (s.difference || 0) === 0
                                ? 'success'
                                : (s.difference || 0) > 0
                                ? 'info'
                                : 'danger'
                            }
                          >
                            {(s.difference || 0) === 0
                              ? 'Pas'
                              : (s.difference || 0) > 0
                              ? `+${formatRupiah(s.difference || 0)}`
                              : formatRupiah(s.difference || 0)}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>
    </OwnerLayout>
  );
};

export default ReportsIndex;
