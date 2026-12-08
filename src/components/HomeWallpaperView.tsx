import {
  Compass,
  Download,
  Layers,
  Lock,
  Moon,
  ShieldCheck,
  Smartphone,
  Sun,
  TabletSmartphone,
} from 'lucide-react';
import { SpatialCanvas } from './SpatialCanvas';
import {
  getWallpaperById,
  type ActiveWallpapersState,
  type SavedSpatialWallpaper,
} from '../engine/wallpaperStore';

interface HomeWallpaperViewProps {
  wallpapersState: ActiveWallpapersState;
  gyroActive: boolean;
  gyroStatusMessage: string | null;
  isDark: boolean;
  isNativeAndroid: boolean;
  lastAppliedNotice: string | null;
  onAddNewWallpaper: () => void;
  onEditSavedWallpaper: (wallpaper: SavedSpatialWallpaper) => void;
  onToggleGyro: () => void;
  onToggleTheme: () => void;
  onOpenAndroidModal: () => void;
}

export function HomeWallpaperView({
  wallpapersState,
  gyroActive,
  gyroStatusMessage,
  isDark,
  isNativeAndroid,
  lastAppliedNotice,
  onAddNewWallpaper: _onAddNewWallpaper,
  onEditSavedWallpaper,
  onToggleGyro,
  onToggleTheme,
  onOpenAndroidModal,
}: HomeWallpaperViewProps) {
  const lockWallpaper = getWallpaperById(wallpapersState, wallpapersState.lockScreenId);
  const homeWallpaper = getWallpaperById(wallpapersState, wallpapersState.homeScreenId);
  const coverWallpaper = getWallpaperById(wallpapersState, wallpapersState.coverScreenId);

  return (
    <div className="space-y-8">
      {/* One UI 9.0 Hero Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Samsung Android One UI 9.0 · Actualización 5 nov 2026 · Privacidad en el dispositivo
          </p>
          <h1 className="mt-1.5 text-3xl sm:text-4xl font-bold tracking-tight font-display text-[#11141A] dark:text-white">
            Fondo de pantalla
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            Convierte cualquier fotografía 2D en una escena espacial 3D con mapa de profundidad local, segmentación de capas y parallax en tiempo real.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          {!isNativeAndroid && (
            <button
              type="button"
              onClick={onOpenAndroidModal}
              className="min-h-[44px] px-4 py-2 rounded-full bg-white dark:bg-[#171B24] border border-black/5 dark:border-white/10 text-xs font-semibold text-[#11141A] dark:text-white hover:bg-slate-100 dark:hover:bg-[#202634] flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4 text-[#0381FE]" />
              Instalar / APK
            </button>
          )}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            className="min-h-[44px] px-4 py-2 rounded-full bg-white dark:bg-[#171B24] border border-black/5 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#202634] flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            {isDark ? 'Modo claro' : 'Modo oscuro'}
          </button>
        </div>
      </div>

      {/* Confirmation banner after applying a wallpaper */}
      {lastAppliedNotice && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl bg-[#0381FE]/10 dark:bg-[#0381FE]/15 border border-[#0381FE]/25 px-5 py-3.5 flex items-center justify-between gap-4"
        >
          <p className="text-sm font-medium text-[#0057B3] dark:text-[#7BB9FF]">
            {lastAppliedNotice}
          </p>
          <span className="text-xs font-medium text-[#0381FE] whitespace-nowrap shrink-0">
            Aplicado localmente
          </span>
        </div>
      )}

      {/* Main 12-col One UI Studio Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 8 cols: Active Samsung Galaxy Screens (Lock, Home, Cover) */}
        <section
          aria-label="Pantallas activas del dispositivo"
          className="lg:col-span-8 rounded-3xl bg-white dark:bg-[#151922] border border-black/5 dark:border-white/8 p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold tracking-tight font-display">
                Pantallas activas
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Inclina tu Samsung o desliza el cursor sobre cada vista para comprobar el efecto parallax 3D.
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleGyro}
              className={`min-h-[40px] px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto ${
                gyroActive
                  ? 'bg-[#0381FE] text-white'
                  : 'bg-[#F2F4F8] dark:bg-[#1E2432] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#262E40]'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              {gyroActive ? 'Giroscopio activo' : 'Activar giroscopio'}
            </button>
          </div>

          {gyroStatusMessage && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {gyroStatusMessage}
            </p>
          )}

          {/* 3-Screen Active Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {/* 1. Pantalla de bloqueo */}
            {lockWallpaper && (
              <div className="flex flex-col space-y-2.5" data-testid="active-lock-card">
                <div className="relative aspect-[9/17] rounded-[26px] p-1.5 bg-[#1B1F2A] shadow-md">
                  <SpatialCanvas
                    src={lockWallpaper.src}
                    title={lockWallpaper.title}
                    spatial={lockWallpaper.spatial}
                    variant="lock"
                    gyroActive={gyroActive}
                    testId="lock-screen-canvas"
                    className="w-full h-full rounded-[20px]"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 px-1">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-[#11141A] dark:text-white">
                      <Lock className="w-3.5 h-3.5 text-[#0381FE] shrink-0" />
                      <span className="truncate">Pantalla de bloqueo</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {lockWallpaper.title} · {lockWallpaper.spatial.enabled ? 'Escena Espacial' : '2D'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEditSavedWallpaper(lockWallpaper)}
                    aria-label={`Editar fondo de Pantalla de bloqueo ${lockWallpaper.title}`}
                    className="min-h-[36px] px-3 py-1.5 rounded-full text-xs font-semibold text-[#0381FE] hover:bg-[#0381FE]/10 transition-colors whitespace-nowrap shrink-0"
                  >
                    Editar
                  </button>
                </div>
              </div>
            )}

            {/* 2. Pantalla de inicio */}
            {homeWallpaper && (
              <div className="flex flex-col space-y-2.5" data-testid="active-home-card">
                <div className="relative aspect-[9/17] rounded-[26px] p-1.5 bg-[#1B1F2A] shadow-md">
                  <SpatialCanvas
                    src={homeWallpaper.src}
                    title={homeWallpaper.title}
                    spatial={homeWallpaper.spatial}
                    variant="home"
                    gyroActive={gyroActive}
                    testId="home-screen-canvas"
                    className="w-full h-full rounded-[20px]"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 px-1">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-[#11141A] dark:text-white">
                      <Smartphone className="w-3.5 h-3.5 text-[#0381FE] shrink-0" />
                      <span className="truncate">Pantalla de inicio</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {homeWallpaper.title} · {homeWallpaper.spatial.enabled ? 'Escena Espacial' : '2D'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEditSavedWallpaper(homeWallpaper)}
                    aria-label={`Editar fondo de Pantalla de inicio ${homeWallpaper.title}`}
                    className="min-h-[36px] px-3 py-1.5 rounded-full text-xs font-semibold text-[#0381FE] hover:bg-[#0381FE]/10 transition-colors whitespace-nowrap shrink-0"
                  >
                    Editar
                  </button>
                </div>
              </div>
            )}

            {/* 3. Pantalla de cubierta */}
            {coverWallpaper && (
              <div className="flex flex-col space-y-2.5" data-testid="active-cover-card">
                <div className="flex-1 flex flex-col justify-between">
                  <div className="relative aspect-[9/17] rounded-[26px] p-1.5 bg-[#1B1F2A] shadow-md">
                    <SpatialCanvas
                      src={coverWallpaper.src}
                      title={coverWallpaper.title}
                      spatial={coverWallpaper.spatial}
                      variant="cover"
                      gyroActive={gyroActive}
                      testId="cover-screen-canvas"
                      className="w-full h-full rounded-[20px]"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 px-1">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-[#11141A] dark:text-white">
                      <TabletSmartphone className="w-3.5 h-3.5 text-[#0381FE] shrink-0" />
                      <span className="truncate">Pantalla de cubierta</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {coverWallpaper.title} · {coverWallpaper.spatial.enabled ? 'Escena Espacial' : '2D'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEditSavedWallpaper(coverWallpaper)}
                    aria-label={`Editar fondo de Pantalla de cubierta ${coverWallpaper.title}`}
                    className="min-h-[36px] px-3 py-1.5 rounded-full text-xs font-semibold text-[#0381FE] hover:bg-[#0381FE]/10 transition-colors whitespace-nowrap shrink-0"
                  >
                    Editar
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right 4 cols: On-device Spatial Pipeline & Step-by-Step Guide */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="rounded-3xl bg-white dark:bg-[#151922] border border-black/5 dark:border-white/8 p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-lg font-bold tracking-tight font-display">
                Motor espacial local
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Cada etapa se ejecuta directamente en el procesador neuronal de tu Samsung sin enviar fotos a servidores externos.
              </p>
            </div>

            <ol className="space-y-4">
              <li className="flex items-start gap-3">
                <span className="w-6 h-6 shrink-0 rounded-full bg-[#0381FE]/12 text-[#0381FE] text-xs font-mono font-semibold flex items-center justify-center tabular-nums">
                  1
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-[#11141A] dark:text-white">
                    Mapa de profundidad (SHARP)
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Estima la distancia de cada píxel a partir de fotos 2D estándar analizando enfoque, contraste y perspectiva.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <span className="w-6 h-6 shrink-0 rounded-full bg-[#0381FE]/12 text-[#0381FE] text-xs font-mono font-semibold flex items-center justify-center tabular-nums">
                  2
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-[#11141A] dark:text-white">
                    Segmentación de capas
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Separa el primer plano del fondo y reconstruye los bordes ocultos detrás del sujeto para evitar huecos.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <span className="w-6 h-6 shrink-0 rounded-full bg-[#0381FE]/12 text-[#0381FE] text-xs font-mono font-semibold flex items-center justify-center tabular-nums">
                  3
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-[#11141A] dark:text-white">
                    Parallax en tiempo real
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    El giroscopio y el acelerómetro desplazan cada capa a distinta velocidad logrando una profundidad 3D realista.
                  </p>
                </div>
              </li>
            </ol>

            <div className="pt-4 border-t border-black/5 dark:border-white/8 flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
              <ShieldCheck className="w-4 h-4 text-[#0381FE] shrink-0" />
              <span>Privacidad intacta · Ninguna imagen sale del dispositivo</span>
            </div>
          </div>

          <div className="rounded-3xl bg-white dark:bg-[#151922] border border-black/5 dark:border-white/8 p-5 sm:p-6 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold font-display">
              <Layers className="w-4 h-4 text-[#0381FE]" />
              <span>Cómo crear tu fondo 3D</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Toca <strong>Añadir fondo nuevo</strong>, elige <strong>Fotos</strong> en la esquina superior izquierda, selecciona tu imagen y pulsa el icono hexagonal de <strong>Escena Espacial</strong> en la esquina inferior derecha de la vista previa.
            </p>
          </div>
        </aside>
      </div>

      {/* Saved Spatial Wallpapers History */}
      <section aria-label="Fondos espaciales guardados" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-bold tracking-tight font-display">
            Fondos recientes
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {wallpapersState.savedWallpapers.length} guardados en este dispositivo
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {wallpapersState.savedWallpapers.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onEditSavedWallpaper(item)}
              className="group relative aspect-[9/15] rounded-2xl overflow-hidden bg-slate-200 dark:bg-[#1C212E] text-left focus-visible:outline-2 focus-visible:outline-[#0381FE]"
            >
              <img
                src={item.src}
                alt={item.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
              />
              <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/85 via-black/45 to-transparent">
                <p className="text-xs font-semibold text-white truncate">{item.title}</p>
                <p className="mt-0.5 text-[11px] text-white/75 truncate">
                  {item.spatial.enabled ? 'Escena 3D' : '2D'} · {item.appliedAt}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
