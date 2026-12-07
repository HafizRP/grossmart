import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { router } from '@inertiajs/react';
import axios, { AxiosError } from 'axios';
import { PosLayout } from '@/Layouts/PosLayout';
import { ProductGrid, Category } from '@/Components/POS/ProductGrid';
import { CartTable } from '@/Components/POS/CartTable';
import { MobileCartDrawer } from '@/Components/POS/MobileCartDrawer';
import { PaymentDialog } from '@/Components/POS/PaymentDialog';
import { ThermalReceipt } from '@/Components/POS/ThermalReceipt';
import { HeldCartsModal } from '@/Components/POS/HeldCartsModal';
import { CameraScannerModal } from '@/Components/POS/CameraScannerModal';
import { Modal } from '@/Components/UI/Modal';
import { Button } from '@/Components/UI/Button';
import { useToast } from '@/Components/UI/Toast';
import { Product, CartItem, Customer, HeldCart, PaymentData, ReceiptData } from '@/types/pos';
import { formatRupiah } from '@/Utils/format';
import { sound } from '@/Utils/sound';
import { ShieldAlert, Check } from 'lucide-react';

export interface PosIndexProps {
  products: Product[];
  categories: Category[];
  customers: Customer[];
  owners?: Array<{ id: number; name: string }>;
  shift: {
    id: number;
    cashier_name: string;
    start_time: string;
  };
  store: {
    name: string;
    address: string;
    phone: string;
    receipt_footer: string;
  };
}

export const PosIndex: React.FC<PosIndexProps> = ({
  products = [],
  categories = [],
  customers = [],
  owners = [],
  shift,
  store,
}) => {
  const toast = useToast();

  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [heldCarts, setHeldCarts] = useState<HeldCart[]>([]);
  const [activeCustomerId, setActiveCustomerId] = useState<number | null>(null);
  const [isPaymentOpen, setIsPaymentOpen] = useState<boolean>(false);
  const [isReceiptOpen, setIsReceiptOpen] = useState<boolean>(false);
  const [isHeldCartsOpen, setIsHeldCartsOpen] = useState<boolean>(false);
  const [isCameraOpen, setIsCameraOpen] = useState<boolean>(false);
  const [isHelpOpen, setIsHelpOpen] = useState<boolean>(false);
  const [isCashDropOpen, setIsCashDropOpen] = useState<boolean>(false);

  const [isProcessingCheckout, setIsProcessingCheckout] = useState<boolean>(false);
  const [latestReceipt, setLatestReceipt] = useState<ReceiptData | null>(null);

  const [cashDropAmount, setCashDropAmount] = useState<number>(0);
  const [cashDropNotes, setCashDropNotes] = useState<string>('');
  const [cashDropReceivedBy, setCashDropReceivedBy] = useState<number>(owners[0]?.id || 1);

  const handleAddToCart = useCallback((product: Product) => {
    setCartItems((prevItems) => {
      const existingIdx = prevItems.findIndex((it) => it.product_id === product.id);

      if (existingIdx !== -1) {
        const item = prevItems[existingIdx];
        const nextQty = item.quantity + 1;

        if (nextQty > product.current_stock) {
          toast.warning(`Stok ${product.name} tersisa ${product.current_stock} ${product.unit}`);
          sound.playError();
          return prevItems;
        }

        const applyWholesale = Boolean(
          product.wholesale_price &&
          product.wholesale_min_qty &&
          nextQty >= product.wholesale_min_qty
        );

        const unitPrice = applyWholesale && product.wholesale_price
          ? product.wholesale_price
          : product.selling_price;

        const updated = [...prevItems];
        updated[existingIdx] = {
          ...item,
          quantity: nextQty,
          unit_price: unitPrice,
          is_wholesale_applied: applyWholesale,
          subtotal: nextQty * unitPrice - (item.discount_amount * nextQty),
        };
        return updated;
      }

      if (product.current_stock <= 0) {
        toast.error(`Stok ${product.name} habis`);
        sound.playError();
        return prevItems;
      }

      const applyWholesale = Boolean(
        product.wholesale_price &&
        product.wholesale_min_qty &&
        1 >= product.wholesale_min_qty
      );

      const unitPrice = applyWholesale && product.wholesale_price
        ? product.wholesale_price
        : product.selling_price;

      const newItem: CartItem = {
        cart_id: `cart-${product.id}-${Date.now()}`,
        product_id: product.id,
        name: product.name,
        barcode: product.barcode,
        unit: product.unit,
        image_url: product.image_url,
        unit_price: unitPrice,
        regular_price: product.selling_price,
        wholesale_price: product.wholesale_price,
        wholesale_min_qty: product.wholesale_min_qty,
        is_wholesale_applied: applyWholesale,
        quantity: 1,
        discount_amount: 0,
        subtotal: unitPrice,
        current_stock: product.current_stock,
      };

      return [...prevItems, newItem];
    });
  }, [toast]);

  const handleUpdateQuantity = (cartId: string, newQty: number) => {
    setCartItems((prevItems) => {
      if (newQty <= 0) {
        return prevItems.filter((it) => it.cart_id !== cartId);
      }

      return prevItems.map((item) => {
        if (item.cart_id !== cartId) return item;

        if (newQty > item.current_stock) {
          toast.warning(`Stok tersisa hanya ${item.current_stock} ${item.unit}`);
          sound.playError();
          return item;
        }

        const applyWholesale = Boolean(
          item.wholesale_price &&
          item.wholesale_min_qty &&
          newQty >= item.wholesale_min_qty
        );

        const unitPrice = applyWholesale && item.wholesale_price
          ? item.wholesale_price
          : item.regular_price;

        return {
          ...item,
          quantity: newQty,
          unit_price: unitPrice,
          is_wholesale_applied: applyWholesale,
          subtotal: newQty * unitPrice - (item.discount_amount * newQty),
        };
      });
    });
  };

  const handleRemoveItem = (cartId: string) => {
    setCartItems((prev) => prev.filter((it) => it.cart_id !== cartId));
  };

  const handleClearCart = () => {
    if (cartItems.length === 0) return;
    setCartItems([]);
    setActiveCustomerId(null);
  };

  useEffect(() => {
    let buffer = '';
    let lastKeyTime = Date.now();

    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      const isInput =
        activeEl instanceof HTMLInputElement ||
        activeEl instanceof HTMLTextAreaElement ||
        activeEl instanceof HTMLSelectElement;

      if (e.key === 'F1') {
        e.preventDefault();
        sound.playClick();
        setIsHelpOpen((prev) => !prev);
        return;
      }
      if (e.key === 'F2') {
        e.preventDefault();
        sound.playClick();
        setIsCameraOpen(true);
        return;
      }
      if (e.key === 'F3') {
        e.preventDefault();
        sound.playClick();
        setIsHeldCartsOpen((prev) => !prev);
        return;
      }
      if (e.key === 'F8') {
        e.preventDefault();
        if (cartItems.length > 0) {
          sound.playChime();
          setIsPaymentOpen(true);
        } else {
          toast.warning('Keranjang belanja masih kosong');
          sound.playError();
        }
        return;
      }

      const currentTime = Date.now();
      if (currentTime - lastKeyTime > 100) {
        buffer = '';
      }
      lastKeyTime = currentTime;

      if (e.key === 'Enter') {
        if (buffer.length >= 3 && !isInput) {
          e.preventDefault();
          const scannedCode = buffer.trim();
          buffer = '';

          const found = products.find(
            (p) =>
              (p.barcode && p.barcode === scannedCode) ||
              (p.sku ? p.sku.toLowerCase() === scannedCode.toLowerCase() : false)
          );

          if (found) {
            handleAddToCart(found);
            sound.playBeep();
            toast.success(`+ ${found.name} masuk keranjang`);
          } else {
            sound.playError();
            toast.error(`Barang dengan barcode [${scannedCode}] tidak ditemukan`);
          }
        }
        buffer = '';
      } else if (e.key.length === 1) {
        buffer += e.key;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [products, cartItems.length, handleAddToCart, toast]);

  const handleHoldCurrentCart = (note: string) => {
    if (cartItems.length === 0) return;

    const grandTotal = cartItems.reduce((sum, it) => sum + it.subtotal, 0);
    const newHeld: HeldCart = {
      id: `held-${Date.now()}`,
      note,
      held_at: new Date().toISOString(),
      items: [...cartItems],
      total_items: cartItems.reduce((sum, it) => sum + it.quantity, 0),
      grand_total: grandTotal,
    };

    setHeldCarts((prev) => [newHeld, ...prev]);
    setCartItems([]);
    toast.success(`Keranjang (${note}) berhasil disimpan`);
  };

  const handleRestoreCart = (held: HeldCart) => {
    if (cartItems.length > 0) {
      if (!window.confirm('Keranjang aktif saat ini terisi. Timpa dengan antrean tersimpan?')) {
        return;
      }
    }
    setCartItems(held.items);
    setHeldCarts((prev) => prev.filter((h) => h.id !== held.id));
    toast.success(`Keranjang (${held.note}) dipanggil`);
  };

  const handleProcessPayment = (payment: PaymentData) => {
    setIsProcessingCheckout(true);

    const subtotal = cartItems.reduce((sum, it) => sum + it.subtotal, 0);
    const discountTotal = cartItems.reduce(
      (sum, it) => sum + (it.discount_amount || 0) * it.quantity,
      0
    );

    const payments = [
      { method: 'CASH', amount: payment.cash_amount },
      { method: 'TRANSFER', amount: payment.transfer_amount, ref: payment.transfer_reference_number || 'QRIS' },
      { method: 'TEMPO', amount: payment.receivable_amount },
    ].filter((p) => p.amount > 0);

    // Harga dihitung ulang server; client hanya kirim produk, qty, satuan.
    const payload = {
      customer_id: payment.customer_id,
      discount: 0,
      points_redeemed: payment.points_redeemed || 0,
      rounding_amount: payment.rounding_amount || 0,
      cash_received: payment.cash_given > 0 ? payment.cash_given : undefined,
      tempo_due_date: payment.receivable_due_date,
      items: cartItems.map((item) => ({
        product_id: item.product_id,
        unit_name: item.unit,
        quantity: item.quantity,
        discount: (item.discount_amount || 0) * item.quantity,
      })),
      payments: payments.map((p) => ({
        payment_method: p.method,
        amount: p.amount,
        payment_reference: p.ref ?? null,
      })),
    };

    axios
      .post<{ invoice_number: string }>('/pos/checkout', payload)
      .then(({ data }) => {
        setIsPaymentOpen(false);
        sound.playChime();

        setLatestReceipt({
          invoice_number: data.invoice_number,
          transaction_date: new Date().toISOString(),
          cashier_name: shift?.cashier_name || 'Kasir',
          customer_name: payment.customer_name,
          customer_phone: customers.find((c) => c.id === payment.customer_id)?.phone || undefined,
          store_name: store.name,
          store_address: store.address,
          store_phone: store.phone,
          receipt_footer_text: store.receipt_footer,
          items: cartItems.map((it) => ({
            name: it.name,
            quantity: it.quantity,
            unit: it.unit,
            unit_price: it.unit_price,
            discount_amount: it.discount_amount * it.quantity,
            subtotal: it.subtotal,
          })),
          subtotal,
          discount_total: discountTotal,
          points_discount: payment.points_discount_value || 0,
          rounding_amount: payment.rounding_amount || 0,
          grand_total: subtotal - (payment.points_discount_value || 0) + (payment.rounding_amount || 0),
          payment_method: payment.payment_method,
          cash_paid: payment.cash_amount,
          transfer_paid: payment.transfer_amount,
          receivable_paid: payment.receivable_amount,
          change_returned: payment.change_due,
        });
        setIsReceiptOpen(true);
        setCartItems([]);
        setActiveCustomerId(null);
        toast.success('Transaksi berhasil! Struk siap dicetak.');
      })
      .catch((err: AxiosError<{ message?: string; errors?: Record<string, string[]> }>) => {
        sound.playError();
        const first = Object.values(err.response?.data?.errors ?? {})[0]?.[0];
        toast.error(first || err.response?.data?.message || 'Gagal memproses transaksi kasir');
      })
      .finally(() => setIsProcessingCheckout(false));
  };

  const handleCashDropSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (cashDropAmount < 1000) {
      toast.warning('Nominal setoran brankas minimal Rp 1.000');
      return;
    }

    sound.playChime();
    router.post('/pos/cash-drops', {
      amount: cashDropAmount,
      received_by: cashDropReceivedBy || (owners[0]?.id || 1),
      notes: cashDropNotes.trim() || null,
    }, {
      onSuccess: () => {
        setIsCashDropOpen(false);
        setCashDropAmount(0);
        setCashDropNotes('');
        toast.success(`Setoran brankas ${formatRupiah(cashDropAmount)} dicatat`);
      },
      onError: (errors) => {
        sound.playError();
        const errFirst = Object.values(errors)[0];
        toast.error(typeof errFirst === 'string' ? errFirst : 'Gagal mencatat setoran');
      },
    });
  };

  const grandTotal = useMemo(() => {
    return cartItems.reduce((sum, it) => sum + it.subtotal, 0);
  }, [cartItems]);

  return (
    <PosLayout
      title="Kasir Penjualan"
      cashierName={shift?.cashier_name}
      shiftStartTime={shift?.start_time}
      onOpenCashDrop={() => setIsCashDropOpen(true)}
      onCloseShift={() => router.visit('/pos/shifts/close')}
    >
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <div className="flex-1 min-h-0 flex gap-3 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
            <ProductGrid
              products={products}
              categories={categories}
              cartItems={cartItems}
              onAddToCart={handleAddToCart}
              onOpenScanner={() => setIsCameraOpen(true)}
            />
          </div>

          <div className="hidden lg:flex w-80 xl:w-96 shrink-0 flex-col h-full min-h-0 overflow-hidden">
            <CartTable
              items={cartItems}
              customers={customers}
              selectedCustomerId={activeCustomerId}
              onSelectCustomer={setActiveCustomerId}
              onUpdateQuantity={handleUpdateQuantity}
              onRemoveItem={handleRemoveItem}
              onClearCart={handleClearCart}
              onHoldCart={() => setIsHeldCartsOpen(true)}
              onCheckout={() => setIsPaymentOpen(true)}
            />
          </div>
        </div>

        {/* Bilah Pintasan Keyboard */}
        <div className="hidden md:flex items-center justify-between px-3 py-1.5 mt-2 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl text-xs text-gray-500 dark:text-slate-400 select-none shrink-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsHelpOpen(true)}
              className="flex items-center gap-1 hover:text-gray-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
            >
              <kbd className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-xs text-gray-700 dark:text-slate-300">F1</kbd>
              <span>Bantuan</span>
            </button>

            <button
              type="button"
              onClick={() => setIsCameraOpen(true)}
              className="flex items-center gap-1 hover:text-gray-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
            >
              <kbd className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-xs text-gray-700 dark:text-slate-300">F2</kbd>
              <span>Scan Barcode</span>
            </button>

            <button
              type="button"
              onClick={() => setIsHeldCartsOpen(true)}
              className="flex items-center gap-1 hover:text-gray-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
            >
              <kbd className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-xs text-gray-700 dark:text-slate-300">F3</kbd>
              <span>Simpan Antrean ({heldCarts.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (cartItems.length > 0) setIsPaymentOpen(true);
                else toast.warning('Keranjang belanja masih kosong');
              }}
              className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 transition-colors cursor-pointer font-medium"
            >
              <kbd className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300">F8</kbd>
              <span>Bayar</span>
            </button>
          </div>

          <span className="text-xs text-gray-400 dark:text-slate-500">
            {store?.name || 'Grossmart'}
          </span>
        </div>
      </div>

      <MobileCartDrawer
        items={cartItems}
        customers={customers}
        selectedCustomerId={activeCustomerId}
        onSelectCustomer={setActiveCustomerId}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
        onHoldCart={() => setIsHeldCartsOpen(true)}
        onCheckout={() => setIsPaymentOpen(true)}
      />

      <PaymentDialog
        isOpen={isPaymentOpen}
        onClose={() => setIsPaymentOpen(false)}
        grandTotal={grandTotal}
        customers={customers}
        activeCustomerId={activeCustomerId}
        onProcessPayment={handleProcessPayment}
        isProcessing={isProcessingCheckout}
      />

      {latestReceipt && (
        <ThermalReceipt
          isOpen={isReceiptOpen}
          onClose={() => setIsReceiptOpen(false)}
          receiptData={latestReceipt}
          onNewTransaction={() => {
            setLatestReceipt(null);
            setIsReceiptOpen(false);
          }}
        />
      )}

      <HeldCartsModal
        isOpen={isHeldCartsOpen}
        onClose={() => setIsHeldCartsOpen(false)}
        heldCarts={heldCarts}
        currentItems={cartItems}
        onHoldCurrentCart={handleHoldCurrentCart}
        onRestoreCart={handleRestoreCart}
        onDeleteHeldCart={(id) => setHeldCarts((prev) => prev.filter((h) => h.id !== id))}
      />

      <CameraScannerModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onScanSuccess={(code) => {
          const found = products.find(
            (p) =>
              (p.barcode && p.barcode === code) ||
              (p.sku ? p.sku.toLowerCase() === code.toLowerCase() : false)
          );
          if (found) {
            handleAddToCart(found);
            toast.success(`+ ${found.name} masuk keranjang`);
          } else {
            toast.error(`Barang dengan barcode [${code}] tidak ditemukan`);
          }
        }}
      />

      <Modal
        isOpen={isCashDropOpen}
        onClose={() => setIsCashDropOpen(false)}
        title="Setor Uang ke Brankas"
        maxWidth="md"
        footer={
          <div className="flex gap-2 w-full justify-end">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setIsCashDropOpen(false)}
            >
              Batal
            </Button>
            <Button
              variant="primary"
              size="sm"
              soundFeedback="chime"
              onClick={handleCashDropSubmit}
              disabled={cashDropAmount <= 0}
            >
              <Check className="w-3.5 h-3.5" />
              <span>Simpan Setoran</span>
            </Button>
          </div>
        }
      >
        <form onSubmit={handleCashDropSubmit} className="space-y-3.5 text-gray-900 dark:text-slate-100">
          <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs text-emerald-800 dark:text-emerald-300 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <span>Setorkan uang laci secara berkala ke brankas pemilik agar tidak menumpuk di kasir.</span>
          </div>

          <div>
            <label htmlFor="cash-drop-amount-input" className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
              Nominal Setoran
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-sm font-medium text-gray-500 select-none">
                Rp
              </span>
              <input
                id="cash-drop-amount-input"
                type="number"
                min="10000"
                step="5000"
                value={cashDropAmount || ''}
                onChange={(e) => setCashDropAmount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                placeholder="0"
                className="w-full h-11 pl-10 pr-3 text-lg font-bold bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg text-gray-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none tabular-nums"
              />
            </div>

            <div className="grid grid-cols-4 gap-1.5 mt-2">
              {[100000, 200000, 500000, 1000000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setCashDropAmount(amt);
                  }}
                  className="py-1.5 px-1.5 bg-gray-50 dark:bg-slate-800 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-lg text-xs font-medium text-gray-700 dark:text-slate-200 border border-gray-200 dark:border-slate-700 transition-colors cursor-pointer tabular-nums"
                >
                  {formatRupiah(amt)}
                </button>
              ))}
            </div>
          </div>

          {owners.length > 0 && (
            <div>
              <label htmlFor="cash-drop-receiver" className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Diserahkan Kepada
              </label>
              <select
                id="cash-drop-receiver"
                value={cashDropReceivedBy}
                onChange={(e) => setCashDropReceivedBy(parseInt(e.target.value, 10))}
                className="w-full h-10 px-3 text-sm bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg text-gray-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
              >
                {owners.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="cash-drop-notes-input" className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
              Keterangan (Opsional)
            </label>
            <input
              id="cash-drop-notes-input"
              type="text"
              value={cashDropNotes}
              onChange={(e) => setCashDropNotes(e.target.value)}
              placeholder="Contoh: Titip ke brankas sore"
              className="w-full h-10 px-3 text-sm bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg text-gray-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
            />
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
        title="Pintasan Keyboard"
        maxWidth="sm"
      >
        <div className="space-y-2 text-gray-900 dark:text-slate-100">
          {[
            { key: 'F1', label: 'Bantuan Pintasan' },
            { key: 'F2', label: 'Buka Scan Kamera' },
            { key: 'F3', label: 'Simpan / Panggil Antrean' },
            { key: 'F8', label: 'Buka Jendela Pembayaran' },
            { key: 'Esc', label: 'Tutup Dialog' },
          ].map((item) => (
            <div
              key={item.key}
              className="flex justify-between items-center p-2.5 bg-gray-50 dark:bg-slate-950 rounded-xl border border-gray-200 dark:border-slate-800"
            >
              <span className="text-xs font-medium text-gray-700 dark:text-slate-300">{item.label}</span>
              <kbd className="px-2 py-0.5 bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-700 text-gray-800 dark:text-slate-200 rounded-md text-xs font-semibold">
                {item.key}
              </kbd>
            </div>
          ))}
        </div>
      </Modal>
    </PosLayout>
  );
};

export default PosIndex;
