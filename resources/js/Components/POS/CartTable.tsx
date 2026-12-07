import React, { useState } from 'react';
import { CartItem, Customer } from '@/types/pos';
import { formatRupiah } from '@/Utils/format';
import { sound } from '@/Utils/sound';
import { Button } from '@/Components/UI/Button';
import { Badge } from '@/Components/UI/Badge';
import {
  ShoppingBag,
  Trash2,
  Plus,
  Minus,
  Pause,
  ArrowRight,
  User,
  Receipt,
  ChevronDown,
  Package,
} from 'lucide-react';

export interface CartTableProps {
  items: CartItem[];
  customers?: Customer[];
  selectedCustomerId?: number | null;
  onSelectCustomer?: (customerId: number | null) => void;
  onUpdateQuantity: (cartId: string, newQty: number) => void;
  onRemoveItem: (cartId: string) => void;
  onClearCart: () => void;
  onHoldCart?: () => void;
  onCheckout: () => void;
}

export const CartTable: React.FC<CartTableProps> = ({
  items,
  customers = [],
  selectedCustomerId = null,
  onSelectCustomer,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onHoldCart,
  onCheckout,
}) => {
  const [isCustomerDropdownOpen, setIsCustomerDropdownOpen] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');

  const totalItemsCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0);
  const totalDiscount = items.reduce(
    (sum, item) => sum + (item.discount_amount || 0) * item.quantity,
    0
  );
  const grandTotal = subtotal;

  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId) || null;

  const filteredCustomers = customers.filter((c) => {
    if (!customerSearch.trim()) return true;
    const q = customerSearch.toLowerCase();
    return c.name.toLowerCase().includes(q) || (c.phone && c.phone.includes(q));
  });

  return (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-slate-800 shadow-sm overflow-hidden text-gray-900 dark:text-slate-100">
      {/* Header Keranjang */}
      <div className="px-3.5 py-3 border-b border-gray-200 dark:border-slate-800 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold text-gray-900 dark:text-slate-100">
                Daftar Belanja
              </span>
              <Badge variant="neutral">{totalItemsCount} item</Badge>
            </div>
          </div>

          {items.length > 0 && (
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                if (window.confirm('Kosongkan semua barang dari keranjang belanja?')) {
                  onClearCart();
                }
              }}
              className="text-xs font-medium text-rose-600 hover:text-rose-700 dark:text-rose-400 px-2 py-1 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Kosongkan</span>
            </button>
          )}
        </div>

        {/* Pilih Pelanggan */}
        {onSelectCustomer && (
          <div className="mt-2.5 relative">
            <button
              type="button"
              onClick={() => setIsCustomerDropdownOpen(!isCustomerDropdownOpen)}
              className="w-full h-9 px-2.5 bg-gray-50 dark:bg-slate-950 border border-gray-200 dark:border-slate-700 hover:border-gray-300 rounded-lg flex items-center justify-between text-xs transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-1.5 truncate">
                <User className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="font-medium text-gray-800 dark:text-slate-200 truncate">
                  {selectedCustomer ? selectedCustomer.name : 'Pembeli Umum'}
                </span>
                {selectedCustomer && (
                  <span className="text-xs text-amber-700 dark:text-amber-400 tabular-nums">
                    (Sisa bon: {formatRupiah(selectedCustomer.max_receivable_limit - selectedCustomer.current_receivable)})
                  </span>
                )}
              </div>
              <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />
            </button>

            {isCustomerDropdownOpen && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl shadow-lg p-2 z-50 text-xs space-y-1.5">
                <input
                  type="text"
                  placeholder="Cari nama atau nomor HP..."
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  className="w-full h-8 px-2.5 bg-gray-50 dark:bg-slate-950 border border-gray-200 dark:border-slate-700 rounded-lg text-xs text-gray-900 dark:text-slate-100 placeholder-gray-400 focus:outline-none focus:border-emerald-600"
                  autoFocus
                />
                <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCustomer(null);
                      setIsCustomerDropdownOpen(false);
                      setCustomerSearch('');
                    }}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors cursor-pointer flex items-center justify-between ${
                      selectedCustomerId === null
                        ? 'bg-emerald-600 text-white font-medium'
                        : 'text-gray-700 dark:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>Pembeli Umum (Tanpa Akun)</span>
                  </button>

                  {filteredCustomers.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        onSelectCustomer(c.id);
                        setIsCustomerDropdownOpen(false);
                        setCustomerSearch('');
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors cursor-pointer flex items-center justify-between ${
                        selectedCustomerId === c.id
                          ? 'bg-emerald-600 text-white font-medium'
                          : 'text-gray-700 dark:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="truncate">
                        <span className="font-medium block truncate">{c.name}</span>
                        <span className={`text-xs ${selectedCustomerId === c.id ? 'text-emerald-100' : 'text-gray-500 dark:text-slate-400'}`}>
                          {c.phone || 'Tanpa No. HP'} &bull; {c.points} Poin
                        </span>
                      </div>
                      <span className={`text-xs tabular-nums shrink-0 ml-2 ${selectedCustomerId === c.id ? 'text-white' : 'text-amber-600 dark:text-amber-400'}`}>
                        {formatRupiah(c.max_receivable_limit - c.current_receivable)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Daftar Item */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2.5 divide-y divide-gray-100 dark:divide-slate-800">
        {items.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center p-6 text-center text-gray-500 dark:text-slate-400">
            <div className="w-12 h-12 mb-2.5 rounded-xl bg-gray-100 dark:bg-slate-800 flex items-center justify-center text-gray-400">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-gray-700 dark:text-slate-200">Keranjang masih kosong</p>
            <p className="text-xs text-gray-500 dark:text-slate-400 mt-1 max-w-[210px]">
              Pilih barang di daftar atau scan barcode untuk menambahkannya ke sini.
            </p>
          </div>
        ) : (
          items.map((item) => (
            <div key={item.cart_id} className="pt-2.5 first:pt-0">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 flex-1 min-w-0">
                  {item.image_url ? (
                    <img
                      src={item.image_url}
                      alt={item.name}
                      className="w-9 h-9 rounded-lg object-cover border border-gray-200 dark:border-slate-700 shrink-0 bg-gray-100 dark:bg-slate-800"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-lg bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 flex items-center justify-center text-gray-400 shrink-0">
                      <Package className="w-4 h-4" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-semibold text-gray-900 dark:text-slate-100 leading-snug truncate">
                      {item.name}
                    </h4>
                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                      <span className="text-xs text-gray-500 dark:text-slate-400 tabular-nums">
                        {formatRupiah(item.unit_price)} / {item.unit}
                      </span>

                      {item.is_wholesale_applied && (
                        <Badge variant="info">Harga Grosir</Badge>
                      )}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-sm font-bold text-gray-900 dark:text-slate-100 tabular-nums block">
                    {formatRupiah(item.subtotal)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      onRemoveItem(item.cart_id);
                    }}
                    className="text-xs text-rose-600 hover:text-rose-700 dark:text-rose-400 pt-0.5 cursor-pointer inline-flex items-center gap-0.5"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Hapus</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between mt-2">
                <span className="text-xs text-gray-500 dark:text-slate-400">
                  Stok tersedia: {item.current_stock} {item.unit}
                </span>

                <div className="flex items-center gap-1 bg-gray-100 dark:bg-slate-800 p-0.5 rounded-lg border border-gray-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      onUpdateQuantity(item.cart_id, item.quantity - 1);
                    }}
                    className="w-7 h-7 rounded-md bg-white dark:bg-slate-900 hover:bg-gray-50 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
                    aria-label="Kurangi jumlah"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>

                  <input
                    type="number"
                    min="1"
                    max={item.current_stock}
                    value={item.quantity}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (!isNaN(val)) onUpdateQuantity(item.cart_id, val);
                    }}
                    className="w-10 h-7 text-center text-xs font-semibold text-gray-900 dark:text-slate-100 bg-transparent border-0 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />

                  <button
                    type="button"
                    disabled={item.quantity >= item.current_stock}
                    onClick={() => {
                      sound.playClick();
                      onUpdateQuantity(item.cart_id, item.quantity + 1);
                    }}
                    className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
                      item.quantity >= item.current_stock
                        ? 'text-gray-400 dark:text-slate-600 cursor-not-allowed'
                        : 'bg-white dark:bg-slate-900 hover:bg-gray-50 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 cursor-pointer'
                    }`}
                    aria-label="Tambah jumlah"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Ringkasan & Tombol Bayar */}
      <div className="p-3.5 bg-gray-50 dark:bg-slate-950/60 border-t border-gray-200 dark:border-slate-800 shrink-0 space-y-2.5">
        <div className="space-y-1 text-xs">
          <div className="flex justify-between text-gray-600 dark:text-slate-400">
            <span>Subtotal ({totalItemsCount} item)</span>
            <span className="font-medium text-gray-900 dark:text-slate-200 tabular-nums">
              {formatRupiah(subtotal)}
            </span>
          </div>

          {totalDiscount > 0 && (
            <div className="flex justify-between text-rose-600 dark:text-rose-400 font-medium">
              <span>Potongan Diskon</span>
              <span className="tabular-nums">-{formatRupiah(totalDiscount)}</span>
            </div>
          )}

          <div className="pt-2 border-t border-gray-200 dark:border-slate-800 flex justify-between items-baseline">
            <span className="text-sm font-semibold text-gray-700 dark:text-slate-200">
              Total Bayar
            </span>
            <span className="text-xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {formatRupiah(grandTotal)}
            </span>
          </div>
        </div>

        <div className="flex gap-2 pt-0.5">
          {onHoldCart && (
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                sound.playClick();
                onHoldCart();
              }}
              disabled={items.length === 0}
              className="h-11 px-3 text-xs shrink-0"
              title="Simpan antrean sementara (F3)"
            >
              <Pause className="w-4 h-4" />
              <span className="hidden xl:inline">Tahan</span>
            </Button>
          )}

          <button
            type="button"
            disabled={items.length === 0}
            onClick={() => {
              sound.playClick();
              onCheckout();
            }}
            className={`flex-1 h-11 px-4 rounded-xl font-semibold text-sm flex items-center justify-between transition-colors select-none ${
              items.length === 0
                ? 'bg-gray-200 dark:bg-slate-800 text-gray-400 dark:text-slate-500 cursor-not-allowed'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm cursor-pointer'
            }`}
          >
            <span>Bayar (F8)</span>
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <span>{formatRupiah(grandTotal)}</span>
              <ArrowRight className="w-4 h-4" />
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
