import React, { useState } from 'react';
import { Modal } from '@/Components/UI/Modal';
import { Button } from '@/Components/UI/Button';
import { HeldCart, CartItem } from '@/types/pos';
import { formatRupiah, formatTanggalWaktu } from '@/Utils/format';
import { sound } from '@/Utils/sound';
import { Pause, Play, Trash2, Clock } from 'lucide-react';

export interface HeldCartsModalProps {
  isOpen: boolean;
  onClose: () => void;
  heldCarts: HeldCart[];
  currentItems: CartItem[];
  onHoldCurrentCart: (note: string) => void;
  onRestoreCart: (heldCart: HeldCart) => void;
  onDeleteHeldCart: (heldCartId: string) => void;
}

export const HeldCartsModal: React.FC<HeldCartsModalProps> = ({
  isOpen,
  onClose,
  heldCarts,
  currentItems,
  onHoldCurrentCart,
  onRestoreCart,
  onDeleteHeldCart,
}) => {
  const [noteInput, setNoteInput] = useState<string>('');
  const [isParkingCurrent, setIsParkingCurrent] = useState<boolean>(false);

  const handleParkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (currentItems.length === 0) return;

    sound.playBeep();
    onHoldCurrentCart(noteInput.trim() || 'Antrean Tersimpan');
    setNoteInput('');
    setIsParkingCurrent(false);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Antrean Keranjang Tersimpan"
      maxWidth="lg"
      footer={
        <div className="flex justify-between w-full">
          {currentItems.length > 0 && !isParkingCurrent && (
            <Button
              variant="warning"
              size="md"
              soundFeedback="click"
              onClick={() => setIsParkingCurrent(true)}
            >
              <Pause className="w-4 h-4" />
              <span>Simpan Keranjang Ini</span>
            </Button>
          )}
          <Button
            variant="secondary"
            size="md"
            soundFeedback="click"
            onClick={onClose}
            className="ml-auto"
          >
            Tutup
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {isParkingCurrent && currentItems.length > 0 && (
          <form onSubmit={handleParkSubmit} className="p-3.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                <Pause className="w-3.5 h-3.5" />
                <span>Simpan Sementara Keranjang Aktif</span>
              </span>
              <button
                type="button"
                onClick={() => setIsParkingCurrent(false)}
                className="text-xs text-gray-500 hover:text-gray-800 dark:text-slate-400"
              >
                Batal
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-slate-300 mb-1">
                Catatan Pengingat (Nama Pembeli / Keterangan)
              </label>
              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Contoh: Ibu Ani ambil barang tambahan"
                className="w-full h-9 px-3 text-sm bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg text-gray-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
                autoFocus
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setIsParkingCurrent(false)}>
                Batal
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Simpan Antrean
              </Button>
            </div>
          </form>
        )}

        <div className="space-y-2">
          {heldCarts.length === 0 ? (
            <div className="p-8 text-center bg-gray-50 dark:bg-slate-950 rounded-xl border border-dashed border-gray-300 dark:border-slate-800 text-gray-500 dark:text-slate-400">
              <Clock className="w-8 h-8 mx-auto mb-2 text-gray-400" />
              <p className="text-sm font-semibold text-gray-700 dark:text-slate-200">
                Belum Ada Antrean Tersimpan
              </p>
              <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">
                Simpan keranjang sementara jika pembeli ingin menambah barang atau menunda pembayaran.
              </p>
            </div>
          ) : (
            heldCarts.map((hc) => {
              const totalItems = hc.items.reduce((s, it) => s + it.quantity, 0);
              const grandTotal = hc.items.reduce((s, it) => s + it.subtotal, 0);

              return (
                <div
                  key={hc.id}
                  className="p-3 bg-gray-50 dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-xl flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-sm font-semibold text-gray-900 dark:text-slate-100">
                        {hc.note || 'Tanpa Catatan'}
                      </span>
                      <span className="text-xs text-gray-400">
                        {formatTanggalWaktu(hc.held_at)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-slate-400">
                      <span>{totalItems} item</span>
                      <span>&bull;</span>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {formatRupiah(grandTotal)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        sound.playBeep();
                        onRestoreCart(hc);
                        onClose();
                      }}
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Lanjutkan</span>
                    </Button>

                    <button
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        if (window.confirm('Hapus antrean keranjang tersimpan ini?')) {
                          onDeleteHeldCart(hc.id);
                        }
                      }}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                      title="Hapus antrean"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
};

export default HeldCartsModal;
