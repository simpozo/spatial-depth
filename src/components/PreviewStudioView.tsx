import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Compass,
  Download,
  MoveHorizontal,
  Play,
  Pause,
  RotateCcw,
} from 'lucide-react';
import { SpatialCanvas, type ScreenPreviewVariant } from './SpatialCanvas';
import { SpatialSceneIcon } from './SpatialSceneIcon';
import {
  processImageForSpatialScene,
  type ProcessedSpatialLayers,
} from '../engine/processImage';
import type { TiltVector } from '../engine/parallaxMath';
import type {
  LayerInspectMode,
  PhotoItem,
  SpatialSettings,
} from '../engine/wallpaperStore';

interface PreviewStudioViewProps {
  photo: PhotoItem;
  initialSettings: SpatialSettings;
  gyroActive: boolean;
  onToggleGyro: () => void;
  onBack: () => void;
  onOpenApplyDialog: (settings: SpatialSettings, separationScore: number) => void;
}

const LAYER_MODES: ReadonlyArray<{ id: LayerInspectMode; label: string }> = [
  { id: 'spatial', label: 'Escena 3D' },
  { id: 'depth', label: 'Profundidad' },
  { id: 'foreground', label: 'Primer plano' },
  { id: 'background', label: 'Fondo' },
];

const CLOCK_STYLES: ReadonlyArray<{ id: SpatialSettings['clockStyle']; label: string }> = [
  { id: 'bold', label: 'Negrita' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'minimal', label: 'Minimal' },
];

const PREVIEW_SCREENS: ReadonlyArray<{ id: ScreenPreviewVariant; label: string }> = [
  { id: 'lock', label: 'Bloqueo' },
  { id: 'home', label: 'Inicio' },
  { id: 'cover', label: 'Cubierta' },
];

export function PreviewStudioView({
  photo,
  initialSettings,
  gyroActive,
  onToggleGyro,
  onBack,
  onOpenApplyDialog,
}: PreviewStudioViewProps) {
  const [spatial, setSpatial] = useState<SpatialSettings>(initialSettings);
  const [layers, setLayers] = useState<ProcessedSpatialLayers | null>(null);
  const [inspectMode, setInspectMode] = useState<LayerInspectMode>('spatial');
  const [previewVariant, setPreviewVariant] = useState<ScreenPreviewVariant>('lock');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatingStage, setGeneratingStage] = useState('Analizando mapa de profundidad SHARP…');
  const [autoSway, setAutoSway] = useState(false);
  const [manualTilt, setManualTilt] = useState<TiltVector | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const timersRef = useRef<number[]>([]);

  // Pre-load image layers silently so standard preview renders immediately,
  // while tapping the hexagon button triggers the authentic Spatial Scene generation pipeline.
  useEffect(() => {
    let cancelled = false;
    setErrorMessage(null);
    processImageForSpatialScene(photo.src)
      .then((processed) => {
        if (!cancelled) setLayers(processed);
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMessage(
            err instanceof Error ? err.message : 'No se pudo procesar esta foto.',
          );
        }
      });

    return () => {
      cancelled = true;
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, [photo.src]);

  const handleToggleSpatialScene = async () => {
    if (isGenerating) return;

    if (spatial.enabled) {
      setSpatial((prev) => ({ ...prev, enabled: false }));
      setInspectMode('spatial');
      setAutoSway(false);
      setManualTilt(null);
      return;
    }

    // Trigger authentic local SHARP depth estimation + layer segmentation sequence
    setIsGenerating(true);
    setInspectMode('spatial');
    setGeneratingStage('1/3 Mapa de profundidad SHARP…');

    try {
      const processedPromise = processImageForSpatialScene(photo.src);

      const t1 = window.setTimeout(() => {
        setGeneratingStage('2/3 Segmentación Primer plano y Fondo…');
      }, 360);
      const t2 = window.setTimeout(() => {
        setGeneratingStage('3/3 Calibrando motor Parallax 3D…');
      }, 760);
      timersRef.current.push(t1, t2);

      const [processed] = await Promise.all([
        processedPromise,
        new Promise((resolve) => {
          const tDone = window.setTimeout(resolve, 1150);
          timersRef.current.push(tDone);
        }),
      ]);

      setLayers(processed);
      setSpatial((prev) => ({ ...prev, enabled: true }));
      // Gently sway briefly or hold slight angle so 3D depth is immediately perceptible
      setManualTilt({ x: 0.45, y: -0.15 });
      const tRelax = window.setTimeout(() => {
        setManualTilt(null);
      }, 900);
      timersRef.current.push(tRelax);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Error al generar la escena espacial.',
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadPng = () => {
    if (!layers) return;
    const link = document.createElement('a');
    const sourceCanvas =
      inspectMode === 'depth'
        ? layers.depthCanvas
        : inspectMode === 'foreground'
          ? layers.foregroundCanvas
          : inspectMode === 'background'
            ? layers.backgroundCanvas
            : layers.originalCanvas;
    link.download = `oneui-espacial-${photo.title.toLowerCase().replace(/\s+/g, '-')}.png`;
    link.href = sourceCanvas.toDataURL('image/png');
    link.click();
  };

  const analysis = layers?.analysis;

  return (
    <section
      aria-label="Vista previa de fondo de pantalla"
      data-spatial-state={isGenerating ? 'generating' : spatial.enabled ? 'ready' : 'idle'}
      className="space-y-6"
    >
      {/* Top Preview Action Row */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Volver a Fotos"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-white dark:bg-[#171B24] border border-black/5 dark:border-white/10 text-[#11141A] dark:text-white hover:bg-slate-100 dark:hover:bg-[#202634] transition-colors shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight font-display truncate">
              Vista previa
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {photo.title} · {spatial.enabled ? 'Escena Espacial activa' : 'Pulsa el icono hexagonal para activar 3D'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={!layers}
            className="hidden sm:inline-flex min-h-[44px] px-4 py-2 rounded-full bg-white dark:bg-[#171B24] border border-black/5 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#202634] items-center gap-2 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            Guardar PNG
          </button>

          <button
            type="button"
            onClick={() => onOpenApplyDialog(spatial, analysis?.separationScore ?? 85)}
            disabled={isGenerating}
            className="min-h-[44px] px-6 py-2.5 rounded-full bg-[#0381FE] hover:bg-[#006CE0] text-white text-sm font-semibold flex items-center gap-2 shadow-sm transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Check className="w-4 h-4" />
            Añadir
          </button>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 px-4 py-3 text-sm text-rose-700 dark:text-rose-300"
        >
          {errorMessage}
        </div>
      )}

      {/* Main Split Studio: Left = Galaxy One UI 9.0 Live Spatial Frame | Right = Layer Inspector & Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Dominant Focal Anchor: Live Samsung Galaxy Preview Stage */}
        <div className="lg:col-span-6 xl:col-span-5 flex flex-col items-center">
          {/* Screen Variant Switcher above phone */}
          <div
            role="tablist"
            aria-label="Tipo de pantalla en vista previa"
            className="mb-4 inline-flex items-center gap-1 p-1 rounded-full bg-white dark:bg-[#171B24] border border-black/5 dark:border-white/10"
          >
            {PREVIEW_SCREENS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={previewVariant === tab.id}
                onClick={() => setPreviewVariant(tab.id)}
                className={`min-h-[36px] px-4 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  previewVariant === tab.id
                    ? 'bg-[#11141A] text-white dark:bg-white dark:text-[#11141A]'
                    : 'text-slate-600 dark:text-slate-300 hover:text-[#11141A] dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Samsung Galaxy One UI 9.0 Device Frame */}
          <div className="relative w-full max-w-[330px] sm:max-w-[350px] aspect-[9/18.2] rounded-[42px] p-2.5 bg-[#151821] shadow-2xl border border-white/10">
            {/* Punch-hole front camera */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-5 left-1/2 -translate-x-1/2 z-30 w-3 h-3 rounded-full bg-[#090B10] ring-1 ring-white/15"
            />

            {/* One UI 9.0 Status Bar */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-4 inset-x-7 z-20 flex items-center justify-between text-[11px] font-semibold text-white/95 drop-shadow"
            >
              <span className="tabular-nums">11:05</span>
              <div className="flex items-center gap-1.5">
                <span>5G</span>
                <span>98%</span>
              </div>
            </div>

            {/* Interactive Multi-Layer Spatial Canvas */}
            <SpatialCanvas
              src={photo.src}
              title={photo.title}
              spatial={spatial}
              layers={layers}
              inspectMode={inspectMode}
              variant={previewVariant}
              interactive={true}
              autoSway={autoSway}
              gyroActive={gyroActive}
              manualTilt={manualTilt}
              isGenerating={isGenerating}
              generatingStage={generatingStage}
              testId="preview-spatial-canvas"
              className="w-full h-full rounded-[34px]"
            />

            {/* Signature Bottom-Right Hexagonal Mountain/Star "Escena Espacial" Button (Step 5) */}
            <div className="absolute bottom-6 right-5 z-30 flex items-center gap-2">
              {!spatial.enabled && !isGenerating && (
                <span className="pointer-events-none px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-md text-[11px] font-medium text-white shadow-sm whitespace-nowrap">
                  Escena Espacial
                </span>
              )}
              <button
                type="button"
                onClick={handleToggleSpatialScene}
                disabled={isGenerating}
                aria-label={
                  spatial.enabled
                    ? 'Desactivar Escena Espacial'
                    : 'Activar Escena Espacial'
                }
                aria-pressed={spatial.enabled}
                data-testid="spatial-scene-hex-button"
                className={`min-h-[52px] min-w-[52px] rounded-full flex items-center justify-center backdrop-blur-md border transition-all shadow-lg focus-visible:outline-2 focus-visible:outline-white active:scale-95 ${
                  spatial.enabled
                    ? 'bg-[#0381FE] border-white/40 text-white shadow-[#0381FE]/40'
                    : 'bg-black/55 hover:bg-black/75 border-white/25 text-white'
                }`}
              >
                <SpatialSceneIcon className="w-7 h-7" active={spatial.enabled} />
              </button>
            </div>
          </div>

          {/* Quick motion hint directly under preview */}
          <p className="mt-3 text-xs text-center text-slate-500 dark:text-slate-400">
            {spatial.enabled
              ? 'Mueve tu Samsung de lado a lado o arrastra sobre la vista previa para comprobar el efecto 3D.'
              : 'Toca el botón hexagonal en la esquina inferior derecha de la vista previa para generar la escena espacial.'}
          </p>
        </div>

        {/* Right Controls Panel: Layer Inspection, Parallax Calibration & One UI Settings */}
        <div className="lg:col-span-6 xl:col-span-7 space-y-5">
          {/* Card 1: Layer Inspection (Depth Map, Foreground, Background, Full 3D) */}
          <div className="rounded-3xl bg-white dark:bg-[#151922] border border-black/5 dark:border-white/8 p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold font-display">
                  Inspección de capas locales
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Visualiza el mapa de profundidad SHARP, el recorte de primer plano y el fondo reconstruido.
                </p>
              </div>
              {analysis && (
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                  Calidad: {analysis.suitability} · {analysis.separationScore}/100
                </span>
              )}
            </div>

            <div
              role="tablist"
              aria-label="Modo de inspección de capas"
              className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1.5 rounded-2xl bg-[#F2F4F8] dark:bg-[#1D2230]"
            >
              {LAYER_MODES.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  role="tab"
                  aria-selected={inspectMode === mode.id}
                  disabled={!spatial.enabled && mode.id !== 'spatial'}
                  onClick={() => setInspectMode(mode.id)}
                  className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-45 ${
                    inspectMode === mode.id
                      ? 'bg-white dark:bg-[#2A3244] text-[#11141A] dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#11141A] dark:hover:text-white'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            {/* Real Computed Local CV Metrics (Unboxed Clean Row) */}
            {analysis && (
              <div className="grid grid-cols-3 gap-4 pt-2 border-t border-black/5 dark:border-white/8">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Separación 3D</p>
                  <p className="mt-0.5 text-lg font-bold font-display tabular-nums text-[#11141A] dark:text-white">
                    {analysis.separationScore}%
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Primer plano</p>
                  <p className="mt-0.5 text-lg font-bold font-display tabular-nums text-[#11141A] dark:text-white">
                    {analysis.foregroundCoverage}%
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Cálculo local</p>
                  <p className="mt-0.5 text-lg font-bold font-display tabular-nums text-[#11141A] dark:text-white">
                    {layers?.processingMs ?? 0} ms
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Card 2: Real-Time Parallax Sensors & Test Motion */}
          <div className="rounded-3xl bg-white dark:bg-[#151922] border border-black/5 dark:border-white/8 p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold font-display">
                  Efecto Parallax y sensores
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Prueba el desplazamiento relativo entre primer plano y fondo inclinando el equipo.
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleGyro}
                className={`min-h-[40px] px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  gyroActive
                    ? 'bg-[#0381FE] text-white'
                    : 'bg-[#F2F4F8] dark:bg-[#1D2230] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#273044]'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                {gyroActive ? 'Giroscopio activo' : 'Usar giroscopio'}
              </button>
            </div>

            {/* Depth Intensity Slider */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="depth-intensity-slider"
                  className="font-semibold text-[#11141A] dark:text-white"
                >
                  Intensidad de profundidad 3D
                </label>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {spatial.intensity}%
                </span>
              </div>
              <input
                id="depth-intensity-slider"
                type="range"
                min={20}
                max={100}
                step={2}
                value={spatial.intensity}
                disabled={!spatial.enabled}
                onChange={(e) =>
                  setSpatial((prev) => ({ ...prev, intensity: Number(e.target.value) }))
                }
                className="w-full accent-[#0381FE] h-2 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer disabled:opacity-45"
              />
            </div>

            {/* Interactive Side-to-Side Motion Tester (Ideal for desktop + verifying parallax) */}
            <div className="space-y-2.5 pt-2 border-t border-black/5 dark:border-white/8">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#11141A] dark:text-white flex items-center gap-1.5">
                  <MoveHorizontal className="w-3.5 h-3.5 text-[#0381FE]" />
                  Simular inclinación del Samsung
                </span>
                <button
                  type="button"
                  disabled={!spatial.enabled}
                  onClick={() => {
                    setManualTilt(null);
                    setAutoSway((prev) => !prev);
                  }}
                  className={`min-h-[36px] px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-45 whitespace-nowrap shrink-0 ${
                    autoSway
                      ? 'bg-[#0381FE] text-white'
                      : 'bg-[#F2F4F8] dark:bg-[#1D2230] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#273044]'
                  }`}
                >
                  {autoSway ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {autoSway ? 'Pausar oscilación' : 'Oscilación 3D'}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={!spatial.enabled}
                  onClick={() => {
                    setAutoSway(false);
                    setManualTilt({ x: -0.9, y: -0.15 });
                  }}
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-[#F2F4F8] dark:bg-[#1D2230] hover:bg-slate-200 dark:hover:bg-[#273044] text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors disabled:opacity-45 whitespace-nowrap"
                >
                  Inclinar izquierda
                </button>
                <button
                  type="button"
                  disabled={!spatial.enabled}
                  onClick={() => {
                    setAutoSway(false);
                    setManualTilt({ x: 0, y: 0 });
                  }}
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-[#F2F4F8] dark:bg-[#1D2230] hover:bg-slate-200 dark:hover:bg-[#273044] text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 transition-colors disabled:opacity-45 whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Centrar
                </button>
                <button
                  type="button"
                  disabled={!spatial.enabled}
                  onClick={() => {
                    setAutoSway(false);
                    setManualTilt({ x: 0.9, y: 0.15 });
                  }}
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-[#F2F4F8] dark:bg-[#1D2230] hover:bg-slate-200 dark:hover:bg-[#273044] text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors disabled:opacity-45 whitespace-nowrap"
                >
                  Inclinar derecha
                </button>
              </div>
            </div>
          </div>

          {/* Card 3: One UI 9.0 Lockscreen Clock Depth Occlusion & Style */}
          <div className="rounded-3xl bg-white dark:bg-[#151922] border border-black/5 dark:border-white/8 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold font-display">
                  Reloj detrás del sujeto
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Sitúa el reloj de One UI 9.0 entre la capa de fondo y el primer plano segmentado.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={spatial.clockBehindSubject}
                aria-label="Activar reloj detrás del sujeto"
                disabled={!spatial.enabled}
                onClick={() =>
                  setSpatial((prev) => ({
                    ...prev,
                    clockBehindSubject: !prev.clockBehindSubject,
                  }))
                }
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors disabled:opacity-45 ${
                  spatial.clockBehindSubject && spatial.enabled
                    ? 'bg-[#0381FE]'
                    : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                    spatial.clockBehindSubject && spatial.enabled
                      ? 'translate-x-6'
                      : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 pt-3 border-t border-black/5 dark:border-white/8">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Estilo del reloj
              </span>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F2F4F8] dark:bg-[#1D2230]">
                {CLOCK_STYLES.map((cs) => (
                  <button
                    key={cs.id}
                    type="button"
                    onClick={() => setSpatial((prev) => ({ ...prev, clockStyle: cs.id }))}
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      spatial.clockStyle === cs.id
                        ? 'bg-white dark:bg-[#2A3244] text-[#11141A] dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {cs.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
