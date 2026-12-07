import React, { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { PageProps } from '@/types';
import { ToastProvider } from '@/Components/UI/Toast';
import { OfflineBanner } from '@/Components/UI/OfflineBanner';
import { sound } from '@/Utils/sound';
import { ThemeToggle } from '@/Components/UI/ThemeToggle';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  ArrowLeftRight,
  BookOpen,
  Truck,
  Receipt,
  ShoppingBag,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  Store,
  User,
} from 'lucide-react';

export interface OwnerLayoutProps {
  title?: string;
  userName?: string;
  children: React.ReactNode;
}

export const OwnerLayout: React.FC<OwnerLayoutProps> = ({
  title = 'Pemilik Toko - Grossmart',
  userName,
  children,
}) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const { url, props } = usePage<PageProps>();
  const displayUserName = userName || props.auth?.user?.name || 'Pemilik Toko';

  const navLinks = [
    { label: 'Ringkasan', href: '/owner/dashboard', icon: LayoutDashboard },
    { label: 'Buka Kasir (POS)', href: '/pos', icon: ShoppingCart },
    { label: 'Produk & Stok', href: '/owner/products', icon: Package },
    { label: 'Pecah Satuan', href: '/owner/conversions', icon: ArrowLeftRight },
    { label: 'Piutang Pelanggan', href: '/owner/receivables', icon: BookOpen },
    { label: 'Kulakan & Supplier', href: '/owner/purchases', icon: Truck },
    { label: 'Pengeluaran', href: '/owner/expenses', icon: Receipt },
    { label: 'Barang Titipan', href: '/owner/consignments', icon: ShoppingBag },
    { label: 'Laporan', href: '/owner/reports', icon: BarChart3 },
    { label: 'Pengaturan', href: '/owner/settings', icon: Settings },
  ];

  const isLinkActive = (href: string) => {
    if (href === '/owner/dashboard') return url === '/owner/dashboard' || url === '/owner';
    return url === href || url.startsWith(`${href}/`) || url.startsWith(`${href}?`);
  };

  const handleLogout = () => {
    sound.playClick();
    router.post('/logout');
  };

  return (
    <ToastProvider>
      <Head title={title} />
      <OfflineBanner />

      <div className="min-h-screen bg-gray-50 dark:bg-slate-950 text-gray-900 dark:text-slate-100 flex flex-col md:flex-row">
        {/* Sidebar Desktop */}
        <aside className="hidden md:flex w-60 shrink-0 bg-white dark:bg-slate-900 border-r border-gray-200 dark:border-slate-800 flex-col justify-between p-4 sticky top-0 h-screen">
          <div className="space-y-5 overflow-y-auto">
            <Link href="/owner/dashboard" className="flex items-center gap-2.5 px-2 py-1">
              <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Store className="w-4 h-4" />
              </div>
              <div>
                <span className="text-sm font-bold text-gray-900 dark:text-slate-100 block leading-none">
                  Grossmart
                </span>
                <span className="text-xs text-gray-500 dark:text-slate-400 block mt-0.5">
                  Kelola Toko
                </span>
              </div>
            </Link>

            <nav className="space-y-1">
              {navLinks.map((link) => {
                const isActive = isLinkActive(link.href);
                const IconComponent = link.icon;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`h-9 px-3 rounded-lg text-sm transition-colors flex items-center gap-2.5 ${
                      isActive
                        ? 'bg-emerald-50 text-emerald-700 font-semibold dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'text-gray-600 dark:text-slate-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-slate-800 font-medium'
                    }`}
                  >
                    <IconComponent className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-400 dark:text-slate-400'}`} />
                    <span className="truncate">{link.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="pt-3 border-t border-gray-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between px-2">
              <span className="text-xs font-medium text-gray-500 dark:text-slate-400">Tampilan</span>
              <ThemeToggle />
            </div>

            <div className="flex items-center gap-2.5 px-2 py-1">
              <div className="w-7 h-7 rounded-full bg-gray-100 dark:bg-slate-800 flex items-center justify-center text-gray-600 dark:text-slate-300 shrink-0">
                <User className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-xs font-semibold text-gray-900 dark:text-slate-100 block truncate">
                  {displayUserName}
                </span>
                <span className="text-xs text-gray-500 dark:text-slate-400 block">
                  Pemilik Toko
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full h-9 px-3 rounded-lg bg-gray-100 hover:bg-rose-50 text-gray-700 hover:text-rose-700 border border-gray-200 hover:border-rose-200 dark:bg-slate-800 dark:hover:bg-rose-950/50 dark:text-slate-300 dark:hover:text-rose-300 dark:border-slate-700 font-medium text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </aside>

        {/* Header Mobile */}
        <header className="md:hidden bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 px-4 py-3 flex items-center justify-between sticky top-0 z-30">
          <Link href="/owner/dashboard" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
              <Store className="w-4 h-4" />
            </div>
            <div>
              <span className="text-sm font-bold text-gray-900 dark:text-slate-100 block leading-none">
                Grossmart
              </span>
              <span className="text-xs text-gray-500 dark:text-slate-400">
                Kelola Toko
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggle compact />
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2 rounded-lg bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-slate-200 border border-gray-200 dark:border-slate-700 cursor-pointer"
              aria-label="Buka Menu"
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </header>

        {isMobileMenuOpen && (
          <div className="md:hidden bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 p-3 space-y-1 shadow-md z-20">
            {navLinks.map((link) => {
              const isActive = isLinkActive(link.href);
              const IconComponent = link.icon;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`h-10 px-3 rounded-lg text-sm font-medium flex items-center gap-2.5 ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-700 font-semibold dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'text-gray-700 dark:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <IconComponent className="w-4 h-4" />
                  <span>{link.label}</span>
                </Link>
              );
            })}

            <button
              type="button"
              onClick={handleLogout}
              className="w-full h-10 px-3 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800 font-medium text-sm flex items-center justify-center gap-2 mt-2"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar</span>
            </button>
          </div>
        )}

        <main className="flex-1 min-w-0 p-4 sm:p-6 space-y-5 overflow-y-auto">
          <div className="max-w-7xl mx-auto space-y-5">
            {children}
          </div>
        </main>
      </div>
    </ToastProvider>
  );
};

export default OwnerLayout;
