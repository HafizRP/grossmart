import { PageProps } from '@/types';
import { Head, Link } from '@inertiajs/react';
import { ShoppingCart, LayoutDashboard, ArrowRight, Store } from 'lucide-react';
import { ThemeToggle } from '@/Components/UI/ThemeToggle';

export default function Welcome({ auth }: PageProps) {
  return (
    <>
      <Head title="Grossmart - Aplikasi Kasir & Toko" />

      <div className="min-h-screen bg-gray-50 dark:bg-slate-950 text-gray-900 dark:text-slate-100 flex flex-col justify-between">
        <header className="bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
                <Store className="w-5 h-5" />
              </div>
              <div>
                <span className="text-base font-bold text-gray-900 dark:text-slate-100 block leading-none">
                  Grossmart
                </span>
                <span className="text-xs text-gray-500 dark:text-slate-400 block mt-0.5">
                  Aplikasi Kasir &amp; Pengelolaan Toko
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <ThemeToggle />

              {auth.user ? (
                <Link
                  href="/pos"
                  className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium flex items-center gap-2 transition-colors"
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>Buka Kasir</span>
                </Link>
              ) : (
                <Link
                  href="/login"
                  className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium flex items-center gap-1.5 transition-colors"
                >
                  <span>Masuk</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-12 flex flex-col items-center justify-center text-center">
          <h1 className="text-2xl sm:text-4xl font-bold text-gray-900 dark:text-slate-100 tracking-tight">
            Aplikasi Kasir dan Pembukuan Toko
          </h1>
          <p className="text-sm sm:text-base text-gray-600 dark:text-slate-400 mt-3 max-w-xl leading-relaxed">
            Catat penjualan harian, stok barang, piutang pelanggan, kulakan supplier, dan laporan laba rugi dalam satu tempat yang mudah dipakai.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-xl mt-8 text-left">
            <Link
              href="/pos"
              className="p-5 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 hover:border-emerald-500 rounded-xl shadow-sm transition-colors flex items-start justify-between gap-3 group"
            >
              <div>
                <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-3">
                  <ShoppingCart className="w-5 h-5" />
                </div>
                <h2 className="text-base font-semibold text-gray-900 dark:text-slate-100">
                  Halaman Kasir
                </h2>
                <p className="text-sm text-gray-500 dark:text-slate-400 mt-1">
                  Layani pembeli, scan barang, dan cetak struk transaksi.
                </p>
              </div>
              <ArrowRight className="w-5 h-5 text-gray-400 group-hover:text-emerald-600 shrink-0 mt-1 transition-colors" />
            </Link>

            <Link
              href="/owner/dashboard"
              className="p-5 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 hover:border-sky-500 rounded-xl shadow-sm transition-colors flex items-start justify-between gap-3 group"
            >
              <div>
                <div className="w-10 h-10 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center mb-3">
                  <LayoutDashboard className="w-5 h-5" />
                </div>
                <h2 className="text-base font-semibold text-gray-900 dark:text-slate-100">
                  Kelola Toko
                </h2>
                <p className="text-sm text-gray-500 dark:text-slate-400 mt-1">
                  Pantau omzet, stok menipis, catatan bon, dan laporan toko.
                </p>
              </div>
              <ArrowRight className="w-5 h-5 text-gray-400 group-hover:text-sky-600 shrink-0 mt-1 transition-colors" />
            </Link>
          </div>
        </main>

        <footer className="border-t border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-4 text-center text-xs text-gray-500 dark:text-slate-400">
          Grossmart &copy; {new Date().getFullYear()}
        </footer>
      </div>
    </>
  );
}
