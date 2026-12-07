import React, { useState, useRef } from 'react';
import { router } from '@inertiajs/react';
import axios from 'axios';
import { OwnerLayout } from '@/Layouts/OwnerLayout';
import { Modal } from '@/Components/UI/Modal';
import { Button } from '@/Components/UI/Button';
import { Card, PageHeader } from '@/Components/UI/Card';
import { Badge } from '@/Components/UI/Badge';
import { formatRupiah } from '@/Utils/format';
import { sound } from '@/Utils/sound';
import { useToast } from '@/Components/UI/Toast';
import { Plus, Search, Barcode, Edit3, Trash2, RotateCcw, Printer, Image as ImageIcon, Upload, Globe, X, Package, Loader2 } from 'lucide-react';

export interface OwnerProduct {
  id: number;
  sku: string;
  barcode?: string | null;
  name: string;
  category_id?: number | null;
  category_name?: string | null;
  unit: string;
  image_url?: string | null;
  cost_price: number;
  selling_price: number;
  wholesale_price?: number | null;
  wholesale_min_qty?: number | null;
  current_stock: number;
  min_stock_alert: number;
  is_active: boolean;
  deleted_at?: string | null;
}

export interface Category {
  id: number;
  name: string;
}

export interface ProductsIndexProps {
  products: OwnerProduct[];
  trashed_products?: OwnerProduct[];
  categories: Category[];
  user_name?: string;
}

export const ProductsIndex: React.FC<ProductsIndexProps> = ({
  products = [],
  trashed_products = [],
  categories = [],
  user_name,
}) => {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<'active' | 'trash'>('active');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);

  const [isFormModalOpen, setIsFormModalOpen] = useState<boolean>(false);
  const [editingProduct, setEditingProduct] = useState<OwnerProduct | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const [formName, setFormName] = useState<string>('');
  const [formSku, setFormSku] = useState<string>('');
  const [formBarcode, setFormBarcode] = useState<string>('');
  const [formCategoryId, setFormCategoryId] = useState<number | null>(null);
  const [formUnit, setFormUnit] = useState<string>('Pcs');
  const [formCostPrice, setFormCostPrice] = useState<number>(0);
  const [formSellingPrice, setFormSellingPrice] = useState<number>(0);
  const [formWholesalePrice, setFormWholesalePrice] = useState<number>(0);
  const [formWholesaleMinQty, setFormWholesaleMinQty] = useState<number>(0);
  const [formStock, setFormStock] = useState<number>(0);
  const [formMinStockAlert, setFormMinStockAlert] = useState<number>(5);

  const [formImageFile, setFormImageFile] = useState<File | null>(null);
  const [formImagePreview, setFormImagePreview] = useState<string | null>(null);
  const [formImageSourceUrl, setFormImageSourceUrl] = useState<string>('');
  const [formRemoveImage, setFormRemoveImage] = useState<boolean>(false);
  const [isImageSearchOpen, setIsImageSearchOpen] = useState<boolean>(false);
  const [imageSearchQuery, setImageSearchQuery] = useState<string>('');
  const [imageSearchResults, setImageSearchResults] = useState<Array<{ url: string; thumb: string }>>([]);
  const [isSearchingImages, setIsSearchingImages] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [barcodePrintProduct, setBarcodePrintProduct] = useState<OwnerProduct | null>(null);

  const resetImageState = (existingUrl?: string | null, defaultQuery = '') => {
    setFormImageFile(null);
    setFormImagePreview(existingUrl || null);
    setFormImageSourceUrl('');
    setFormRemoveImage(false);
    setIsImageSearchOpen(false);
    setImageSearchQuery(defaultQuery);
    setImageSearchResults([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const openCreateModal = () => {
    sound.playClick();
    setEditingProduct(null);
    setFormName('');
    setFormSku(`PRD-${Date.now().toString().slice(-6)}`);
    setFormBarcode('');
    setFormCategoryId(categories[0]?.id || null);
    setFormUnit('pcs');
    setFormCostPrice(0);
    setFormSellingPrice(0);
    setFormWholesalePrice(0);
    setFormWholesaleMinQty(0);
    setFormStock(10);
    setFormMinStockAlert(5);
    resetImageState(null, '');
    setIsFormModalOpen(true);
  };

  const openEditModal = (p: OwnerProduct) => {
    sound.playClick();
    setEditingProduct(p);
    setFormName(p.name);
    setFormSku(p.sku);
    setFormBarcode(p.barcode || '');
    setFormCategoryId(p.category_id || null);
    setFormUnit(p.unit);
    setFormCostPrice(p.cost_price || 0);
    setFormSellingPrice(p.selling_price);
    setFormWholesalePrice(p.wholesale_price || 0);
    setFormWholesaleMinQty(p.wholesale_min_qty || 0);
    setFormStock(p.current_stock);
    setFormMinStockAlert(p.min_stock_alert);
    resetImageState(p.image_url, p.name);
    setIsFormModalOpen(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.warning('Ukuran gambar maksimal 2 MB');
      sound.playError();
      return;
    }
    setFormImageFile(file);
    setFormImageSourceUrl('');
    setFormRemoveImage(false);
    setFormImagePreview(URL.createObjectURL(file));
  };

  const handleSearchWebImages = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? (imageSearchQuery.trim() || formName.trim())).trim();
    if (q.length < 2) {
      toast.warning('Isi nama barang terlebih dahulu untuk mencari gambar');
      sound.playError();
      return;
    }

    setImageSearchQuery(q);
    setIsImageSearchOpen(true);
    setIsSearchingImages(true);
    sound.playClick();

    try {
      const { data } = await axios.get<{ images: Array<{ url: string; thumb: string }>; message?: string }>(
        '/owner/products/image-search',
        { params: { q } }
      );
      setImageSearchResults(data.images || []);
      if (!data.images?.length) {
        toast.info(data.message || 'Gambar tidak ditemukan, coba kata kunci lain');
      }
    } catch {
      toast.error('Gagal mencari gambar dari web');
    } finally {
      setIsSearchingImages(false);
    }
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formName.trim() || formSellingPrice <= 0) {
      toast.warning('Nama barang dan harga jual wajib diisi');
      sound.playError();
      return;
    }

    setIsSubmitting(true);
    sound.playClick();

    const payload: Record<string, string | number | File | null> = {
      name: formName,
      sku: formSku,
      barcode: formBarcode.trim() || null,
      category_id: formCategoryId,
      unit: formUnit,
      cost_price: formCostPrice,
      selling_price: formSellingPrice,
      wholesale_price: formWholesalePrice > 0 ? formWholesalePrice : null,
      wholesale_min_qty: formWholesaleMinQty > 0 ? formWholesaleMinQty : null,
      current_stock: formStock,
      min_stock_alert: formMinStockAlert,
      remove_image: formRemoveImage ? 1 : 0,
    };

    if (formImageFile) {
      payload.image = formImageFile;
    } else if (formImageSourceUrl) {
      payload.image_source_url = formImageSourceUrl;
    }

    if (editingProduct) {
      router.post(
        `/owner/products/${editingProduct.id}`,
        { ...payload, _method: 'put' },
        {
          forceFormData: true,
          onSuccess: () => {
            setIsSubmitting(false);
            setIsFormModalOpen(false);
            toast.success('Data produk berhasil diperbarui');
          },
          onError: (errors) => {
            setIsSubmitting(false);
            sound.playError();
            const firstErr = Object.values(errors)[0];
            toast.error(typeof firstErr === 'string' ? firstErr : 'Gagal memperbarui produk');
          },
        }
      );
    } else {
      router.post('/owner/products', payload, {
        forceFormData: true,
        onSuccess: () => {
          setIsSubmitting(false);
          setIsFormModalOpen(false);
          toast.success('Produk baru berhasil ditambahkan');
        },
        onError: (errors) => {
          setIsSubmitting(false);
          sound.playError();
          const firstErr = Object.values(errors)[0];
          toast.error(typeof firstErr === 'string' ? firstErr : 'Gagal menambahkan produk');
        },
      });
    }
  };

  const handleDeleteProduct = (p: OwnerProduct) => {
    sound.playClick();
    if (window.confirm(`Pindahkan barang "${p.name}" ke Tempat Sampah?`)) {
      router.delete(`/owner/products/${p.id}`, {
        onSuccess: () => toast.success(`"${p.name}" dipindahkan ke Tempat Sampah`),
      });
    }
  };

  const handleRestoreProduct = (p: OwnerProduct) => {
    sound.playClick();
    router.post(`/owner/products/${p.id}/restore`, {}, {
      onSuccess: () => toast.success(`"${p.name}" berhasil dipulihkan`),
    });
  };

  const currentList = activeTab === 'active' ? products : trashed_products;
  const filteredProducts = currentList.filter((p) => {
    if (selectedCategory !== null && p.category_id !== selectedCategory) return false;
    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase();
      return (
        (p.name ? p.name.toLowerCase().includes(q) : false) ||
        (p.sku ? p.sku.toLowerCase().includes(q) : false) ||
        (p.barcode ? p.barcode.toLowerCase().includes(q) : false)
      );
    }
    return true;
  });

  const inputClass =
    'w-full h-10 px-3 text-sm bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg text-gray-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none';

  return (
    <OwnerLayout title="Daftar Produk" userName={user_name}>
      <div className="space-y-4">
        <PageHeader
          title="Daftar Produk & Stok"
          description="Kelola nama barang, barcode, harga modal, harga eceran, dan harga grosir."
          actions={
            <Button variant="primary" size="sm" soundFeedback="click" onClick={openCreateModal}>
              <Plus className="w-4 h-4" />
              <span>Tambah Produk</span>
            </Button>
          }
        />

        {/* Tab */}
        <div className="flex items-center border-b border-gray-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('active')}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
              activeTab === 'active'
                ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
                : 'border-transparent text-gray-500 dark:text-slate-400 hover:text-gray-800 dark:hover:text-slate-200'
            }`}
          >
            Produk Aktif ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('trash')}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
              activeTab === 'trash'
                ? 'border-rose-600 text-rose-600 dark:text-rose-400'
                : 'border-transparent text-gray-500 dark:text-slate-400 hover:text-gray-800 dark:hover:text-slate-200'
            }`}
          >
            Tempat Sampah ({trashed_products.length})
          </button>
        </div>

        {/* Pencarian & Filter */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
          <div className="relative w-full lg:w-80 xl:w-96 shrink-0">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama barang, barcode, atau kode SKU..."
              className="w-full h-10 pl-9 pr-3 text-sm bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg text-gray-900 dark:text-slate-100 placeholder-gray-400 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="flex-1 min-w-0 flex gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedCategory(null)}
              className={`h-10 px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                selectedCategory === null
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white dark:bg-slate-900 text-gray-600 dark:text-slate-300 border-gray-200 dark:border-slate-800 hover:bg-gray-50 dark:hover:bg-slate-800'
              }`}
            >
              Semua
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCategory(c.id)}
                className={`h-10 px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  selectedCategory === c.id
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white dark:bg-slate-900 text-gray-600 dark:text-slate-300 border-gray-200 dark:border-slate-800 hover:bg-gray-50 dark:hover:bg-slate-800'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        {/* Tabel Desktop */}
        <Card padding="none" className="hidden md:block overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-slate-950/80 text-gray-600 dark:text-slate-400 text-xs font-semibold border-b border-gray-200 dark:border-slate-800">
                  <th className="py-3 px-4">Produk / SKU</th>
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4">Harga Modal</th>
                  <th className="py-3 px-4">Harga Jual</th>
                  <th className="py-3 px-4">Grosir</th>
                  <th className="py-3 px-4">Sisa Stok</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-10 text-center text-sm text-gray-500 dark:text-slate-400">
                      Tidak ada produk yang sesuai pencarian.
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((p) => (
                    <tr key={p.id} className="hover:bg-gray-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {p.image_url ? (
                            <img
                              src={p.image_url}
                              alt={p.name}
                              className="w-10 h-10 rounded-lg object-cover border border-gray-200 dark:border-slate-700 shrink-0 bg-gray-100 dark:bg-slate-800"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 flex items-center justify-center text-gray-400 shrink-0">
                              <Package className="w-4 h-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <span className="font-semibold text-gray-900 dark:text-slate-100 block leading-tight">
                              {p.name}
                            </span>
                            <span className="text-xs text-gray-500 dark:text-slate-400">
                              {p.sku}{p.barcode && p.barcode !== p.sku ? ` • ${p.barcode}` : ''}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <Badge variant="neutral">{p.category_name || '-'}</Badge>
                      </td>

                      <td className="py-3 px-4 text-gray-600 dark:text-slate-400 tabular-nums">
                        {formatRupiah(p.cost_price)}
                      </td>

                      <td className="py-3 px-4 font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {formatRupiah(p.selling_price)} / {p.unit}
                      </td>

                      <td className="py-3 px-4 text-xs tabular-nums">
                        {p.wholesale_price && p.wholesale_min_qty ? (
                          <span className="text-sky-700 dark:text-sky-400 font-medium">
                            Min {p.wholesale_min_qty}: {formatRupiah(p.wholesale_price)}
                          </span>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <Badge
                          variant={
                            p.current_stock <= 0
                              ? 'danger'
                              : p.current_stock <= p.min_stock_alert
                              ? 'warning'
                              : 'success'
                          }
                        >
                          {p.current_stock} {p.unit}
                        </Badge>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {activeTab === 'active' ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setBarcodePrintProduct(p)}
                              className="p-1.5 rounded-lg bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 text-gray-600 dark:text-slate-300 transition-colors cursor-pointer"
                              title="Cetak label barcode"
                            >
                              <Barcode className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(p)}
                              className="p-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 text-sky-700 dark:text-sky-400 transition-colors cursor-pointer"
                              title="Ubah data"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(p)}
                              className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 text-rose-600 dark:text-rose-400 transition-colors cursor-pointer"
                              title="Hapus ke tempat sampah"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <Button variant="secondary" size="sm" onClick={() => handleRestoreProduct(p)}>
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Pulihkan</span>
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Tampilan Mobile */}
        <div className="md:hidden space-y-2.5">
          {filteredProducts.length === 0 ? (
            <Card className="text-center text-sm text-gray-500 dark:text-slate-400 py-8">
              Tidak ada produk yang sesuai pencarian.
            </Card>
          ) : (
            filteredProducts.map((p) => (
              <Card key={p.id} padding="sm" className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {p.image_url ? (
                      <img
                        src={p.image_url}
                        alt={p.name}
                        className="w-10 h-10 rounded-lg object-cover border border-gray-200 dark:border-slate-700 shrink-0 bg-gray-100 dark:bg-slate-800"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 flex items-center justify-center text-gray-400 shrink-0">
                        <Package className="w-4 h-4" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <h4 className="text-sm font-semibold text-gray-900 dark:text-slate-100 truncate">{p.name}</h4>
                      <span className="text-xs text-gray-500 dark:text-slate-400">
                        {p.sku}{p.barcode && p.barcode !== p.sku ? ` • ${p.barcode}` : ''}
                      </span>
                    </div>
                  </div>
                  <Badge
                    variant={
                      p.current_stock <= 0
                        ? 'danger'
                        : p.current_stock <= p.min_stock_alert
                        ? 'warning'
                        : 'success'
                    }
                  >
                    {p.current_stock} {p.unit}
                  </Badge>
                </div>

                <div className="flex justify-between items-baseline pt-2 border-t border-gray-100 dark:border-slate-800 text-xs">
                  <span className="text-gray-500 dark:text-slate-400 tabular-nums">Modal: {formatRupiah(p.cost_price)}</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {formatRupiah(p.selling_price)} / {p.unit}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 pt-2 border-t border-gray-100 dark:border-slate-800">
                  {activeTab === 'active' ? (
                    <>
                      <Button variant="secondary" size="sm" className="flex-1" onClick={() => setBarcodePrintProduct(p)}>
                        <Barcode className="w-3.5 h-3.5" />
                        <span>Barcode</span>
                      </Button>
                      <Button variant="secondary" size="sm" className="flex-1" onClick={() => openEditModal(p)}>
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Ubah</span>
                      </Button>
                      <Button variant="danger" size="sm" className="flex-1" onClick={() => handleDeleteProduct(p)}>
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </Button>
                    </>
                  ) : (
                    <Button variant="primary" size="sm" fullWidth onClick={() => handleRestoreProduct(p)}>
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Pulihkan Produk</span>
                    </Button>
                  )}
                </div>
              </Card>
            ))
          )}
        </div>
      </div>

      {/* Modal Tambah / Ubah Produk */}
      <Modal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        title={editingProduct ? 'Ubah Data Produk' : 'Tambah Produk Baru'}
        maxWidth="lg"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button variant="secondary" size="sm" onClick={() => setIsFormModalOpen(false)}>
              Batal
            </Button>
            <Button variant="primary" size="sm" isLoading={isSubmitting} onClick={handleSaveProduct}>
              Simpan Produk
            </Button>
          </div>
        }
      >
        <form onSubmit={handleSaveProduct} className="space-y-3.5 text-gray-900 dark:text-slate-100">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Gambar Produk: Upload File atau Cari dari Web */}
            <div className="sm:col-span-2 p-3 rounded-xl bg-gray-50 dark:bg-slate-950/70 border border-gray-200 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-700 dark:text-slate-300">
                  Gambar Produk (Opsional)
                </span>
                {formImagePreview && (
                  <button
                    type="button"
                    onClick={() => {
                      setFormImageFile(null);
                      setFormImagePreview(null);
                      setFormImageSourceUrl('');
                      setFormRemoveImage(true);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="text-xs text-rose-600 dark:text-rose-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Hapus Gambar</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="w-16 h-16 rounded-xl bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 overflow-hidden flex items-center justify-center shrink-0">
                  {formImagePreview ? (
                    <img
                      src={formImagePreview}
                      alt="Pratinjau produk"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="w-6 h-6 text-gray-400" />
                  )}
                </div>

                <div className="flex-1 min-w-[200px] flex flex-wrap gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload File</span>
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => handleSearchWebImages()}
                  >
                    <Globe className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Cari di Google</span>
                  </Button>
                  <p className="w-full text-xs text-gray-500 dark:text-slate-400">
                    Pilih dari perangkat (JPG/PNG/WEBP maks. 2 MB) atau cari otomatis sesuai nama barang.
                  </p>
                </div>
              </div>

              {isImageSearchOpen && (
                <div className="pt-2.5 border-t border-gray-200 dark:border-slate-800 space-y-2.5">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={imageSearchQuery}
                      onChange={(e) => setImageSearchQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSearchWebImages(imageSearchQuery);
                        }
                      }}
                      placeholder="Kata kunci gambar, misal: Indomie Goreng"
                      className="flex-1 h-9 px-3 text-xs bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg text-gray-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
                    />
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={isSearchingImages}
                      onClick={() => handleSearchWebImages(imageSearchQuery)}
                    >
                      {isSearchingImages ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                      <span>Cari</span>
                    </Button>
                  </div>

                  {isSearchingImages ? (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      {Array.from({ length: 8 }).map((_, i) => (
                        <div key={i} className="aspect-square rounded-lg bg-gray-200 dark:bg-slate-800 animate-pulse" />
                      ))}
                    </div>
                  ) : imageSearchResults.length === 0 ? (
                    <p className="text-xs text-gray-500 dark:text-slate-400 text-center py-3">
                      Belum ada hasil gambar. Coba kata kunci yang lebih spesifik.
                    </p>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto pr-1">
                      {imageSearchResults.map((img, idx) => {
                        const isPicked = formImageSourceUrl === img.url;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              sound.playClick();
                              setFormImageSourceUrl(img.url);
                              setFormImagePreview(img.thumb);
                              setFormImageFile(null);
                              setFormRemoveImage(false);
                              if (fileInputRef.current) fileInputRef.current.value = '';
                            }}
                            className={`aspect-square rounded-lg overflow-hidden border-2 transition-all cursor-pointer bg-white dark:bg-slate-900 ${
                              isPicked
                                ? 'border-emerald-600 ring-2 ring-emerald-500/30'
                                : 'border-gray-200 dark:border-slate-700 hover:border-emerald-400'
                            }`}
                          >
                            <img
                              src={img.thumb}
                              alt={`Hasil ${idx + 1}`}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Nama Barang
              </label>
              <input
                type="text"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Contoh: Minyak Goreng Bimoli 1 Liter"
                className={inputClass}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Kode SKU
              </label>
              <input
                type="text"
                value={formSku}
                onChange={(e) => setFormSku(e.target.value)}
                placeholder="PRD-00123"
                className={inputClass}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Kode Barcode (Opsional)
              </label>
              <input
                type="text"
                value={formBarcode}
                onChange={(e) => setFormBarcode(e.target.value)}
                placeholder="8992775211018"
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Kategori
              </label>
              <select
                value={formCategoryId || ''}
                onChange={(e) => setFormCategoryId(e.target.value ? Number(e.target.value) : null)}
                className={inputClass}
              >
                <option value="">Pilih Kategori...</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Satuan
              </label>
              <select value={formUnit} onChange={(e) => setFormUnit(e.target.value)} className={inputClass}>
                {[
                  { value: 'pcs', label: 'Pcs / Biji' },
                  { value: 'biji', label: 'Biji' },
                  { value: 'bungkus', label: 'Bungkus' },
                  { value: 'pouch', label: 'Pouch' },
                  { value: 'botol', label: 'Botol' },
                  { value: 'toples', label: 'Toples' },
                  { value: 'batang', label: 'Batang' },
                  { value: 'renceng', label: 'Renceng' },
                  { value: 'paket', label: 'Paket' },
                  { value: 'kg', label: 'Kilogram (Kg)' },
                  { value: 'liter', label: 'Liter' },
                  { value: 'karung', label: 'Karung' },
                  { value: 'dus', label: 'Dus / Karton' },
                ]
                  .concat(
                    ['pcs', 'biji', 'bungkus', 'pouch', 'botol', 'toples', 'batang', 'renceng', 'paket', 'kg', 'liter', 'karung', 'dus'].includes(formUnit)
                      ? []
                      : [{ value: formUnit, label: formUnit }]
                  )
                  .map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Harga Modal (HPP)
              </label>
              <input
                type="number"
                value={formCostPrice || ''}
                onChange={(e) => setFormCostPrice(Math.max(0, parseInt(e.target.value, 10) || 0))}
                placeholder="0"
                className={`${inputClass} tabular-nums`}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Harga Jual Eceran
              </label>
              <input
                type="number"
                value={formSellingPrice || ''}
                onChange={(e) => setFormSellingPrice(Math.max(0, parseInt(e.target.value, 10) || 0))}
                placeholder="0"
                className={`${inputClass} font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums`}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Harga Grosir (Opsional)
              </label>
              <input
                type="number"
                value={formWholesalePrice || ''}
                onChange={(e) => setFormWholesalePrice(Math.max(0, parseInt(e.target.value, 10) || 0))}
                placeholder="0"
                className={`${inputClass} tabular-nums`}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Minimal Beli Grosir
              </label>
              <input
                type="number"
                value={formWholesaleMinQty || ''}
                onChange={(e) => setFormWholesaleMinQty(Math.max(0, parseInt(e.target.value, 10) || 0))}
                placeholder="Contoh: 3 atau 12"
                className={`${inputClass} tabular-nums`}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Stok Tersedia
              </label>
              <input
                type="number"
                value={formStock || ''}
                onChange={(e) => setFormStock(Math.max(0, parseInt(e.target.value, 10) || 0))}
                placeholder="0"
                className={`${inputClass} tabular-nums`}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                Batas Peringatan Stok Menipis
              </label>
              <input
                type="number"
                value={formMinStockAlert || ''}
                onChange={(e) => setFormMinStockAlert(Math.max(0, parseInt(e.target.value, 10) || 0))}
                placeholder="5"
                className={`${inputClass} tabular-nums`}
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* Modal Cetak Label Barcode */}
      {barcodePrintProduct && (
        <Modal
          isOpen={true}
          onClose={() => setBarcodePrintProduct(null)}
          title="Cetak Label Harga Rak"
          maxWidth="sm"
          footer={
            <div className="flex justify-between w-full">
              <Button variant="secondary" size="sm" onClick={() => setBarcodePrintProduct(null)}>
                Tutup
              </Button>
              <Button variant="primary" size="sm" onClick={() => window.print()}>
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak Label</span>
              </Button>
            </div>
          }
        >
          <div className="text-center p-4 bg-white text-gray-900 border border-gray-300 rounded-xl space-y-2">
            <h3 className="text-sm font-bold">{barcodePrintProduct.name}</h3>
            <p className="text-xl font-bold text-emerald-700 tabular-nums">
              {formatRupiah(barcodePrintProduct.selling_price)}
            </p>
            <div className="py-3 font-mono font-bold text-xs tracking-widest bg-gray-100 rounded-lg">
              ||| | || |||| | ||| |||| |
              <span className="block mt-0.5 text-xs text-gray-600">
                {barcodePrintProduct.barcode || barcodePrintProduct.sku}
              </span>
            </div>
            <p className="text-xs text-gray-500">Label standar rak 40x30mm</p>
          </div>
        </Modal>
      )}
    </OwnerLayout>
  );
};

export default ProductsIndex;
