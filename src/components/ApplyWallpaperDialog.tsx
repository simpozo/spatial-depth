import { Check, Layers, Lock, Smartphone, TabletSmartphone, X } from 'lucide-react';
import {
  WALLPAPER_TARGET_OPTIONS,
  type WallpaperTarget,
} from '../engine/wallpaperStore';

interface ApplyWallpaperDialogProps {
  open: boolean;
  photoTitle: string;
  spatialEnabled: boolean;
  busy?: boolean;
  error?: string | null;
  onSelectTarget: (target: WallpaperTarget) => void;
  onClose: () => void;
}

const TARGET_ICONS: Record<WallpaperTarget, typeof Lock> = {
  lock: Lock,
  home: Smartphone,
  both: Layers,
  cover: TabletSmartphone,
};

export function ApplyWallpaperDialog({
  open,
  photoTitle,
  spatialEnabled,
  busy = false,
  error = null,
  onSelectTarget,
  onClose,
}: ApplyWallpaperDialogProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="apply-dialog-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#171B24] text-[#11141A] dark:text-[#F4F6FA] shadow-2xl border border-black/5 dark:border-white/10 overflow-hidden">
        {/* Mobile grab affordance */}
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-3">
          <div>
            <h2
              id="apply-dialog-title"
              className="text-lg font-bold tracking-tight font-display"
            >
              Definir como fondo de pantalla
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {photoTitle} · {spatialEnabled ? 'Escena Espacial 3D activa' : 'Imagen estándar 2D'}
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Cerrar diálogo"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-4 pb-5 pt-1 space-y-2">
          {busy && <p role="status" className="p-3 text-blue-600">Preparando fondo animado…</p>}
          {error && <p role="alert" className="p-3 text-red-600">{error}</p>}
          <p className="px-2 text-xs text-slate-500 dark:text-slate-400">Inicio y bloqueo guardan escenas independientes. Si Android pide activar el fondo por primera vez, confirma el destino en su selector.</p>
          {WALLPAPER_TARGET_OPTIONS.map((option) => {
            const Icon = TARGET_ICONS[option.id];
            return (
              <button
                key={option.id}
                type="button"
                disabled={busy}
                onClick={() => onSelectTarget(option.id)}
                className="w-full min-h-[64px] flex items-center gap-3.5 px-4 py-3 rounded-2xl text-left bg-[#F4F6FA] dark:bg-[#202634] hover:bg-[#E9EFFB] dark:hover:bg-[#273145] focus-visible:outline-2 focus-visible:outline-[#0381FE] transition-colors group"
              >
                <div className="w-10 h-10 shrink-0 rounded-xl bg-white dark:bg-[#171B24] border border-black/5 dark:border-white/10 flex items-center justify-center text-[#0381FE]">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono tabular-nums text-[#0381FE] font-semibold">
                      {option.index}
                    </span>
                    <span className="text-sm font-semibold text-[#11141A] dark:text-white truncate">
                      {option.label}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                    {option.description}
                  </p>
                </div>
                <Check className="w-4 h-4 shrink-0 text-slate-400 group-hover:text-[#0381FE] transition-colors" />
              </button>
            );
          })}
        </div>

        <div className="px-6 py-3.5 border-t border-black/5 dark:border-white/10 flex items-center justify-between gap-3 bg-[#FAFBFC] dark:bg-[#131720]">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Guardado localmente en One UI 9.0
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-white/10 rounded-full transition-colors whitespace-nowrap shrink-0"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}
