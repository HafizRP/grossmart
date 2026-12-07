import React, { useState } from 'react';
import { CartItem, Customer } from '@/types/pos';
import { formatRupiah } from '@/Utils/format';
import { sound } from '@/Utils/sound';
import { CartTable } from '@/Components/POS/CartTable';
import { ShoppingBag, ChevronUp, X } from 'lucide-react';

export interface MobileCartDrawerProps {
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

export const MobileCartDrawer: React.FC<MobileCartDrawerProps> = ({
  items,
  customers,
  selectedCustomerId,
  onSelectCustomer,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onHoldCart,
  onCheckout,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);

  const totalItemsCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const grandTotal = items.reduce((sum, item) => sum + item.subtotal, 0);

  if (items.length === 0) return null;

  return (
    <>
      <div className="fixed bottom-16 left-3 right-3 z-30 lg:hidden">
        <button
          type="button"
          onClick={() => {
            sound.playClick();
            setIsOpen(true);
          }}
          className="w-full h-14 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-lg px-4 py-2 flex items-center justify-between cursor-pointer select-none"
        >
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-8 h-8 rounded-lg bg-emerald-700 flex items-center justify-center">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <span className="absolute -top-1.5 -right-1.5 bg-white text-emerald-700 font-bold text-xs px-1.5 rounded-full tabular-nums">
                {totalItemsCount}
              </span>
            </div>
            <div className="text-left">
              <span className="text-xs text-emerald-100 block leading-tight">
                Keranjang Belanja
              </span>
              <span className="text-sm font-bold block leading-tight tabular-nums">
                {formatRupiah(grandTotal)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 font-semibold text-xs px-2.5 py-1.5 rounded-lg bg-emerald-700">
            <span>Lihat</span>
            <ChevronUp className="w-4 h-4" />
          </div>
        </button>
      </div>

      {isOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end">
          <div
            className="fixed inset-0 bg-black/45 transition-opacity"
            onClick={() => {
              sound.playClick();
              setIsOpen(false);
            }}
          />

          <div className="relative bg-white dark:bg-slate-900 rounded-t-2xl border-t border-gray-200 dark:border-slate-800 shadow-2xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-semibold text-gray-900 dark:text-slate-100">
                  Daftar Belanja
                </h3>
              </div>

              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setIsOpen(false);
                }}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Tutup Keranjang"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-hidden p-2">
              <CartTable
                items={items}
                customers={customers}
                selectedCustomerId={selectedCustomerId}
                onSelectCustomer={onSelectCustomer}
                onUpdateQuantity={onUpdateQuantity}
                onRemoveItem={onRemoveItem}
                onClearCart={onClearCart}
                onHoldCart={() => {
                  setIsOpen(false);
                  if (onHoldCart) onHoldCart();
                }}
                onCheckout={() => {
                  setIsOpen(false);
                  onCheckout();
                }}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default MobileCartDrawer;
