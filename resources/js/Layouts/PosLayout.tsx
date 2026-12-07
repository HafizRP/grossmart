import React, { useState, useEffect } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import { PageProps } from '@/types';
import { sound } from '@/Utils/sound';
import { formatTanggalWaktu } from '@/Utils/format';
import { ToastProvider } from '@/Components/UI/Toast';
import { OfflineBanner } from '@/Components/UI/OfflineBanner';
import { BottomNavBar, NavItem } from '@/Components/UI/BottomNavBar';
import { ThemeToggle } from '@/Components/UI/ThemeToggle';
import { subscribeInstallPrompt, promptPWAInstall } from '@/registerServiceWorker';
import {
  ShoppingCart,
  Receipt,
  LayoutDashboard,
  Download,
  Wallet,
  Volume2,
  VolumeX,
  LogOut,
  User,
  Clock,
  Store,
} from 'lucide-react';

export interface PosLayoutProps {
  title?: string;
  cashierName?: string;
  shiftStartTime?: string;
  scrollable?: boolean;
  children: React.ReactNode;
  onOpenCashDrop?: () => void;
  onCloseShift?: () => void;
}

export const PosLayout: React.FC<PosLayoutProps> = ({
  title = 'Kasir - Grossmart',
  cashierName,
  shiftStartTime,
  scrollable = false,
  children,
  onOpenCashDrop,
  onCloseShift,
}) => {
  const { url, props } = usePage<PageProps>();
  const displayCashierName = cashierName || props.auth?.user?.name || 'Kasir';
  const isOwner = Boolean(props.auth?.user?.role === 'owner');
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(sound.isMuted);
  const [canInstallPWA, setCanInstallPWA] = useState<boolean>(false);

  useEffect(() => {
    return subscribeInstallPrompt((canInstall) => {
      setCanInstallPWA(canInstall);
    });
  }, []);

  const toggleAudio = () => {
    const nextState = !isAudioMuted;
    sound.setMuted(nextState);
    setIsAudioMuted(nextState);
    if (!nextState) {
      sound.playBeep();
    }
  };

  const navItems: NavItem[] = [
    {
      id: 'pos',
      label: 'Kasir',
      href: '/pos',
      active: url === '/pos' || url.startsWith('/pos/'),
      icon: <ShoppingCart className="w-5 h-5" />,
    },
    {
      id: 'sales',
      label: 'Riwayat',
      href: '/sales',
      active: url.startsWith('/sales'),
      icon: <Receipt className="w-5 h-5" />,
    },
    ...(isOwner
      ? [
          {
            id: 'owner-dashboard',
            label: 'Kelola Toko',
            href: '/owner/dashboard',
            active: url.startsWith('/owner'),
            icon: <LayoutDashboard className="w-5 h-5" />,
          },
        ]
      : []),
  ];

  return (
    <ToastProvider>
      <Head title={title} />
      <OfflineBanner />

      <div className="h-screen w-full overflow-hidden bg-gray-50 dark:bg-slate-950 flex flex-col text-gray-900 dark:text-slate-100">
        {/* Header Kasir */}
        <header className="h-14 shrink-0 bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 px-3 sm:px-4 flex items-center justify-between z-30">
          <div className="flex items-center gap-3">
            <Link href="/pos" className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
                <Store className="w-4 h-4" />
              </div>
              <span className="text-sm font-bold text-gray-900 dark:text-slate-100">
                Grossmart
              </span>
            </Link>

            <nav className="hidden sm:flex items-center gap-1 pl-3 border-l border-gray-200 dark:border-slate-800">
              <Link
                href="/pos"
                className={`h-8 px-2.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
                  url === '/pos'
                    ? 'bg-emerald-50 text-emerald-700 font-semibold dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800'
                }`}
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                <span>Kasir</span>
              </Link>
              <Link
                href="/sales"
                className={`h-8 px-2.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
                  url.startsWith('/sales')
                    ? 'bg-emerald-50 text-emerald-700 font-semibold dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800'
                }`}
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>Riwayat Nota</span>
              </Link>
              {isOwner && (
                <Link
                  href="/owner/dashboard"
                  className="h-8 px-2.5 rounded-lg text-xs font-medium text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800 flex items-center gap-1.5 transition-colors"
                >
                  <LayoutDashboard className="w-3.5 h-3.5" />
                  <span>Kelola Toko</span>
                </Link>
              )}
            </nav>

            <div className="hidden lg:flex items-center gap-2 pl-3 border-l border-gray-200 dark:border-slate-800 text-xs text-gray-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5 bg-gray-100 dark:bg-slate-800 px-2.5 py-1 rounded-md text-gray-700 dark:text-slate-200 font-medium">
                <User className="w-3.5 h-3.5 text-gray-500" />
                <span>{displayCashierName}</span>
              </span>
              {shiftStartTime && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Mulai {formatTanggalWaktu(shiftStartTime)}</span>
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {canInstallPWA && (
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  promptPWAInstall();
                }}
                className="hidden lg:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-200 hover:bg-gray-50 text-xs font-medium cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Pasang Aplikasi</span>
              </button>
            )}

            {onOpenCashDrop && (
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onOpenCashDrop();
                }}
                className="h-8 px-2.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-gray-50 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 font-medium text-xs cursor-pointer flex items-center gap-1.5"
              >
                <Wallet className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                <span className="hidden sm:inline">Setor Kas</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleAudio}
              className="h-8 w-8 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-gray-50 dark:hover:bg-slate-700 text-gray-600 dark:text-slate-300 cursor-pointer flex items-center justify-center"
              title={isAudioMuted ? 'Aktifkan Suara' : 'Matikan Suara'}
              aria-label="Atur Suara"
            >
              {isAudioMuted ? <VolumeX className="w-4 h-4 text-rose-500" /> : <Volume2 className="w-4 h-4 text-emerald-600" />}
            </button>

            <ThemeToggle compact />

            {onCloseShift && (
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onCloseShift();
                }}
                className="h-8 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-medium text-xs cursor-pointer flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Tutup Kasir</span>
              </button>
            )}
          </div>
        </header>

        <main
          className={`flex-1 min-h-0 w-full p-2.5 sm:p-3 pb-20 sm:pb-4 ${
            scrollable ? 'overflow-y-auto' : 'overflow-hidden flex flex-col'
          }`}
        >
          {children}
        </main>

        <BottomNavBar items={navItems} />
      </div>
    </ToastProvider>
  );
};

export default PosLayout;
