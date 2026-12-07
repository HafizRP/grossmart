import React, { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import { OwnerLayout } from '@/Layouts/OwnerLayout';
import { Button } from '@/Components/UI/Button';
import { Card, PageHeader } from '@/Components/UI/Card';
import { sound } from '@/Utils/sound';
import { useToast } from '@/Components/UI/Toast';
import { promptPWAInstall } from '@/registerServiceWorker';
import { Volume2, Bell, AlertCircle, CheckCircle2, Smartphone, Store } from 'lucide-react';

export interface StoreSettings {
  store_name: string;
  store_address: string;
  store_phone: string;
  receipt_footer: string;
  cash_rounding: boolean;
  idle_timeout_minutes: number;
}

export interface SettingsIndexProps {
  settings: StoreSettings;
  is_owner?: boolean;
  user_name?: string;
}

export const SettingsIndex: React.FC<SettingsIndexProps> = ({
  settings = {
    store_name: 'GROSSMART TOKO KELONTONG',
    store_address: 'Jl. Raya Desa No. 12',
    store_phone: '081234567890',
    receipt_footer: 'Barang yang sudah dibeli dapat ditukar 1x24 jam dengan membawa nota.',
    cash_rounding: true,
    idle_timeout_minutes: 45,
  },
  is_owner = true,
  user_name = 'Pemilik Toko',
}) => {
  const toast = useToast();
  const [storeName, setStoreName] = useState<string>(settings.store_name);
  const [storeAddress, setStoreAddress] = useState<string>(settings.store_address);
  const [storePhone, setStorePhone] = useState<string>(settings.store_phone);
  const [receiptFooter, setReceiptFooter] = useState<string>(settings.receipt_footer);
  const [cashRounding, setCashRounding] = useState<boolean>(settings.cash_rounding);
  const [idleTimeout, setIdleTimeout] = useState<number>(settings.idle_timeout_minutes);

  const [volume, setVolumeState] = useState<number>(sound.volume);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolumeState(val);
    sound.setVolume(val);
  };

  const handleTestSound = (type: 'beep' | 'error' | 'chime') => {
    if (type === 'beep') sound.playBeep();
    if (type === 'error') sound.playError();
    if (type === 'chime') sound.playChime();
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    sound.playClick();
    setIsSaving(true);

    router.post(
      '/owner/settings',
      {
        store_name: storeName,
        store_address: storeAddress,
        store_phone: storePhone,
        receipt_footer: receiptFooter,
        cash_rounding: cashRounding,
        idle_timeout_minutes: idleTimeout,
      },
      {
        onSuccess: () => {
          setIsSaving(false);
          sound.playChime();
          toast.success('Pengaturan toko berhasil disimpan');
        },
        onError: (errors) => {
          setIsSaving(false);
          sound.playError();
          const errFirst = Object.values(errors)[0];
          toast.error(typeof errFirst === 'string' ? errFirst : 'Gagal menyimpan pengaturan');
        },
      }
    );
  };

  return (
    <OwnerLayout title="Pengaturan Toko" userName={user_name}>
      <Head title="Pengaturan Toko - Grossmart" />

      <div className="max-w-4xl space-y-4">
        <PageHeader
          title="Pengaturan Aplikasi & Toko"
          description="Atur identitas toko pada struk belanja, suara kasir, dan pemasangan aplikasi di perangkat."
        />

        {/* Audio Kasir */}
        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-sm font-semibold text-gray-900 dark:text-slate-100">
              Suara Tombol &amp; Scan Kasir
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
            <div>
              <div className="flex justify-between text-xs text-gray-500 dark:text-slate-400 mb-1.5 font-medium">
                <span>Volume Suara</span>
                <span className="text-gray-900 dark:text-slate-100 tabular-nums">{Math.round(volume * 100)}%</span>
              </div>
              <input
                id="volume-range-input"
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={volume}
                onChange={handleVolumeChange}
                className="w-full h-2 bg-gray-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-600"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => handleTestSound('beep')}>
                <Bell className="w-3.5 h-3.5 text-gray-500" />
                <span>Tes Scan</span>
              </Button>
              <Button variant="secondary" size="sm" onClick={() => handleTestSound('error')}>
                <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
                <span>Tes Peringatan</span>
              </Button>
              <Button variant="secondary" size="sm" onClick={() => handleTestSound('chime')}>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Tes Selesai</span>
              </Button>
            </div>
          </div>
        </Card>

        {/* Pemasangan Aplikasi */}
        <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-sm font-semibold text-gray-900 dark:text-slate-100">
                Pasang di Layar Utama Perangkat
              </h2>
            </div>
            <p className="text-xs text-gray-500 dark:text-slate-400">
              Jalankan Grossmart sebagai aplikasi layar penuh di tablet atau HP kasir.
            </p>
          </div>

          <Button variant="secondary" size="sm" onClick={promptPWAInstall}>
            <Smartphone className="w-3.5 h-3.5" />
            <span>Pasang Aplikasi</span>
          </Button>
        </Card>

        {/* Identitas Toko */}
        {is_owner && (
          <Card>
            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div className="flex items-center gap-2">
                <Store className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-sm font-semibold text-gray-900 dark:text-slate-100">
                  Identitas Toko &amp; Nota Kasir
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label htmlFor="store-name-input" className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                    Nama Toko
                  </label>
                  <input
                    id="store-name-input"
                    type="text"
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    placeholder="Contoh: GROSSMART TOKO KELONTONG"
                    required
                    className="w-full h-10 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg px-3 text-sm text-gray-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="store-address-input" className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                    Alamat Lengkap Toko
                  </label>
                  <input
                    id="store-address-input"
                    type="text"
                    value={storeAddress}
                    onChange={(e) => setStoreAddress(e.target.value)}
                    placeholder="Contoh: Jl. Raya Desa No. 12"
                    required
                    className="w-full h-10 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg px-3 text-sm text-gray-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label htmlFor="store-phone-input" className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                    Nomor HP / WhatsApp
                  </label>
                  <input
                    id="store-phone-input"
                    type="text"
                    value={storePhone}
                    onChange={(e) => setStorePhone(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    required
                    className="w-full h-10 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg px-3 text-sm text-gray-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label htmlFor="idle-timeout-input" className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                    Kunci Sesi Otomatis (Menit)
                  </label>
                  <input
                    id="idle-timeout-input"
                    type="number"
                    min="5"
                    max="240"
                    value={idleTimeout}
                    onChange={(e) => setIdleTimeout(parseInt(e.target.value, 10) || 45)}
                    required
                    className="w-full h-10 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg px-3 text-sm text-gray-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600 tabular-nums"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="receipt-footer-input" className="block text-xs font-medium text-gray-600 dark:text-slate-400 mb-1">
                    Catatan Kaki Struk
                  </label>
                  <input
                    id="receipt-footer-input"
                    type="text"
                    value={receiptFooter}
                    onChange={(e) => setReceiptFooter(e.target.value)}
                    placeholder="Contoh: Terima kasih sudah berbelanja."
                    required
                    className="w-full h-10 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg px-3 text-sm text-gray-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
                  />
                </div>

                <div className="sm:col-span-2 pt-1">
                  <label className="flex items-start gap-2.5 p-3 bg-gray-50 dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-xl cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cashRounding}
                      onChange={(e) => setCashRounding(e.target.checked)}
                      className="w-4 h-4 mt-0.5 rounded text-emerald-600 border-gray-300 dark:border-slate-700 dark:bg-slate-900 focus:ring-emerald-500"
                    />
                    <div>
                      <span className="text-sm font-medium text-gray-900 dark:text-slate-100 block">
                        Pembulatan Kembalian Tunai Otomatis
                      </span>
                      <span className="text-xs text-gray-500 dark:text-slate-400 block mt-0.5">
                        Bulatkan tagihan tunai ke kelipatan Rp 100 terdekat saat pembayaran.
                      </span>
                    </div>
                  </label>
                </div>
              </div>

              <div className="flex justify-end pt-3 border-t border-gray-200 dark:border-slate-800">
                <Button type="submit" variant="primary" size="md" isLoading={isSaving}>
                  Simpan Perubahan
                </Button>
              </div>
            </form>
          </Card>
        )}
      </div>
    </OwnerLayout>
  );
};

export default SettingsIndex;
