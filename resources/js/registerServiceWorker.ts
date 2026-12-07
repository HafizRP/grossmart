/**
 * PWA Service Worker Registration & Cache Reset Handler
 */

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

let deferredInstallPrompt: BeforeInstallPromptEvent | null = null;
const installListeners: Array<(canInstall: boolean) => void> = [];

export function initPWA(): void {
  if (typeof window === 'undefined') return;

  // Tangkap event instalasi browser (PWA install prompt)
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e as BeforeInstallPromptEvent;
    installListeners.forEach((listener) => listener(true));
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    installListeners.forEach((listener) => listener(false));
  });

  // Di localhost / development, bersihkan cache service worker agar perubahan selalu langsung tampil
  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    if ('caches' in window) {
      caches.keys().then((names) => {
        for (const name of names) {
          caches.delete(name);
        }
      });
    }
  }

  // Registrasi Service Worker dengan auto-update
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => {
          reg.update();
          reg.addEventListener('updatefound', () => {
            const installing = reg.installing;
            if (installing) {
              installing.addEventListener('statechange', () => {
                if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                  window.location.reload();
                }
              });
            }
          });
        })
        .catch(() => {});
    });
  }
}

export function promptPWAInstall(): Promise<boolean> {
  if (!deferredInstallPrompt) {
    return Promise.resolve(false);
  }

  return deferredInstallPrompt.prompt().then(() => {
    return deferredInstallPrompt!.userChoice.then((choiceResult) => {
      deferredInstallPrompt = null;
      installListeners.forEach((listener) => listener(false));
      return choiceResult.outcome === 'accepted';
    });
  });
}

export function isPWAInstallAvailable(): boolean {
  return deferredInstallPrompt !== null;
}

export function subscribePWAInstall(callback: (canInstall: boolean) => void): () => void {
  installListeners.push(callback);
  callback(deferredInstallPrompt !== null);
  return () => {
    const idx = installListeners.indexOf(callback);
    if (idx !== -1) installListeners.splice(idx, 1);
  };
}

export const subscribeInstallPrompt = subscribePWAInstall;
