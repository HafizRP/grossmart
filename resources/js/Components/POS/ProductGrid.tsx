import React, { useState, useMemo } from 'react';
import { Product, CartItem } from '@/types/pos';
import { formatRupiah } from '@/Utils/format';
import { sound } from '@/Utils/sound';
import { Badge } from '@/Components/UI/Badge';
import {
  Layers,
  Wheat,
  Coffee,
  Cookie,
  Sparkles,
  Cigarette,
  UtensilsCrossed,
  Pill,
  Package,
  Search,
  Scan,
  X,
  LayoutGrid,
  List,
  Check,
  Plus,
} from 'lucide-react';

export interface Category {
  id: number;
  name: string;
}

export interface ProductGridProps {
  products: Product[];
  categories: Category[];
  cartItems?: CartItem[];
  onAddToCart: (product: Product) => void;
  onOpenScanner?: () => void;
}

function getCategoryIcon(name: string) {
  const n = name.toLowerCase();
  if (n.includes('sembako') || n.includes('beras') || n.includes('minyak')) return Wheat;
  if (n.includes('minum') || n.includes('es') || n.includes('kopi')) return Coffee;
  if (n.includes('snack') || n.includes('jajan') || n.includes('biskuit')) return Cookie;
  if (n.includes('sabun') || n.includes('pembersih') || n.includes('deterjen')) return Sparkles;
  if (n.includes('rokok')) return Cigarette;
  if (n.includes('bumbu') || n.includes('dapur')) return UtensilsCrossed;
  if (n.includes('obat') || n.includes('kesehatan')) return Pill;
  return Package;
}

export const ProductGrid: React.FC<ProductGridProps> = ({
  products,
  categories,
  cartItems = [],
  onAddToCart,
  onOpenScanner,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [brokenImages, setBrokenImages] = useState<Record<number, boolean>>({});

  const cartQuantityMap = useMemo(() => {
    const map: Record<number, number> = {};
    for (const item of cartItems) {
      map[item.product_id] = (map[item.product_id] || 0) + item.quantity;
    }
    return map;
  }, [cartItems]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (!p.is_active) return false;
      if (selectedCategory !== null && p.category_id !== selectedCategory) return false;
      if (searchQuery.trim() !== '') {
        const query = searchQuery.toLowerCase();
        const matchName = p.name ? p.name.toLowerCase().includes(query) : false;
        const matchSku = p.sku ? p.sku.toLowerCase().includes(query) : false;
        const matchBarcode = p.barcode ? p.barcode.toLowerCase().includes(query) : false;
        return matchName || matchSku || matchBarcode;
      }
      return true;
    });
  }, [products, selectedCategory, searchQuery]);

  const handleCardClick = (product: Product) => {
    if (product.current_stock <= 0) {
      sound.playError();
      return;
    }
    sound.playBeep();
    onAddToCart(product);
  };

  return (
    <div className="flex flex-col h-full w-full min-h-0 overflow-hidden">
      {/* Pencarian, Scan & Mode Tampilan */}
      <div className="shrink-0 pb-2.5 flex items-center gap-2">
        <div className="relative flex-1">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama barang, barcode, atau SKU..."
            className="w-full h-10 pl-9 pr-8 text-sm bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg text-gray-900 dark:text-slate-100 placeholder-gray-400 dark:placeholder-slate-500 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setSearchQuery('');
              }}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-700 dark:hover:text-slate-200 cursor-pointer"
              aria-label="Bersihkan pencarian"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {onOpenScanner && (
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onOpenScanner();
            }}
            className="h-10 px-3 bg-white dark:bg-slate-900 hover:bg-gray-50 dark:hover:bg-slate-800 text-gray-700 dark:text-slate-200 font-medium rounded-lg flex items-center gap-1.5 border border-gray-300 dark:border-slate-700 transition-colors cursor-pointer whitespace-nowrap text-xs sm:text-sm"
            title="Scan barcode produk dengan kamera"
          >
            <Scan className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span className="hidden sm:inline">Scan (F2)</span>
          </button>
        )}

        <div className="flex items-center bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
              viewMode === 'grid'
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                : 'text-gray-400 hover:text-gray-700 dark:hover:text-slate-200'
            }`}
            title="Tampilan Kotak"
            aria-label="Tampilan Kotak"
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
              viewMode === 'list'
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                : 'text-gray-400 hover:text-gray-700 dark:hover:text-slate-200'
            }`}
            title="Tampilan Daftar"
            aria-label="Tampilan Daftar"
          >
            <List className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Kategori */}
      <div className="shrink-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2.5">
        <button
          type="button"
          onClick={() => {
            sound.playClick();
            setSelectedCategory(null);
          }}
          className={`h-8 px-3 rounded-lg text-xs font-medium transition-colors border flex items-center gap-1.5 shrink-0 cursor-pointer select-none ${
            selectedCategory === null
              ? 'bg-emerald-600 text-white border-emerald-600'
              : 'bg-white dark:bg-slate-900 text-gray-600 dark:text-slate-300 border-gray-200 dark:border-slate-800 hover:bg-gray-50 dark:hover:bg-slate-800'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Semua</span>
          <span className={`text-xs px-1.5 rounded ${selectedCategory === null ? 'bg-emerald-700 text-white' : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-400'}`}>
            {products.length}
          </span>
        </button>

        {categories.map((cat) => {
          const isSelected = selectedCategory === cat.id;
          const count = products.filter((p) => p.category_id === cat.id).length;
          const IconComp = getCategoryIcon(cat.name);
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                sound.playClick();
                setSelectedCategory(cat.id);
              }}
              className={`h-8 px-3 rounded-lg text-xs font-medium transition-colors border flex items-center gap-1.5 shrink-0 cursor-pointer select-none ${
                isSelected
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white dark:bg-slate-900 text-gray-600 dark:text-slate-300 border-gray-200 dark:border-slate-800 hover:bg-gray-50 dark:hover:bg-slate-800'
              }`}
            >
              <IconComp className="w-3.5 h-3.5" />
              <span>{cat.name}</span>
              <span className={`text-xs px-1.5 rounded ${isSelected ? 'bg-emerald-700 text-white' : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-400'}`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Daftar Produk */}
      <div className="flex-1 min-h-0 overflow-y-auto pr-1">
        {filteredProducts.length === 0 ? (
          <div className="h-full min-h-[220px] flex flex-col items-center justify-center p-6 text-center bg-white dark:bg-slate-900 rounded-xl border border-dashed border-gray-300 dark:border-slate-700">
            <Search className="w-8 h-8 text-gray-400 mb-2" />
            <p className="text-sm font-semibold text-gray-700 dark:text-slate-200">Barang tidak ditemukan</p>
            <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">
              Periksa kata kunci pencarian atau pilih kategori lain.
            </p>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-2.5 pb-2 pt-1.5">
            {filteredProducts.map((p) => {
              const inCartQty = cartQuantityMap[p.id] || 0;
              const isOutOfStock = p.current_stock <= 0;
              const isLowStock = p.current_stock > 0 && p.current_stock <= 5;

              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleCardClick(p)}
                  disabled={isOutOfStock}
                  className={`p-3 rounded-xl border text-left transition-colors relative flex flex-col justify-between select-none ${
                    isOutOfStock
                      ? 'bg-gray-100 dark:bg-slate-900/50 border-gray-200 dark:border-slate-800 opacity-50 cursor-not-allowed'
                      : inCartQty > 0
                      ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-500 shadow-sm cursor-pointer'
                      : 'bg-white dark:bg-slate-900 hover:border-emerald-400 dark:hover:border-emerald-600 border-gray-200 dark:border-slate-800 shadow-sm cursor-pointer'
                  }`}
                >
                  {inCartQty > 0 && (
                    <span className="absolute -top-2 -right-1.5 px-2 py-0.5 rounded-full bg-emerald-600 text-white font-semibold text-xs shadow-sm border-2 border-white dark:border-slate-950 z-10 inline-flex items-center gap-0.5 tabular-nums">
                      <Check className="w-3 h-3" />
                      <span>{inCartQty}</span>
                    </span>
                  )}

                  <div>
                    <div className="mb-2 h-24 w-full rounded-lg overflow-hidden bg-gray-100 dark:bg-slate-800/80 border border-gray-200/70 dark:border-slate-700/70 flex items-center justify-center relative">
                      {p.image_url && !brokenImages[p.id] ? (
                        <img
                          src={p.image_url}
                          alt={p.name}
                          loading="lazy"
                          onError={() => setBrokenImages((prev) => ({ ...prev, [p.id]: true }))}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        (() => {
                          const FallbackIcon = getCategoryIcon(p.category_name || '');
                          return <FallbackIcon className="w-7 h-7 text-gray-400 dark:text-slate-500" />;
                        })()
                      )}
                      <span className="absolute bottom-1.5 left-1.5 text-[11px] font-medium text-gray-700 dark:text-slate-200 px-1.5 py-0.5 rounded bg-white/90 dark:bg-slate-900/90 backdrop-blur-xs shadow-xs">
                        {p.unit}
                      </span>
                      <div className="absolute top-1.5 right-1.5">
                        <Badge variant={isOutOfStock ? 'danger' : isLowStock ? 'warning' : 'success'}>
                          {isOutOfStock ? 'Habis' : `Stok ${p.current_stock}`}
                        </Badge>
                      </div>
                    </div>

                    <h3 className="text-xs sm:text-sm font-semibold text-gray-900 dark:text-slate-100 leading-snug line-clamp-2">
                      {p.name}
                    </h3>

                    {(p.barcode || p.sku) && (
                      <span className="text-xs text-gray-400 dark:text-slate-500 block mt-0.5 truncate">
                        {p.barcode || p.sku}
                      </span>
                    )}
                  </div>

                  <div className="mt-3 pt-2 border-t border-gray-100 dark:border-slate-800 flex flex-wrap items-baseline justify-between gap-1">
                    <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {formatRupiah(p.selling_price)}
                    </span>

                    {p.wholesale_price && (
                      <span className="text-xs font-medium text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 px-1.5 py-0.5 rounded">
                        Grosir {formatRupiah(p.wholesale_price)}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl overflow-hidden divide-y divide-gray-100 dark:divide-slate-800">
            {filteredProducts.map((p) => {
              const inCartQty = cartQuantityMap[p.id] || 0;
              const isOutOfStock = p.current_stock <= 0;
              const isLowStock = p.current_stock > 0 && p.current_stock <= 5;

              return (
                <div
                  key={p.id}
                  onClick={() => handleCardClick(p)}
                  className={`px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors select-none ${
                    isOutOfStock
                      ? 'opacity-50 cursor-not-allowed bg-gray-50 dark:bg-slate-950'
                      : inCartQty > 0
                      ? 'bg-emerald-50/50 dark:bg-emerald-950/20 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 cursor-pointer'
                      : 'hover:bg-gray-50 dark:hover:bg-slate-800/60 cursor-pointer'
                  }`}
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-10 h-10 rounded-lg overflow-hidden bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                      {p.image_url && !brokenImages[p.id] ? (
                        <img
                          src={p.image_url}
                          alt={p.name}
                          loading="lazy"
                          onError={() => setBrokenImages((prev) => ({ ...prev, [p.id]: true }))}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        (() => {
                          const FallbackIcon = getCategoryIcon(p.category_name || '');
                          return <FallbackIcon className="w-4 h-4 text-gray-400 dark:text-slate-500" />;
                        })()
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-gray-900 dark:text-slate-100 truncate">
                          {p.name}
                        </span>
                        {p.wholesale_price && (
                          <Badge variant="info">Grosir</Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-slate-400 mt-0.5">
                        <span>{p.barcode || p.sku || '-'}</span>
                        <span>&bull;</span>
                        <span className={isOutOfStock ? 'text-rose-600' : isLowStock ? 'text-amber-600 font-medium' : ''}>
                          {isOutOfStock ? 'Stok habis' : `Sisa ${p.current_stock} ${p.unit}`}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {formatRupiah(p.selling_price)}
                    </span>

                    {inCartQty > 0 ? (
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold text-xs tabular-nums">
                        {inCartQty} dipilih
                      </span>
                    ) : (
                      <span className="p-1.5 rounded-lg bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300">
                        <Plus className="w-4 h-4" />
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
