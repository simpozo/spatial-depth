import type { WallpaperTarget } from './wallpaperStore';

export interface NativeSamsungBridge {
  isNativeAndroid?: () => boolean;
  applyWallpaper: (dataUrl: string, target: WallpaperTarget) => string;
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
  if (!bridge || typeof bridge.applyWallpaper !== 'function') {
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
  dataUrl: string,
  target: WallpaperTarget,
  win: { SamsungWallpaperBridge?: NativeSamsungBridge } | undefined = typeof window !== 'undefined'
    ? window
    : undefined,
): NativeApplyResult {
  const bridge = getNativeSamsungBridge(win);
  if (!bridge) {
    return { usedNativeBridge: false, ok: true };
  }

  try {
    const response = bridge.applyWallpaper(dataUrl, target);
    if (response === 'OK') {
      return { usedNativeBridge: true, ok: true };
    }
    const cleanErr = response.startsWith('ERROR:')
      ? response.slice('ERROR:'.length)
      : response;
    return {
      usedNativeBridge: true,
      ok: false,
      message: cleanErr || 'No se pudo aplicar el fondo desde Android.',
    };
  } catch (err) {
    return {
      usedNativeBridge: true,
      ok: false,
      message:
        err instanceof Error ? err.message : 'Error de comunicación con Android WallpaperManager.',
    };
  }
}
