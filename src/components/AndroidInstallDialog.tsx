import { Download, Smartphone, Terminal, X } from 'lucide-react';

interface AndroidInstallDialogProps {
  open: boolean;
  isPWAInstallable: boolean;
  isPWAInstalled: boolean;
  isNativeAndroid: boolean;
  onInstallPWA: () => void;
  onClose: () => void;
}

export function AndroidInstallDialog({
  open,
  isPWAInstallable,
  isPWAInstalled,
  isNativeAndroid,
  onInstallPWA,
  onClose,
}: AndroidInstallDialogProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="android-apk-dialog-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#171B24] text-[#11141A] dark:text-[#F4F6FA] shadow-2xl border border-black/5 dark:border-white/10 overflow-hidden">
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-3">
          <div>
            <h2
              id="android-apk-dialog-title"
              className="text-lg font-bold tracking-tight font-display"
            >
              Instalar en Samsung / APK Android
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Proyecto Android One UI 9.0 (API 35) y PWA sin conexión listos para tu dispositivo.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana de instalación Android"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-4 space-y-4">
          {/* Option 1: Instant Samsung Install (PWA) */}
          {!isNativeAndroid && (
            <div className="rounded-2xl bg-[#F4F6FA] dark:bg-[#202634] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Smartphone className="w-4 h-4 text-[#0381FE]" />
                  <span>Instalar ahora en Samsung (App sin conexión)</span>
                </div>
                {isPWAInstalled && (
                  <span className="text-xs font-semibold text-[#0381FE]">Instalada</span>
                )}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {isPWAInstallable
                  ? 'Instala la app directamente en tu pantalla de inicio de One UI sin navegador ni descargas externas.'
                  : 'En Samsung Internet o Chrome toca el menú (⋮) y elige «Instalar aplicación» o «Añadir a pantalla de inicio».'}
              </p>
              {isPWAInstallable && !isPWAInstalled && (
                <button
                  type="button"
                  onClick={onInstallPWA}
                  className="min-h-[44px] w-full px-4 py-2.5 rounded-full bg-[#0381FE] hover:bg-[#006CE0] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Instalar en mi Samsung
                </button>
              )}
            </div>
          )}

          {/* Option 2: Native APK Build Instructions */}
          <div className="rounded-2xl bg-[#F4F6FA] dark:bg-[#202634] p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Terminal className="w-4 h-4 text-[#0381FE]" />
              <span>Compilar archivo .apk nativo (con WallpaperManager)</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              El repositorio ya incluye el proyecto nativo en la carpeta <strong>/android</strong> (Kotlin + puente <code className="font-mono">SamsungWallpaperBridge</code> para aplicar fondos reales en bloqueo, inicio, ambos y cubierta) y el flujo automático de GitHub Actions.
            </p>
            <ol className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 list-decimal list-inside">
              <li>
                Ejecuta <code className="font-mono text-[#11141A] dark:text-white">npm run android:sync</code> para empaquetar el código web en Android.
              </li>
              <li>
                Abre la carpeta <code className="font-mono text-[#11141A] dark:text-white">android/</code> en Android Studio y pulsa <strong>Build → Build APK(s)</strong>.
              </li>
              <li>
                O sube el proyecto a GitHub y ejecuta la acción <strong>Build Samsung One UI Android APK</strong> para descargar <code className="font-mono text-[#11141A] dark:text-white">app-debug.apk</code> sin instalar Android Studio.
              </li>
            </ol>
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-black/5 dark:border-white/10 flex items-center justify-end bg-[#FAFBFC] dark:bg-[#131720]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-white/10 rounded-full transition-colors"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
