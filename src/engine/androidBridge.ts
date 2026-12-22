import type { WallpaperTarget } from './wallpaperStore';

export interface NativeSamsungBridge {
  isNativeAndroid?: () => boolean;
  beginSpatialWallpaper: (intensity: number, target: WallpaperTarget) => string;
  appendSpatialLayer: (id: string, layer: 'background' | 'foreground', chunk: string) => string;
  finishSpatialWallpaper: (id: string) => string;
  getSpatialWallpaperStatus: () => string;
  cancelSpatialWallpaper: (id: string) => void;
}
export interface NativeApplyResult {
  usedNativeBridge: boolean;
  ok: boolean;
  message?: string;
}
declare global {
  interface Window { SamsungWallpaperBridge?: NativeSamsungBridge }
}
export function getNativeSamsungBridge(win: { SamsungWallpaperBridge?: NativeSamsungBridge } | undefined = typeof window !== 'undefined' ? window : undefined): NativeSamsungBridge | null {
  const bridge = win?.SamsungWallpaperBridge;
  return bridge && typeof bridge.beginSpatialWallpaper === 'function' &&
    typeof bridge.appendSpatialLayer === 'function' &&
    typeof bridge.finishSpatialWallpaper === 'function' &&
    typeof bridge.getSpatialWallpaperStatus === 'function' ? bridge : null;
}
export function isNativeAndroidRuntime(win: { SamsungWallpaperBridge?: NativeSamsungBridge } | undefined = typeof window !== 'undefined' ? window : undefined): boolean {
  const bridge = getNativeSamsungBridge(win);
  return !!bridge && (typeof bridge.isNativeAndroid !== 'function' || Boolean(bridge.isNativeAndroid()));
}

export function encodeCanvasAsync(canvas: HTMLCanvasElement, type: 'image/jpeg' | 'image/png'): Promise<string> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (!blob) { reject(new Error('No se pudo codificar la imagen.')); return; }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
      reader.onload = () => resolve(String(reader.result));
      reader.readAsDataURL(blob);
    }, type, .9);
  });
}
const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
function ensureOk(value: string, expected: string) {
  if (value !== expected) throw new Error(value.replace(/^ERROR:/, '') || 'Error en el puente Android.');
}
export async function applyWallpaperViaNativeBridge(
  backgroundDataUrl: string, foregroundDataUrl: string, intensity: number, target: WallpaperTarget,
  win: { SamsungWallpaperBridge?: NativeSamsungBridge } | undefined = typeof window !== 'undefined' ? window : undefined,
): Promise<NativeApplyResult> {
  const bridge = getNativeSamsungBridge(win);
  if (!bridge) return { usedNativeBridge: false, ok: false, message: 'La función requiere la APK Android actualizada.' };
  let id: string | null = null;
  try {
    const begun = bridge.beginSpatialWallpaper(intensity, target);
    if (!begun || begun.startsWith('ERROR:')) throw new Error(begun.replace(/^ERROR:/, ''));
    id = begun;
    const layers = [['background', backgroundDataUrl], ['foreground', foregroundDataUrl]] as const;
    for (const [layer, data] of layers) {
      const base64 = data.slice(data.indexOf(',') + 1);
      if (!base64 || base64.length % 4 !== 0) throw new Error('Imagen no válida.');
      for (let offset = 0; offset < base64.length; offset += 32768) {
        ensureOk(bridge.appendSpatialLayer(id, layer, base64.slice(offset, offset + 32768)), 'OK');
        // Let the WebView paint and process touch input between bounded calls.
        await sleep(0);
      }
    }
    ensureOk(bridge.finishSpatialWallpaper(id), 'PROCESSING');
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline) {
      const status = bridge.getSpatialWallpaperStatus();
      if (status === 'APPLIED') return { usedNativeBridge: true, ok: true, message: target === 'home' ? 'Escena de inicio actualizada; se conserva la de bloqueo.' : target === 'lock' ? 'Escena de bloqueo actualizada; se conserva la de inicio.' : 'Ambas escenas actualizadas.' };
      if (status === 'OPENED') return { usedNativeBridge: true, ok: true, message: 'Escena guardada. Si Android solicita activar el fondo, confirma el destino. Si solo ofrece inicio y bloqueo juntos, puedes activar ambos y configurar sus escenas por separado desde esta app.' };
      if (status !== 'PROCESSING') throw new Error(status.replace(/^ERROR:/, '') || 'Error al abrir el selector.');
      await sleep(150);
    }
    throw new Error('Android tardó demasiado en preparar el fondo. Volvé a intentarlo.');
  } catch (error) {
    if (id) try { bridge.cancelSpatialWallpaper(id); } catch { /* ignore cleanup failure */ }
    return { usedNativeBridge: true, ok: false, message: error instanceof Error ? error.message : 'Error al preparar el fondo animado.' };
  }
}
