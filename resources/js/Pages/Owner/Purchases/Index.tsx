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
import { Plus, UserPlus, Trash2 } from 'lucide-react';

interface Supplier {
  id: number;
  name: string;
  phone?: string | null;
  address?: string | null;
}

interface ProductOption {
  id: number;
  name: string;
  unit: string;
  cost_price: number;
  current_stock: number;
  barcode?: string | null;
}

interface PurchaseItemRow {
  [key: string]: number | string | undefined;
  product_id: number;
  quantity: number;
  cost_price: number;
}

interface PurchaseItemRecord {
  id: number;
  product_name_snapshot: string;
  unit_snapshot: string;
  cost_price: number;
  quantity: number;
  subtotal: number;
}

interface PurchaseRecord {
  id: number;
  invoice_number: string;
  purchase_date: string;
  total_amount: number;
  paid_amount: number;
  remaining_balance: number;
  status: 'PAID' | 'PARTIAL' | 'UNPAID';
  notes?: string | null;
  supplier?: Supplier | null;
  items: PurchaseItemRecord[];
  creator?: { name: string } | null;
}

interface PurchasesIndexProps {
  purchases: {
    data: PurchaseRecord[];
    current_page: number;
    last_page: number;
    total: number;
  };
  suppliers: Supplier[];
  products: ProductOption[];
  summary: {
    monthly_total: number;
    unpaid_payables: number;
    total_count: number;
  };
}

export default function PurchasesIndex({
  purchases,
  suppliers,
  products,
  summary,
}: PurchasesIndexProps) {
  const toast = useToast();

  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [supplierId, setSupplierId] = useState<number | ''>('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<PurchaseItemRow[]>([
    { product_id: products[0]?.id || 0, quantity: 10, cost_price: products[0]?.cost_price || 0 },
  ]);
  const [submitting, setSubmitting] = useState(false);

  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);
  const [supplierName, setSupplierName] = useState('');
  const [supplierPhone, setSupplierPhone] = useState('');
  const [supplierAddress, setSupplierAddress] = useState('');

  const calculateTotal = () => {
    return items.reduce((sum, item) => sum + item.quantity * item.cost_price, 0);
  };

  const handleAddItemRow = () => {
    sound.playClick();
    const defaultProduct = products[0];
    setItems([
      ...items,
      { product_id: defaultProduct?.id || 0, quantity: 1, cost_price: defaultProduct?.cost_price || 0 },
    ]);
  };

  const handleRemoveItemRow = (index: number) => {
    sound.playClick();
    if (items.length <= 1) return;
    setItems(items.filter((_, i) => i !== index));
  };

  const handleProductChange = (index: number, productId: number) => {
    const prod = products.find((p) => p.id === productId);
    const updated = [...items];
    updated[index].product_id = productId;
    if (prod) {
      updated[index].cost_price = prod.cost_price;
    }
    setItems(updated);
  };

  const handleSavePurchase = (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) {
      toast.warning('Minimal harus ada 1 item barang yang dibeli');
      return;
    }

    setSubmitting(true);
    sound.playClick();

    router.post(
      '/owner/purchases',
      {
        purchase_date: purchaseDate,
        supplier_id: supplierId || null,
        invoice_number: invoiceNumber.trim() || null,
        paid_amount: paidAmount,
        notes: notes.trim() || null,
        items,
      },
      {
        onSuccess: () => {
          setSubmitting(false);
          setIsPurchaseModalOpen(false);
          toast.success('Faktur kulakan berhasil dicatat dan stok bertambah');
          setNotes('');
          setInvoiceNumber('');
        },
        onError: () => {
          setSubmitting(false);
          sound.playError();
          toast.error('Gagal mencatat faktur kulakan');
        },
      }
    );
  };

  const handleSaveSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierName.trim()) return;

    sound.playClick();
    router.post(
      '/owner/purchases/suppliers',
      {
        name: supplierName.trim(),
        phone: supplierPhone.trim() || null,
        address: supplierAddress.trim() || null,
      },
      {
        onSuccess: () => {
          setIsSupplierModalOpen(false);
          setSupplierName('');
          setSupplierPhone('');
          setSupplierAddress('');
          toast.success('Pemasok baru berhasil disimpan');
        },
        onError: () => {
          sound.playError();
          toast.error('Gagal menambahkan pemasok');
        },
      }
    );
  };

  const inputClass =
    'w-full h-10 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg px-3 text-sm text-gray-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none';

  return (
    <OwnerLayout title="Kulakan & Pemasok">
      <div className="space-y-4">
        <PageHeader
          title="Faktur Kulakan & Utang Pemasok"
          description="Catat barang masuk dari agen atau distributor, perbarui harga modal otomatis, dan pantau utang tempo."
          actions={
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  sound.playClick();
                  setIsSupplierModalOpen(true);
                }}
              >
                <UserPlus className="w-4 h-4" />
                <span>Tambah Pemasok</span>
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  sound.playClick();
                  const total = calculateTotal();
                  setPaidAmount(total);
                  setIsPurchaseModalOpen(true);
                }}
              >
                <Plus className="w-4 h-4" />
                <span>Catat Kulakan</span>
              </Button>
            </>
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <StatCard
            label="Total Kulakan Bulan Ini"
            value={formatRupiah(summary.monthly_total)}
            tone="success"
            footer={<span>Akumulasi belanja barang</span>}
          />
          <StatCard
            label="Utang ke Pemasok"
            value={formatRupiah(summary.unpaid_payables)}
            tone="warning"
            footer={<span>Faktur tempo belum lunas</span>}
          />
          <StatCard
            label="Jumlah Faktur Kulakan"
            value={`${summary.total_count} Faktur`}
            tone="default"
            footer={<span>Tercatat di sistem</span>}
          />
        </div>

        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-950/80 text-xs font-semibold text-gray-600 dark:text-slate-400">
                  <th className="py-3 px-4">Faktur / Tanggal</th>
                  <th className="py-3 px-4">Pemasok</th>
                  <th className="py-3 px-4">Item Barang</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4 text-right">Dibayar</th>
                  <th className="py-3 px-4 text-right">Sisa Utang</th>
                  <th className="py-3 px-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                {purchases.data.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-sm text-gray-500 dark:text-slate-400">
                      Belum ada catatan faktur kulakan. Klik "Catat Kulakan" untuk menambah data.
                    </td>
                  </tr>
                ) : (
                  purchases.data.map((p) => (
                    <tr key={p.id} className="hover:bg-gray-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4">
                        <span className="font-semibold text-gray-900 dark:text-slate-100 block">{p.invoice_number}</span>
                        <span className="text-xs text-gray-500 dark:text-slate-400">
                          {new Date(p.purchase_date).toLocaleDateString('id-ID')}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-medium text-gray-700 dark:text-slate-300">
                        {p.supplier ? p.supplier.name : 'Pemasok Umum / Pasar'}
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-600 dark:text-slate-400">
                        <ul className="list-disc pl-3.5 space-y-0.5">
                          {p.items.map((it) => (
                            <li key={it.id}>
                              {it.product_name_snapshot} ({it.quantity} {it.unit_snapshot})
                            </li>
                          ))}
                        </ul>
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-gray-900 dark:text-slate-100 tabular-nums">
                        {formatRupiah(p.total_amount)}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {formatRupiah(p.paid_amount)}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                        {formatRupiah(p.remaining_balance)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {p.status === 'PAID' && <Badge variant="success">Lunas</Badge>}
                        {p.status === 'PARTIAL' && <Badge variant="info">Tempo Sebagian</Badge>}
                        {p.status === 'UNPAID' && <Badge variant="warning">Utang Tempo</Badge>}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Modal Catat Kulakan */}
        <Modal
          isOpen={isPurchaseModalOpen}
          onClose={() => setIsPurchaseModalOpen(false)}
          title="Catat Faktur Kulakan Baru"
          maxWidth="lg"
        >
          <form onSubmit={handleSavePurchase} className="space-y-3.5 text-gray-900 dark:text-slate-100">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                  Tanggal Faktur
                </label>
                <input
                  type="date"
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  className={inputClass}
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                  Pemasok
                </label>
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value ? parseInt(e.target.value) : '')}
                  className={inputClass}
                >
                  <option value="">-- Pemasok Umum / Pasar --</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                  No. Faktur (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Otomatis jika kosong"
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="border border-gray-200 dark:border-slate-800 rounded-xl p-3 bg-gray-50 dark:bg-slate-950 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-700 dark:text-slate-300">
                  Daftar Barang Diterima
                </span>
                <button
                  type="button"
                  onClick={handleAddItemRow}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  + Tambah Baris
                </button>
              </div>

              <div className="space-y-2">
                {items.map((row, idx) => (
                  <div key={idx} className="flex flex-col sm:flex-row items-center gap-2 bg-white dark:bg-slate-900 p-2 rounded-lg border border-gray-200 dark:border-slate-800">
                    <div className="flex-1 w-full">
                      <select
                        value={row.product_id}
                        onChange={(e) => handleProductChange(idx, parseInt(e.target.value))}
                        className="w-full h-9 bg-white dark:bg-slate-950 border border-gray-300 dark:border-slate-700 rounded-md px-2 text-xs text-gray-900 dark:text-slate-100"
                      >
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.unit}) &bull; Stok: {p.current_stock}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="w-full sm:w-20">
                      <input
                        type="number"
                        min="0.1"
                        step="any"
                        placeholder="Qty"
                        value={row.quantity}
                        onChange={(e) => {
                          const updated = [...items];
                          updated[idx].quantity = parseFloat(e.target.value) || 0;
                          setItems(updated);
                        }}
                        className="w-full h-9 bg-white dark:bg-slate-950 border border-gray-300 dark:border-slate-700 rounded-md px-2 text-xs text-right tabular-nums"
                      />
                    </div>

                    <div className="w-full sm:w-28">
                      <input
                        type="number"
                        min="0"
                        placeholder="Harga Modal"
                        value={row.cost_price}
                        onChange={(e) => {
                          const updated = [...items];
                          updated[idx].cost_price = parseInt(e.target.value) || 0;
                          setItems(updated);
                        }}
                        className="w-full h-9 bg-white dark:bg-slate-950 border border-gray-300 dark:border-slate-700 rounded-md px-2 text-xs text-right tabular-nums"
                      />
                    </div>

                    <div className="w-full sm:w-24 text-right text-xs font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {formatRupiah(row.quantity * row.cost_price)}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveItemRow(idx)}
                      disabled={items.length <= 1}
                      className="p-1.5 rounded text-gray-400 hover:text-rose-600 disabled:opacity-20 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex justify-between items-center pt-2 border-t border-gray-200 dark:border-slate-800 text-sm">
                <span className="text-gray-600 dark:text-slate-400">Total Faktur</span>
                <span className="text-base font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {formatRupiah(calculateTotal())}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                  Dibayar Tunai (Rp)
                </label>
                <input
                  type="number"
                  min="0"
                  max={calculateTotal()}
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(parseInt(e.target.value) || 0)}
                  className={`${inputClass} tabular-nums`}
                />
                <button
                  type="button"
                  onClick={() => setPaidAmount(calculateTotal())}
                  className="text-xs text-emerald-700 dark:text-emerald-400 font-medium mt-1 cursor-pointer hover:underline"
                >
                  Bayar Lunas Penuh
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                  Sisa Utang Tempo
                </label>
                <div className="h-10 bg-gray-50 dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-lg px-3 flex items-center text-sm font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                  {formatRupiah(Math.max(0, calculateTotal() - paidAmount))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Catatan (Opsional)
              </label>
              <input
                type="text"
                placeholder="Contoh: Pasokan sembako mingguan"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-gray-200 dark:border-slate-800">
              <Button variant="secondary" size="sm" onClick={() => setIsPurchaseModalOpen(false)}>
                Batal
              </Button>
              <Button variant="primary" size="sm" type="submit" isLoading={submitting}>
                Simpan Faktur
              </Button>
            </div>
          </form>
        </Modal>

        {/* Modal Tambah Pemasok */}
        <Modal
          isOpen={isSupplierModalOpen}
          onClose={() => setIsSupplierModalOpen(false)}
          title="Tambah Pemasok / Distributor"
          maxWidth="sm"
        >
          <form onSubmit={handleSaveSupplier} className="space-y-3 text-gray-900 dark:text-slate-100">
            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Nama Pemasok
              </label>
              <input
                type="text"
                placeholder="Contoh: Agen Sembako Sumber Makmur"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                className={inputClass}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Nomor Telepon
              </label>
              <input
                type="text"
                placeholder="08123456789"
                value={supplierPhone}
                onChange={(e) => setSupplierPhone(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Alamat / Keterangan
              </label>
              <textarea
                placeholder="Pasar Induk Blok B"
                rows={2}
                value={supplierAddress}
                onChange={(e) => setSupplierAddress(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg p-2.5 text-sm text-gray-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-gray-200 dark:border-slate-800">
              <Button variant="secondary" size="sm" onClick={() => setIsSupplierModalOpen(false)}>
                Batal
              </Button>
              <Button variant="primary" size="sm" type="submit">
                Simpan Pemasok
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    </OwnerLayout>
  );
}
