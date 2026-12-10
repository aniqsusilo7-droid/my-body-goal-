import React, { useState } from 'react';
import { Download, Smartphone, X, CheckCircle2 } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallModalButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return (
      <span className="text-xs font-semibold text-teal-700 dark:text-teal-400 whitespace-nowrap shrink-0">
        Terinstal di Perangkat
      </span>
    );
  }

  const handleTrigger = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleTrigger}
        className="min-h-[44px] px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 via-teal-600 to-emerald-600 hover:from-indigo-500 hover:to-emerald-500 text-white text-xs font-semibold flex items-center gap-2 shadow-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Install di Android</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-slate-800 p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-teal-600 flex items-center justify-center text-white shadow-sm">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3
                    id="pwa-install-title"
                    className="text-base font-bold text-slate-900 dark:text-white"
                  >
                    Cara Install Aplikasi di Android & iOS
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Progressive Web App (PWA) siap dipasang ke layar utama HP
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Tutup panduan instalasi"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-sm text-slate-700 dark:text-slate-300">
              {!isIOS ? (
                <div className="rounded-xl bg-indigo-50/50 dark:bg-slate-800/60 p-4 space-y-2.5 border border-indigo-200/80 dark:border-slate-700">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    Langkah Install di Chrome Android:
                  </p>
                  <ol className="list-decimal list-inside space-y-1.5 text-xs leading-relaxed">
                    <li>
                      Buka aplikasi ini langsung di browser <strong>Google Chrome</strong> pada HP Android Anda.
                    </li>
                    <li>
                      Ketuk ikon menu <strong>Titik Tiga (⋮)</strong> di pojok kanan atas browser.
                    </li>
                    <li>
                      Pilih <strong>&ldquo;Tambahkan ke layar utama&rdquo;</strong> atau{' '}
                      <strong>&ldquo;Install aplikasi&rdquo;</strong>.
                    </li>
                    <li>
                      Aplikasi <strong>AILO GOALS</strong> akan muncul di daftar aplikasi Android Anda dengan mode layar penuh dan dukungan alarm notifikasi.
                    </li>
                  </ol>
                </div>
              ) : (
                <div className="rounded-xl bg-indigo-50/50 dark:bg-slate-800/60 p-4 space-y-2.5 border border-indigo-200/80 dark:border-slate-700">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    Langkah Install di Safari iPhone / iPad:
                  </p>
                  <ol className="list-decimal list-inside space-y-1.5 text-xs leading-relaxed">
                    <li>
                      Ketuk tombol <strong>Bagikan (Share)</strong> di bilah bawah Safari.
                    </li>
                    <li>
                      Gulir ke bawah lalu pilih <strong>&ldquo;Add to Home Screen&rdquo;</strong>.
                    </li>
                    <li>
                      Ketuk <strong>Add</strong> di pojok kanan atas.
                    </li>
                  </ol>
                </div>
              )}

              <div className="flex items-center gap-2 text-xs font-semibold text-teal-700 dark:text-teal-400">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Mendukung mode offline, grafik progres lokal, dan alarm puasa IF.</span>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-600 text-white text-xs font-semibold hover:opacity-95 transition-opacity cursor-pointer"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
