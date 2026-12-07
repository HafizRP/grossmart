import React, { useState, useEffect } from 'react';
import { sound } from '@/Utils/sound';
import { WifiOff, RefreshCw } from 'lucide-react';

export const OfflineBanner: React.FC = () => {
  const [isOnline, setIsOnline] = useState<boolean>(() => {
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  });
  const [isReconnecting, setIsReconnecting] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleOnline = () => {
      setIsOnline(true);
      setIsReconnecting(false);
      sound.playBeep();
    };

    const handleOffline = () => {
      setIsOnline(false);
      sound.playError();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleManualCheck = async () => {
    setIsReconnecting(true);
    sound.playClick();
    try {
      await fetch('/manifest.json', { cache: 'no-store', method: 'HEAD' });
      setIsOnline(true);
      setIsReconnecting(false);
      sound.playBeep();
    } catch {
      setIsReconnecting(false);
      sound.playError();
    }
  };

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-0 left-0 right-0 z-50 bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 shadow-sm flex flex-wrap items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2.5">
        <WifiOff className="w-4 h-4 text-amber-700 shrink-0" />
        <p className="text-xs sm:text-sm font-medium">
          Koneksi internet terputus. Periksa jaringan sebelum melakukan pembayaran.
        </p>
      </div>

      <button
        type="button"
        disabled={isReconnecting}
        onClick={handleManualCheck}
        className="px-3 py-1.5 rounded-lg font-medium text-xs bg-amber-600 text-white hover:bg-amber-700 transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-60"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${isReconnecting ? 'animate-spin' : ''}`} />
        <span>{isReconnecting ? 'Memeriksa...' : 'Coba Lagi'}</span>
      </button>
    </div>
  );
};

export default OfflineBanner;
