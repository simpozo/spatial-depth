import { useEffect, useRef, useState } from 'react';
import { Camera, Image as ImageIcon, MessageSquare, Phone } from 'lucide-react';
import {
  computeParallaxTransforms,
  normalizeGyroAngles,
  smoothTilt,
  type TiltVector,
} from '../engine/parallaxMath';
import {
  processImageForSpatialScene,
  type ProcessedSpatialLayers,
} from '../engine/processImage';
import type { LayerInspectMode, SpatialSettings } from '../engine/wallpaperStore';

export type ScreenPreviewVariant = 'lock' | 'home' | 'cover';

interface SpatialCanvasProps {
  src: string;
  title: string;
  spatial: SpatialSettings;
  layers?: ProcessedSpatialLayers | null;
  inspectMode?: LayerInspectMode;
  variant?: ScreenPreviewVariant;
  interactive?: boolean;
  autoSway?: boolean;
  gyroActive?: boolean;
  manualTilt?: TiltVector | null;
  isGenerating?: boolean;
  generatingStage?: string;
  className?: string;
  testId?: string;
  onLayersReady?: (layers: ProcessedSpatialLayers) => void;
}

function drawClockOnCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  style: SpatialSettings['clockStyle'],
  offsetX: number,
  offsetY: number,
  variant: ScreenPreviewVariant,
) {
  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Soft readability scrim behind upper clock region
  const scrim = ctx.createLinearGradient(0, 0, 0, h * 0.36);
  scrim.addColorStop(0, 'rgba(8, 12, 22, 0.34)');
  scrim.addColorStop(1, 'rgba(8, 12, 22, 0)');
  ctx.fillStyle = scrim;
  ctx.fillRect(-40, -40, w + 80, h * 0.42);

  ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';

  if (variant === 'cover') {
    ctx.font = '600 18px "DM Sans", sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.fillText('Jue, 5 nov', w * 0.5, h * 0.14);

    ctx.font = '800 92px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
    ctx.fillText('11:05', w * 0.5, h * 0.235);
    ctx.restore();
    return;
  }

  // Date label above clock
  ctx.font = '600 19px "DM Sans", sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.fillText('Jue, 5 nov', w * 0.5, h * 0.145);

  if (style === 'editorial') {
    ctx.font = '500 116px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.fillText('11:05', w * 0.5, h * 0.245);
  } else if (style === 'minimal') {
    ctx.font = '600 94px "DM Sans", sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.fillText('11:05', w * 0.5, h * 0.235);
  } else {
    // Classic One UI 9.0 bold stacked/wide spatial clock
    ctx.font = '800 124px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.97)';
    ctx.fillText('11:05', w * 0.5, h * 0.245);
  }

  ctx.restore();
}

function drawCheckerboard(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const tile = 22;
  ctx.fillStyle = '#141821';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#1C2230';
  for (let y = 0; y < h; y += tile) {
    for (let x = 0; x < w; x += tile) {
      if (((x / tile + y / tile) | 0) % 2 === 0) {
        ctx.fillRect(x, y, tile, tile);
      }
    }
  }
}

export function SpatialCanvas({
  src,
  title,
  spatial,
  layers: externalLayers,
  inspectMode = 'spatial',
  variant = 'lock',
  interactive = true,
  autoSway = false,
  gyroActive = false,
  manualTilt = null,
  isGenerating = false,
  generatingStage = 'Generando escena espacial…',
  className = '',
  testId = 'spatial-canvas',
  onLayersReady,
}: SpatialCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [internalLayers, setInternalLayers] = useState<ProcessedSpatialLayers | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const layers = externalLayers ?? internalLayers;
  const layersRef = useRef<ProcessedSpatialLayers | null>(layers);
  layersRef.current = layers;

  const propsRef = useRef({
    spatial,
    inspectMode,
    variant,
    autoSway,
    manualTilt,
    gyroActive,
  });
  propsRef.current = { spatial, inspectMode, variant, autoSway, manualTilt, gyroActive };

  const currentTiltRef = useRef<TiltVector>({ x: 0, y: 0 });
  const targetTiltRef = useRef<TiltVector>({ x: 0, y: 0 });
  const rafRef = useRef<number | null>(null);
  const isPointerActiveRef = useRef(false);

  // Process image locally if layers aren't provided externally
  useEffect(() => {
    if (externalLayers) {
      setLoadError(null);
      return;
    }
    let cancelled = false;
    setLoadError(null);
    processImageForSpatialScene(src)
      .then((processed) => {
        if (cancelled) return;
        setInternalLayers(processed);
        onLayersReady?.(processed);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'Error al procesar la imagen.');
      });
    return () => {
      cancelled = true;
    };
  }, [src, externalLayers, onLayersReady]);

  const drawFrameRef = useRef<() => void>(() => {});

  const scheduleRender = () => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      drawFrameRef.current();
    });
  };

  drawFrameRef.current = () => {
    const canvas = canvasRef.current;
    const processed = layersRef.current;
    if (!canvas || !processed) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const {
      spatial: sp,
      inspectMode: mode,
      variant: viewVariant,
      autoSway: sway,
      manualTilt: forcedTilt,
      gyroActive: sensorActive,
    } = propsRef.current;

    if (forcedTilt && !sensorActive) {
      targetTiltRef.current = forcedTilt;
    } else if (sway && !sensorActive && !isPointerActiveRef.current && sp.enabled) {
      const t = performance.now() / 1000;
      targetTiltRef.current = {
        x: Math.sin(t * 1.15) * 0.78,
        y: Math.cos(t * 0.85) * 0.42,
      };
    }

    const activeTarget = sp.enabled ? targetTiltRef.current : { x: 0, y: 0 };
    const nextTilt = smoothTilt(currentTiltRef.current, activeTarget, sensorActive ? 0.65 : 0.16);
    currentTiltRef.current = nextTilt;

    if (containerRef.current) {
      containerRef.current.dataset.tiltX = nextTilt.x.toFixed(3);
      containerRef.current.dataset.tiltY = nextTilt.y.toFixed(3);
    }

    const w = processed.width;
    const h = processed.height;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    ctx.clearRect(0, 0, w, h);

    if (mode === 'depth') {
      ctx.drawImage(processed.depthCanvas, 0, 0, w, h);
    } else if (mode === 'foreground') {
      drawCheckerboard(ctx, w, h);
      const tf = computeParallaxTransforms(nextTilt, sp.enabled ? sp.intensity : 0, w, h);
      ctx.save();
      ctx.translate(w / 2 + tf.fgX, h / 2 + tf.fgY);
      ctx.scale(tf.fgScale, tf.fgScale);
      ctx.drawImage(processed.foregroundCanvas, -w / 2, -h / 2, w, h);
      ctx.restore();
    } else if (mode === 'background') {
      const tf = computeParallaxTransforms(nextTilt, sp.enabled ? sp.intensity : 0, w, h);
      ctx.save();
      ctx.translate(w / 2 + tf.bgX, h / 2 + tf.bgY);
      ctx.scale(tf.bgScale, tf.bgScale);
      ctx.drawImage(processed.backgroundCanvas, -w / 2, -h / 2, w, h);
      ctx.restore();
    } else if (!sp.enabled) {
      // Standard 2D wallpaper before Escena Espacial is enabled
      ctx.drawImage(processed.originalCanvas, 0, 0, w, h);
      if (viewVariant === 'lock' || viewVariant === 'cover') {
        drawClockOnCanvas(ctx, w, h, sp.clockStyle, 0, 0, viewVariant);
      }
    } else {
      // Full real-time 3D Multi-Layer Spatial Parallax
      const tf = computeParallaxTransforms(nextTilt, sp.intensity, w, h);

      // 1. Background layer (moves slower / opposite)
      ctx.save();
      ctx.translate(w / 2 + tf.bgX, h / 2 + tf.bgY);
      ctx.scale(tf.bgScale, tf.bgScale);
      ctx.drawImage(processed.backgroundCanvas, -w / 2, -h / 2, w, h);
      ctx.restore();

      // 2. Mid-plane One UI 9.0 Clock behind foreground subject (depth occlusion)
      if ((viewVariant === 'lock' || viewVariant === 'cover') && sp.clockBehindSubject) {
        drawClockOnCanvas(ctx, w, h, sp.clockStyle, tf.clockX, tf.clockY, viewVariant);
      }

      // 3. Foreground layer (moves faster in opposite direction -> real 3D pop)
      ctx.save();
      ctx.translate(w / 2 + tf.fgX, h / 2 + tf.fgY);
      ctx.scale(tf.fgScale, tf.fgScale);
      ctx.shadowColor = 'rgba(0, 0, 0, 0.22)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetX = -nextTilt.x * 8;
      ctx.shadowOffsetY = 6;
      ctx.drawImage(processed.foregroundCanvas, -w / 2, -h / 2, w, h);
      ctx.restore();

      // 4. Optional front clock if depth occlusion is turned off
      if ((viewVariant === 'lock' || viewVariant === 'cover') && !sp.clockBehindSubject) {
        drawClockOnCanvas(ctx, w, h, sp.clockStyle, tf.clockX, tf.clockY, viewVariant);
      }

      // 5. Subtle optical specular sheen reacting to device inclination
      const sheen = ctx.createRadialGradient(
        (tf.sheenX / 100) * w,
        (tf.sheenY / 100) * h,
        12,
        (tf.sheenX / 100) * w,
        (tf.sheenY / 100) * h,
        w * 0.85,
      );
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.10)');
      sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, w, h);
    }

    const dx = Math.abs(activeTarget.x - nextTilt.x);
    const dy = Math.abs(activeTarget.y - nextTilt.y);
    if ((sway && !sensorActive && !isPointerActiveRef.current && sp.enabled) || dx > 0.002 || dy > 0.002) {
      scheduleRender();
    }
  };

  // Trigger render when inputs change
  useEffect(() => {
    scheduleRender();
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [layers, spatial, inspectMode, variant, autoSway, manualTilt, gyroActive]);

  // Listen to real Samsung gyroscope / accelerometer when enabled
  useEffect(() => {
    if (!gyroActive || !spatial.enabled) return;
    const handleOrientation = (event: DeviceOrientationEvent) => {
      if (event.gamma === null && event.beta === null) return;
      targetTiltRef.current = normalizeGyroAngles(event.gamma, event.beta);
      scheduleRender();
    };
    window.addEventListener('deviceorientation', handleOrientation, true);
    return () => {
      window.removeEventListener('deviceorientation', handleOrientation, true);
    };
  }, [gyroActive, spatial.enabled]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || !spatial.enabled || gyroActive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    isPointerActiveRef.current = true;
    targetTiltRef.current = {
      x: Math.max(-1, Math.min(1, nx)),
      y: Math.max(-1, Math.min(1, ny)),
    };
    scheduleRender();
  };

  const handlePointerLeave = () => {
    if (!interactive || gyroActive) return;
    isPointerActiveRef.current = false;
    if (!manualTilt) {
      targetTiltRef.current = { x: 0, y: 0 };
      scheduleRender();
    }
  };

  return (
    <div
      ref={containerRef}
      data-testid={testId}
      data-spatial-active={spatial.enabled ? 'true' : 'false'}
      data-layer-mode={inspectMode}
      data-tilt-x="0.000"
      data-tilt-y="0.000"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`relative overflow-hidden select-none bg-[#10131A] ${className}`}
    >
      {/* Underlying crisp fallback while canvas prepares */}
      {!layers && !loadError && (
        <img
          src={src}
          alt={title}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}

      {loadError ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-slate-800 to-slate-950 text-white">
          <p className="text-sm font-medium">{title}</p>
          <p className="text-xs text-slate-300 mt-1">{loadError}</p>
        </div>
      ) : (
        <canvas
          ref={canvasRef}
          aria-label={`Vista previa espacial de ${title}`}
          className="block w-full h-full object-cover"
        />
      )}

      {/* One UI 9.0 Home Screen subtle app dock overlay when previewing Home Screen */}
      {variant === 'home' && inspectMode === 'spatial' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-3.5 px-4 flex flex-col gap-3"
        >
          <div className="mx-auto w-14 h-1 rounded-full bg-white/40" />
          <div className="grid grid-cols-4 gap-2.5 bg-black/25 backdrop-blur-md rounded-2xl p-2 border border-white/15">
            <div className="aspect-square rounded-xl bg-emerald-500/95 flex items-center justify-center text-white shadow-xs">
              <Phone className="w-4 h-4" />
            </div>
            <div className="aspect-square rounded-xl bg-[#0381FE]/95 flex items-center justify-center text-white shadow-xs">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div className="aspect-square rounded-xl bg-rose-500/95 flex items-center justify-center text-white shadow-xs">
              <ImageIcon className="w-4 h-4" />
            </div>
            <div className="aspect-square rounded-xl bg-amber-500/95 flex items-center justify-center text-white shadow-xs">
              <Camera className="w-4 h-4" />
            </div>
          </div>
        </div>
      )}

      {/* One UI 9.0 Lock Screen subtle bottom indicator when previewing Lock Screen */}
      {variant === 'lock' && inspectMode === 'spatial' && !isGenerating && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-2.5 flex justify-center"
        >
          <div className="w-20 h-1 rounded-full bg-white/60 shadow-sm" />
        </div>
      )}

      {/* Depth-Map legend positioned cleanly at top below status bar so it never collides with bottom-right hexagon button */}
      {inspectMode === 'depth' && (
        <div className="pointer-events-none absolute inset-x-4 top-12 flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-black/65 backdrop-blur-md text-[11px] font-medium text-white border border-white/10">
          <span>Fondo lejano</span>
          <div className="h-1.5 flex-1 max-w-[84px] rounded-full bg-gradient-to-r from-[#0B1022] via-[#3A9BF0] to-[#F8FBFF]" />
          <span>Primer plano</span>
        </div>
      )}

      {/* Processing overlay: "Generando escena espacial…" */}
      {isGenerating && (
        <div
          role="status"
          aria-live="polite"
          className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/45 backdrop-blur-[3px] px-5 text-center"
        >
          {/* Animated horizontal depth scan beam */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-transparent via-[#0381FE]/45 to-transparent animate-spatial-scan" />
          <div className="relative z-10 rounded-2xl bg-[#111520]/90 border border-white/15 px-5 py-4 shadow-xl max-w-[240px]">
            <div className="mx-auto mb-3 h-7 w-7 rounded-full border-2 border-[#0381FE]/30 border-t-[#0381FE] animate-spin" />
            <p className="text-sm font-semibold text-white">Generando escena espacial…</p>
            <p className="mt-1 text-xs text-slate-300">{generatingStage}</p>
          </div>
        </div>
      )}
    </div>
  );
}
