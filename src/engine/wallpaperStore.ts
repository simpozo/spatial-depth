export type WallpaperTarget = 'lock' | 'home' | 'both' | 'cover';

export type PhotoCategory = 'Todas' | 'Retratos' | 'Mascotas' | 'Arquitectura' | 'Paisajes';

export type LayerInspectMode = 'spatial' | 'depth' | 'foreground' | 'background';

export interface PhotoItem {
  id: string;
  title: string;
  subtitle: string;
  category: Exclude<PhotoCategory, 'Todas'>;
  src: string;
  capturedDate: string;
  isUserUpload?: boolean;
}

export interface SpatialSettings {
  enabled: boolean;
  intensity: number; // 0..100
  clockBehindSubject: boolean;
  clockStyle: 'bold' | 'editorial' | 'minimal';
}

export interface SavedSpatialWallpaper {
  id: string;
  photoId: string;
  title: string;
  src: string;
  spatial: SpatialSettings;
  separationScore: number;
  appliedAt: string;
  targets: WallpaperTarget[];
}

export interface ActiveWallpapersState {
  lockScreenId: string;
  homeScreenId: string;
  coverScreenId: string;
  savedWallpapers: SavedSpatialWallpaper[];
}

export const WALLPAPER_TARGET_OPTIONS: ReadonlyArray<{
  id: WallpaperTarget;
  index: number;
  label: string;
  description: string;
}> = [
  {
    id: 'lock',
    index: 1,
    label: 'Pantalla de bloqueo',
    description: 'Activa el efecto 3D y el reloj con profundidad al encender la pantalla.',
  },
  {
    id: 'home',
    index: 2,
    label: 'Pantalla de inicio',
    description: 'Aplica el parallax espacial detrás de tus iconos y widgets de One UI 9.0.',
  },
  {
    id: 'both',
    index: 3,
    label: 'Ambos',
    description: 'Transición espacial continua entre pantalla de bloqueo e inicio.',
  },
  {
    id: 'cover',
    index: 4,
    label: 'Pantalla de cubierta',
    description: 'Optimizado para la pantalla externa Flex Window de Samsung Galaxy.',
  },
];

export const DEFAULT_SPATIAL_SETTINGS: SpatialSettings = {
  enabled: false,
  intensity: 76,
  clockBehindSubject: true,
  clockStyle: 'bold',
};

/**
 * Pure state transition: applies a configured spatial wallpaper to the chosen
 * Samsung One UI target screen(s) and records it in local wallpaper history.
 */
export function applyWallpaperToTargets(
  state: ActiveWallpapersState,
  wallpaper: Omit<SavedSpatialWallpaper, 'targets'>,
  target: WallpaperTarget,
): ActiveWallpapersState {
  const existing = state.savedWallpapers.find((item) => item.id === wallpaper.id);
  const mergedTargets = new Set<WallpaperTarget>(existing ? existing.targets : []);
  if (target === 'both') {
    mergedTargets.add('lock');
    mergedTargets.add('home');
    mergedTargets.add('both');
  } else {
    mergedTargets.add(target);
  }

  const nextEntry: SavedSpatialWallpaper = {
    ...wallpaper,
    targets: Array.from(mergedTargets),
  };

  const filtered = state.savedWallpapers.filter((item) => item.id !== wallpaper.id);
  const savedWallpapers = [nextEntry, ...filtered].slice(0, 12);

  return {
    lockScreenId:
      target === 'lock' || target === 'both' ? nextEntry.id : state.lockScreenId,
    homeScreenId:
      target === 'home' || target === 'both' ? nextEntry.id : state.homeScreenId,
    coverScreenId: target === 'cover' ? nextEntry.id : state.coverScreenId,
    savedWallpapers,
  };
}

export function getWallpaperById(
  state: ActiveWallpapersState,
  id: string,
): SavedSpatialWallpaper | undefined {
  return state.savedWallpapers.find((w) => w.id === id) ?? state.savedWallpapers[0];
}

export const STORAGE_KEY = 'oneui9_spatial_wallpapers_v1';

export function serializeWallpapersState(state: ActiveWallpapersState): string {
  // Keep data URLs reasonably sized when persisting locally
  return JSON.stringify(state);
}

export function deserializeWallpapersState(
  raw: string | null,
  fallback: ActiveWallpapersState,
): ActiveWallpapersState {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as Partial<ActiveWallpapersState>;
    if (
      !parsed ||
      !Array.isArray(parsed.savedWallpapers) ||
      parsed.savedWallpapers.length === 0 ||
      typeof parsed.lockScreenId !== 'string' ||
      typeof parsed.homeScreenId !== 'string' ||
      typeof parsed.coverScreenId !== 'string'
    ) {
      return fallback;
    }
    return {
      lockScreenId: parsed.lockScreenId,
      homeScreenId: parsed.homeScreenId,
      coverScreenId: parsed.coverScreenId,
      savedWallpapers: parsed.savedWallpapers,
    };
  } catch {
    return fallback;
  }
}
