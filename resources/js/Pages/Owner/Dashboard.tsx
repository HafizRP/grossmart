import React from 'react';
import { Link } from '@inertiajs/react';
import { OwnerLayout } from '@/Layouts/OwnerLayout';
import { Card, PageHeader, StatCard } from '@/Components/UI/Card';
import { Badge } from '@/Components/UI/Badge';
import { formatRupiah, formatTanggalWaktu } from '@/Utils/format';
import {
  TrendingUp,
  BookOpen,
  Truck,
  AlertTriangle,
  Clock,
  ShoppingCart,
  Package,
  ArrowRight,
  Receipt,
  CheckCircle2,
  Plus,
} from 'lucide-react';

export interface DashboardMetrics {
  today_revenue: number;
  today_transactions_count: number;
  total_customer_receivables: number;
  total_supplier_payables: number;
  low_stock_count: number;
  expiring_soon_count: number;
}

export interface RecentTransaction {
  id: number;
  invoice_number: string;
  cashier_name: string;
  customer_name?: string;
  total_amount: number;
  payment_method: string;
  created_at: string;
}

export interface LowStockItem {
  id: number;
  name: string;
  sku: string;
  current_stock: number;
  min_stock_alert: number;
  unit: string;
}

export interface OwnerDashboardProps {
  metrics: DashboardMetrics;
  recent_transactions: RecentTransaction[];
  low_stock_products: LowStockItem[];
  user_name: string;
}

function getPaymentBadge(method: string) {
  const m = (method || '').toUpperCase();
  if (m === 'CASH') return <Badge variant="success">Tunai</Badge>;
  if (m === 'TRANSFER') return <Badge variant="info">Transfer / QRIS</Badge>;
  if (m === 'RECEIVABLE') return <Badge variant="warning">Bon Tempo</Badge>;
  if (m === 'SPLIT') return <Badge variant="neutral">Campur</Badge>;
  return <Badge variant="neutral">{method}</Badge>;
}

export const OwnerDashboard: React.FC<OwnerDashboardProps> = ({
  metrics = {
    today_revenue: 0,
    today_transactions_count: 0,
    total_customer_receivables: 0,
    total_supplier_payables: 0,
    low_stock_count: 0,
    expiring_soon_count: 0,
  },
  recent_transactions = [],
  low_stock_products = [],
  user_name = 'Pemilik Toko',
}) => {
  return (
    <OwnerLayout title="Ringkasan Toko" userName={user_name}>
      <div className="space-y-5 max-w-7xl">
        <PageHeader
          title={`Ringkasan Toko — ${user_name}`}
          description="Pantau penjualan hari ini, piutang pelanggan, dan stok barang yang perlu diisi ulang."
          actions={
            <>
              <Link
                href="/pos"
                className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-sm transition-colors inline-flex items-center gap-1.5 shadow-sm"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>Buka Kasir</span>
              </Link>
              <Link
                href="/owner/purchases"
                className="h-9 px-3.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-gray-50 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 font-medium text-sm border border-gray-300 dark:border-slate-700 transition-colors inline-flex items-center gap-1.5"
              >
                <Truck className="w-4 h-4 text-gray-500" />
                <span>Kulakan</span>
              </Link>
              <Link
                href="/owner/products"
                className="h-9 px-3.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-gray-50 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 font-medium text-sm border border-gray-300 dark:border-slate-700 transition-colors inline-flex items-center gap-1.5"
              >
                <Package className="w-4 h-4 text-gray-500" />
                <span>Produk</span>
              </Link>
            </>
          }
        />

        {/* 5 Kartu Ringkasan */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
          <StatCard
            label="Penjualan Hari Ini"
            value={formatRupiah(metrics.today_revenue)}
            tone="success"
            icon={<TrendingUp className="w-4 h-4" />}
            footer={<span>{metrics.today_transactions_count} transaksi selesai</span>}
          />

          <StatCard
            label="Piutang Pelanggan"
            value={formatRupiah(metrics.total_customer_receivables)}
            tone="warning"
            icon={<BookOpen className="w-4 h-4" />}
            footer={
              <Link
                href="/owner/receivables"
                className="font-medium text-amber-700 dark:text-amber-400 hover:underline flex items-center justify-between"
              >
                <span>Lihat Buku Bon</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            }
          />

          <StatCard
            label="Utang ke Pemasok"
            value={formatRupiah(metrics.total_supplier_payables)}
            tone="info"
            icon={<Truck className="w-4 h-4" />}
            footer={
              <Link
                href="/owner/purchases"
                className="font-medium text-sky-700 dark:text-sky-400 hover:underline flex items-center justify-between"
              >
                <span>Lihat Kulakan</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            }
          />

          <StatCard
            label="Stok Menipis"
            value={`${metrics.low_stock_count} barang`}
            tone="danger"
            icon={<AlertTriangle className="w-4 h-4" />}
            footer={
              <Link
                href="/owner/products"
                className="font-medium text-rose-700 dark:text-rose-400 hover:underline flex items-center justify-between"
              >
                <span>Kelola Stok</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            }
          />

          <StatCard
            label="Mendekati Kedaluwarsa"
            value={`${metrics.expiring_soon_count} barang`}
            tone="default"
            icon={<Clock className="w-4 h-4" />}
            footer={<span>Perlu dicek di rak</span>}
          />
        </div>

        {/* Transaksi Terbaru & Stok Menipis */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-gray-900 dark:text-slate-100">
                  Transaksi Kasir Terbaru
                </h2>
                <p className="text-xs text-gray-500 dark:text-slate-400">
                  Daftar penjualan yang baru masuk hari ini
                </p>
              </div>
              <Link
                href="/sales"
                className="h-8 px-3 rounded-lg bg-gray-50 dark:bg-slate-800 hover:bg-gray-100 dark:hover:bg-slate-700 text-xs font-medium text-emerald-700 dark:text-emerald-400 border border-gray-200 dark:border-slate-700 inline-flex items-center gap-1 transition-colors"
              >
                <span>Semua Nota</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {recent_transactions.length === 0 ? (
              <div className="p-8 text-center bg-gray-50 dark:bg-slate-950 rounded-xl border border-dashed border-gray-200 dark:border-slate-800 text-gray-500 dark:text-slate-400">
                <Receipt className="w-8 h-8 mx-auto mb-2 text-gray-400" />
                <p className="text-sm font-medium text-gray-700 dark:text-slate-300">Belum ada transaksi hari ini</p>
                <p className="text-xs mt-0.5">Buka kasir untuk mulai mencatat penjualan.</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100 dark:divide-slate-800">
                {recent_transactions.map((tx) => (
                  <div key={tx.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-xs text-gray-900 dark:text-slate-100 truncate">
                          {tx.invoice_number}
                        </span>
                        {getPaymentBadge(tx.payment_method)}
                      </div>
                      <span className="text-xs text-gray-500 dark:text-slate-400 block mt-1">
                        Kasir: <strong className="font-medium text-gray-700 dark:text-slate-300">{tx.cashier_name}</strong>
                        {tx.customer_name ? ` • Pembeli: ${tx.customer_name}` : ''} &bull; {formatTanggalWaktu(tx.created_at)}
                      </span>
                    </div>

                    <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                      {formatRupiah(tx.total_amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-gray-900 dark:text-slate-100">
                  Barang Perlu Kulakan
                </h2>
                <p className="text-xs text-gray-500 dark:text-slate-400">
                  Stok sudah mendekati batas minimum
                </p>
              </div>
              <Link
                href="/owner/purchases"
                className="h-8 px-3 rounded-lg bg-gray-50 dark:bg-slate-800 hover:bg-gray-100 dark:hover:bg-slate-700 text-xs font-medium text-rose-700 dark:text-rose-400 border border-gray-200 dark:border-slate-700 inline-flex items-center gap-1 transition-colors"
              >
                <span>Catat Kulakan</span>
                <Plus className="w-3 h-3" />
              </Link>
            </div>

            {low_stock_products.length === 0 ? (
              <div className="p-8 text-center bg-gray-50 dark:bg-slate-950 rounded-xl border border-dashed border-gray-200 dark:border-slate-800 text-gray-500 dark:text-slate-400">
                <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-emerald-600" />
                <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">Stok Masih Aman</p>
                <p className="text-xs mt-0.5">Belum ada barang di bawah batas minimum.</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100 dark:divide-slate-800">
                {low_stock_products.map((item) => (
                  <div key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <span className="font-semibold text-xs text-gray-900 dark:text-slate-100 block truncate">
                        {item.name}
                      </span>
                      <span className="text-xs text-gray-500 dark:text-slate-400 block mt-0.5">
                        {item.sku} &bull; Min: {item.min_stock_alert} {item.unit}
                      </span>
                    </div>

                    <Badge variant="danger">
                      Sisa {item.current_stock} {item.unit}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </OwnerLayout>
  );
};

export default OwnerDashboard;
