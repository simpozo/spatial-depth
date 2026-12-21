import type { WallpaperTarget } from './wallpaperStore';

export interface NativeSamsungBridge {
  isNativeAndroid?: () => boolean;
  applySpatialWallpaper: (backgroundDataUrl: string, foregroundDataUrl: string, intensity: number, target: WallpaperTarget) => string;
}

export interface NativeApplyResult {
  usedNativeBridge: boolean;
  ok: boolean;
  message?: string;
}

declare global {
  interface Window {
    SamsungWallpaperBridge?: NativeSamsungBridge;
  }
}

export function getNativeSamsungBridge(
  win: { SamsungWallpaperBridge?: NativeSamsungBridge } | undefined = typeof window !== 'undefined'
    ? window
    : undefined,
): NativeSamsungBridge | null {
  const bridge = win?.SamsungWallpaperBridge;
  if (!bridge || typeof bridge.applySpatialWallpaper !== 'function') {
    return null;
  }
  return bridge;
}

export function isNativeAndroidRuntime(
  win: { SamsungWallpaperBridge?: NativeSamsungBridge } | undefined = typeof window !== 'undefined'
    ? window
    : undefined,
): boolean {
  const bridge = getNativeSamsungBridge(win);
  if (!bridge) return false;
  return typeof bridge.isNativeAndroid === 'function' ? Boolean(bridge.isNativeAndroid()) : true;
}

/**
 * Invokes Android's native WallpaperManager when running inside the compiled APK.
 * Safely no-ops with `{ usedNativeBridge: false, ok: true }` in standard web browsers.
 */
export function applyWallpaperViaNativeBridge(
  backgroundDataUrl: string,
  foregroundDataUrl: string,
  intensity: number,
  target: WallpaperTarget,
  win: { SamsungWallpaperBridge?: NativeSamsungBridge } | undefined = typeof window !== 'undefined'
    ? window
    : undefined,
): NativeApplyResult {
  const bridge = getNativeSamsungBridge(win);
  if (!bridge) return { usedNativeBridge: false, ok: false, message: 'La función requiere la APK Android.' };

  try {
    const response = bridge.applySpatialWallpaper(backgroundDataUrl, foregroundDataUrl, intensity, target);
    if (response === 'OPENED') {
      return { usedNativeBridge: true, ok: true, message: 'Se abrió el selector de fondos animados de Android. Confirma allí la aplicación.' };
    }
    const cleanErr = response.startsWith('ERROR:') ? response.slice('ERROR:'.length) : response;
    return { usedNativeBridge: true, ok: false, message: cleanErr || 'No se pudo preparar el fondo animado.' };
  } catch (err) {
    return { usedNativeBridge: true, ok: false, message: err instanceof Error ? err.message : 'Error al preparar el fondo animado de Android.' };
  }
}
