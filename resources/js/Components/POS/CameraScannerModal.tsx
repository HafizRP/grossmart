import React, { useState, useEffect, useRef } from 'react';
import { Modal } from '@/Components/UI/Modal';
import { Button } from '@/Components/UI/Button';
import { sound } from '@/Utils/sound';
import { Flashlight, SwitchCamera, Send, AlertCircle } from 'lucide-react';

export interface CameraScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScanSuccess: (barcode: string) => void;
}

interface BarcodeDetectorType {
  detect(image: ImageBitmapSource): Promise<Array<{ rawValue: string }>>;
}

declare global {
  interface Window {
    BarcodeDetector?: {
      new (options?: { formats: string[] }): BarcodeDetectorType;
      getSupportedFormats?(): Promise<string[]>;
    };
  }
}

export const CameraScannerModal: React.FC<CameraScannerModalProps> = ({
  isOpen,
  onClose,
  onScanSuccess,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [manualInput, setManualInput] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [hasTorch, setHasTorch] = useState<boolean>(false);
  const [isTorchOn, setIsTorchOn] = useState<boolean>(false);
  const scanIntervalRef = useRef<number | null>(null);

  const stopCamera = () => {
    if (scanIntervalRef.current) {
      window.clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  const startBarcodeDetection = () => {
    if (typeof window !== 'undefined' && window.BarcodeDetector) {
      try {
        const detector = new window.BarcodeDetector({
          formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'qr_code', 'upc_a', 'upc_e'],
        });

        scanIntervalRef.current = window.setInterval(async () => {
          if (!videoRef.current || videoRef.current.readyState < 2) return;

          try {
            const barcodes = await detector.detect(videoRef.current);
            if (barcodes.length > 0 && barcodes[0].rawValue) {
              const code = barcodes[0].rawValue.trim();
              sound.playBeep();
              onScanSuccess(code);
              onClose();
            }
          } catch {
            // Frame skip
          }
        }, 250);
      } catch {
        // Fallback
      }
    }
  };

  const startCamera = async () => {
    stopCamera();
    setErrorMessage('');

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setErrorMessage('Kamera tidak didukung pada browser ini. Silakan ketik barcode manual.');
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const track = stream.getVideoTracks()[0];
      if (track && 'getCapabilities' in track) {
        const capabilities = (track as MediaStreamTrack & { getCapabilities?: () => { torch?: boolean } }).getCapabilities?.();
        if (capabilities && 'torch' in capabilities) {
          setHasTorch(true);
        }
      }

      startBarcodeDetection();
    } catch {
      setErrorMessage('Izin kamera ditolak atau sedang digunakan aplikasi lain.');
      sound.playError();
    }
  };

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }

    startCamera();

    return () => {
      stopCamera();
    };
  }, [isOpen, facingMode]);

  const toggleTorch = async () => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (track && 'applyConstraints' in track) {
      try {
        const nextState = !isTorchOn;
        await (track as MediaStreamTrack & { applyConstraints: (c: unknown) => Promise<void> }).applyConstraints({
          advanced: [{ torch: nextState }],
        });
        setIsTorchOn(nextState);
        sound.playClick();
      } catch {
        // Torch unsupported
      }
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualInput.trim()) {
      sound.playBeep();
      onScanSuccess(manualInput.trim());
      setManualInput('');
      onClose();
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Scan Barcode Kamera"
      maxWidth="md"
    >
      <div className="space-y-3.5">
        <div className="relative aspect-video w-full bg-gray-900 rounded-xl overflow-hidden border border-gray-200 dark:border-slate-800 flex items-center justify-center">
          <video
            ref={videoRef}
            playsInline
            muted
            className="w-full h-full object-cover"
          />

          <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-4">
            <div className="relative w-56 h-36 border-2 border-emerald-400 rounded-xl shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]">
              <div className="absolute top-1/2 left-2 right-2 h-0.5 bg-rose-500" />
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-emerald-600 text-white text-xs font-medium px-2.5 py-0.5 rounded-full whitespace-nowrap">
                Arahkan ke barcode
              </div>
            </div>
          </div>

          <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
            {hasTorch && (
              <button
                type="button"
                onClick={toggleTorch}
                className={`p-2 rounded-lg cursor-pointer ${isTorchOn ? 'bg-amber-400 text-gray-900' : 'bg-black/60 text-white'}`}
                title="Lampu Kilat"
              >
                <Flashlight className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
              }}
              className="p-2 rounded-lg bg-black/60 text-white cursor-pointer hover:bg-black/80"
              title="Ganti Kamera"
            >
              <SwitchCamera className="w-4 h-4" />
            </button>
          </div>
        </div>

        {errorMessage && (
          <div className="p-2.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-lg text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleManualSubmit} className="space-y-1.5 pt-2 border-t border-gray-200 dark:border-slate-800">
          <label htmlFor="manual-barcode-input" className="block text-xs font-medium text-gray-600 dark:text-slate-400">
            Atau ketik kode barcode / SKU secara manual
          </label>
          <div className="flex gap-2">
            <input
              id="manual-barcode-input"
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder="Contoh: 8999999123456"
              className="flex-1 h-9 px-3 text-sm bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-700 rounded-lg text-gray-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
            />
            <Button type="submit" variant="primary" size="sm" soundFeedback="beep">
              <Send className="w-3.5 h-3.5" />
              <span>Cari</span>
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
};

export default CameraScannerModal;
