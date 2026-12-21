import { useEffect, useState } from 'react';
import { AndroidInstallDialog } from './components/AndroidInstallDialog';
import { ApplyWallpaperDialog } from './components/ApplyWallpaperDialog';
import { HomeWallpaperView } from './components/HomeWallpaperView';
import { PhotoPickerView } from './components/PhotoPickerView';
import { PreviewStudioView } from './components/PreviewStudioView';
import {
  applyWallpaperViaNativeBridge,
  isNativeAndroidRuntime,
} from './engine/androidBridge';
import { INITIAL_WALLPAPERS_STATE, SAMPLE_PHOTOS } from './engine/catalog';
import { processImageForSpatialScene } from './engine/processImage';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  applyWallpaperToTargets,
  DEFAULT_SPATIAL_SETTINGS,
  deserializeWallpapersState,
  serializeWallpapersState,
  STORAGE_KEY,
  WALLPAPER_TARGET_OPTIONS,
  type ActiveWallpapersState,
  type PhotoItem,
  type SavedSpatialWallpaper,
  type SpatialSettings,
  type WallpaperTarget,
} from './engine/wallpaperStore';

type AppView = 'home' | 'picker' | 'preview';

export default function App() {
  const [view, setView] = useState<AppView>('home');
  const [photos, setPhotos] = useState<PhotoItem[]>(SAMPLE_PHOTOS);
  const [selectedPhoto, setSelectedPhoto] = useState<PhotoItem>(SAMPLE_PHOTOS[0]);
  const [previewInitialSettings, setPreviewInitialSettings] = useState<SpatialSettings>(
    DEFAULT_SPATIAL_SETTINGS,
  );
  const [pendingApply, setPendingApply] = useState<{
    settings: SpatialSettings;
    separationScore: number;
  } | null>(null);
  const [isApplyDialogOpen, setIsApplyDialogOpen] = useState(false);
  const [isAndroidModalOpen, setIsAndroidModalOpen] = useState(false);
  const [lastAppliedNotice, setLastAppliedNotice] = useState<string | null>(null);
  const [gyroActive, setGyroActive] = useState(false);
  const [gyroStatusMessage, setGyroStatusMessage] = useState<string | null>(null);
  const [isDark, setIsDark] = useState(false);
  const { isInstallable: isPWAInstallable, isInstalled: isPWAInstalled, install: installPWA } =
    usePWAInstall();
  const isNativeAndroid = isNativeAndroidRuntime();

  const [wallpapersState, setWallpapersState] = useState<ActiveWallpapersState>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return deserializeWallpapersState(raw, INITIAL_WALLPAPERS_STATE);
    } catch {
      return INITIAL_WALLPAPERS_STATE;
    }
  });

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  // Persist wallpaper assignments locally on device
  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        serializeWallpapersState(wallpapersState),
      );
    } catch {
      // Ignore quota exceeded on very large custom dataURLs; in-memory state stays intact
    }
  }, [wallpapersState]);

  const handleToggleGyro = async () => {
    if (gyroActive) {
      setGyroActive(false);
      setGyroStatusMessage(null);
      return;
    }

    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setGyroStatusMessage(
        'Este navegador no expone giroscopio; usa el cursor o la simulación de inclinación.',
      );
      return;
    }

    const DeviceOrientationWithPerm = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };

    if (typeof DeviceOrientationWithPerm.requestPermission === 'function') {
      try {
        const perm = await DeviceOrientationWithPerm.requestPermission();
        if (perm === 'granted') {
          setGyroActive(true);
          setGyroStatusMessage('Giroscopio conectado. Inclina tu dispositivo para ver el efecto 3D.');
        } else {
          setGyroStatusMessage('Permiso de sensores denegado; puedes usar el arrastre táctil.');
        }
      } catch {
        setGyroStatusMessage('No se pudo solicitar el giroscopio en este contexto.');
      }
    } else {
      setGyroActive(true);
      setGyroStatusMessage(
        'Sensores de movimiento listos. Inclina tu Samsung o desliza sobre la vista previa.',
      );
    }
  };

  const handleSelectPhoto = (photo: PhotoItem) => {
    setSelectedPhoto(photo);
    setPreviewInitialSettings({ ...DEFAULT_SPATIAL_SETTINGS, enabled: false });
    setView('preview');
  };

  const handleUploadPhoto = (photo: PhotoItem) => {
    setPhotos((prev) => [photo, ...prev]);
  };

  const handleEditSavedWallpaper = (wallpaper: SavedSpatialWallpaper) => {
    const matched = photos.find((p) => p.id === wallpaper.photoId);
    const photoItem: PhotoItem = matched ?? {
      id: wallpaper.photoId,
      title: wallpaper.title,
      subtitle: 'Fondo guardado localmente',
      category: 'Retratos',
      src: wallpaper.src,
      capturedDate: wallpaper.appliedAt,
    };
    setSelectedPhoto(photoItem);
    setPreviewInitialSettings(wallpaper.spatial);
    setView('preview');
  };

  const handleOpenApplyDialog = (
    settings: SpatialSettings,
    separationScore: number,
  ) => {
    setPendingApply({ settings, separationScore });
    setIsApplyDialogOpen(true);
  };

  const handleConfirmTarget = async (target: WallpaperTarget) => {
    if (!pendingApply) return;
    const option = WALLPAPER_TARGET_OPTIONS.find((o) => o.id === target);
    let nativeSuffix = '';
    if (isNativeAndroid) {
      try {
        const processed = await processImageForSpatialScene(selectedPhoto.src);
        const res = applyWallpaperViaNativeBridge(
          processed.backgroundCanvas.toDataURL('image/png'),
          processed.foregroundCanvas.toDataURL('image/png'),
          pendingApply.settings.intensity,
          target,
        );
        if (!res.ok) {
          setLastAppliedNotice(`No se pudo preparar el fondo: ${res.message ?? 'Error desconocido'}`);
          return;
        }
        nativeSuffix = ` ${res.message ?? 'Confirma la aplicación en Android.'}`;
      } catch (error) {
        setLastAppliedNotice(`No se pudo preparar el fondo 3D: ${error instanceof Error ? error.message : 'Error desconocido'}`);
        return;
      }
    } else {
      setLastAppliedNotice('Para aplicar el fondo 3D real necesitas instalar la versión APK de Android.');
      return;
    }

    const nextState = applyWallpaperToTargets(
      wallpapersState,
      {
        id: `wp-${selectedPhoto.id}-${Date.now()}`,
        photoId: selectedPhoto.id,
        title: selectedPhoto.title,
        src: selectedPhoto.src,
        spatial: pendingApply.settings,
        separationScore: pendingApply.separationScore,
        appliedAt: 'Hoy',
      },
      target,
    );
    setWallpapersState(nextState);
    setIsApplyDialogOpen(false);
    setPendingApply(null);
    setLastAppliedNotice(`"${selectedPhoto.title}" preparado como fondo espacial para ${option?.label ?? 'tu Samsung'}.${nativeSuffix}`);
    setView('home');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F2F4F8] text-[#11141A] dark:bg-[#0B0D12] dark:text-[#F4F6FA] transition-colors">
      {/* Clean 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#F2F4F8]/90 dark:bg-[#0B0D12]/90 backdrop-blur-md border-b border-black/5 dark:border-white/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setView('home')}
            className="text-base sm:text-lg font-bold tracking-tight font-display text-[#11141A] dark:text-white whitespace-nowrap shrink-0"
          >
            One UI Espacial
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="Navegación principal"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            <button
              type="button"
              onClick={() => setView('home')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                view === 'home'
                  ? 'border-[#0381FE] text-[#11141A] dark:text-white font-semibold'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-[#11141A] dark:hover:text-white'
              }`}
            >
              Fondo de pantalla
            </button>
            <button
              type="button"
              onClick={() => setView('picker')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                view === 'picker'
                  ? 'border-[#0381FE] text-[#11141A] dark:text-white font-semibold'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-[#11141A] dark:hover:text-white'
              }`}
            >
              Fotos
            </button>
            <button
              type="button"
              onClick={() => setView('preview')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                view === 'preview'
                  ? 'border-[#0381FE] text-[#11141A] dark:text-white font-semibold'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-[#11141A] dark:hover:text-white'
              }`}
            >
              Vista previa
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setView('picker')}
              className="min-h-[40px] px-4 py-2 rounded-full bg-[#0381FE] hover:bg-[#006CE0] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              Añadir fondo nuevo
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {view === 'home' && (
          <HomeWallpaperView
            wallpapersState={wallpapersState}
            gyroActive={gyroActive}
            gyroStatusMessage={gyroStatusMessage}
            isDark={isDark}
            isNativeAndroid={isNativeAndroid}
            lastAppliedNotice={lastAppliedNotice}
            onAddNewWallpaper={() => setView('picker')}
            onEditSavedWallpaper={handleEditSavedWallpaper}
            onToggleGyro={handleToggleGyro}
            onToggleTheme={() => setIsDark((prev) => !prev)}
            onOpenAndroidModal={() => setIsAndroidModalOpen(true)}
          />
        )}

        {view === 'picker' && (
          <PhotoPickerView
            photos={photos}
            onSelectPhoto={handleSelectPhoto}
            onUploadPhoto={handleUploadPhoto}
            onBack={() => setView('home')}
          />
        )}

        {view === 'preview' && (
          <PreviewStudioView
            key={selectedPhoto.id + (previewInitialSettings.enabled ? '-on' : '-off')}
            photo={selectedPhoto}
            initialSettings={previewInitialSettings}
            gyroActive={gyroActive}
            onToggleGyro={handleToggleGyro}
            onBack={() => setView('picker')}
            onOpenApplyDialog={handleOpenApplyDialog}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 border-t border-black/5 dark:border-white/8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span>Samsung One UI 9.0 · Escena Espacial local</span>
        <span>Procesamiento 100% en el dispositivo · Sin envío a la nube</span>
      </footer>

      {/* Step 8: "Definir como fondo de pantalla" 4-Option Dialog */}
      <ApplyWallpaperDialog
        open={isApplyDialogOpen}
        photoTitle={selectedPhoto.title}
        spatialEnabled={pendingApply?.settings.enabled ?? false}
        onSelectTarget={handleConfirmTarget}
        onClose={() => setIsApplyDialogOpen(false)}
      />

      <AndroidInstallDialog
        open={isAndroidModalOpen}
        isPWAInstallable={isPWAInstallable}
        isPWAInstalled={isPWAInstalled}
        isNativeAndroid={isNativeAndroid}
        onInstallPWA={async () => {
          const ok = await installPWA();
          if (ok) setIsAndroidModalOpen(false);
        }}
        onClose={() => setIsAndroidModalOpen(false)}
      />
    </div>
  );
}
