import {
  buildInpaintedBackground,
  estimateDepthMap,
  renderDepthColorMap,
  type DepthAnalysisResult,
} from './depthEstimation';

export interface ProcessedSpatialLayers {
  src: string;
  width: number;
  height: number;
  originalCanvas: HTMLCanvasElement;
  foregroundCanvas: HTMLCanvasElement;
  backgroundCanvas: HTMLCanvasElement;
  depthCanvas: HTMLCanvasElement;
  analysis: DepthAnalysisResult;
  processingMs: number;
}

const layerCache = new Map<string, ProcessedSpatialLayers>();

const OUTPUT_WIDTH = 540;
const OUTPUT_HEIGHT = 960;
const CV_WIDTH = 162;
const CV_HEIGHT = 288;

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('No se pudo cargar la imagen seleccionada.'));
    img.src = src;
  });
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  targetWidth: number,
  targetHeight: number,
) {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const srcRatio = srcW / Math.max(1, srcH);
  const dstRatio = targetWidth / targetHeight;

  let drawW = targetWidth;
  let drawH = targetHeight;
  let offsetX = 0;
  let offsetY = 0;

  if (srcRatio > dstRatio) {
    drawH = targetHeight;
    drawW = targetHeight * srcRatio;
    offsetX = (targetWidth - drawW) / 2;
  } else {
    drawW = targetWidth;
    drawH = targetWidth / srcRatio;
    offsetY = (targetHeight - drawH) / 2;
  }

  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
}

/**
 * Runs the complete on-device spatial pipeline locally inside the browser:
 * 1. Normalizes & crops photo to Galaxy 9:16 high-res canvas
 * 2. Computes per-pixel SHARP-inspired depth map on local CV grid
 * 3. Segments foreground subject cutout (upscaled soft alpha mask over full-HD photo)
 * 4. Builds hole-inpainted background layer so parallax reveals clean backdrop
 * 5. Renders scientific depth heatmap canvas for layer inspection
 */
export async function processImageForSpatialScene(
  src: string,
): Promise<ProcessedSpatialLayers> {
  const cached = layerCache.get(src);
  if (cached) return cached;

  const start = performance.now();
  const img = await loadImageElement(src);

  // 1. Full-resolution cropped original canvas
  const originalCanvas = document.createElement('canvas');
  originalCanvas.width = OUTPUT_WIDTH;
  originalCanvas.height = OUTPUT_HEIGHT;
  const origCtx = originalCanvas.getContext('2d');
  if (!origCtx) throw new Error('Contexto 2D no disponible en el navegador.');
  drawCover(origCtx, img, OUTPUT_WIDTH, OUTPUT_HEIGHT);

  // 2. Compact CV working canvas for fast <120ms local depth estimation
  const cvCanvas = document.createElement('canvas');
  cvCanvas.width = CV_WIDTH;
  cvCanvas.height = CV_HEIGHT;
  const cvCtx = cvCanvas.getContext('2d', { willReadFrequently: true });
  if (!cvCtx) throw new Error('Contexto 2D CV no disponible.');
  cvCtx.drawImage(originalCanvas, 0, 0, CV_WIDTH, CV_HEIGHT);

  const cvImageData = cvCtx.getImageData(0, 0, CV_WIDTH, CV_HEIGHT);
  const analysis = estimateDepthMap(cvImageData.data, CV_WIDTH, CV_HEIGHT);

  // 3. Build small alpha mask canvas and upscale smoothly for crisp HD foreground cutout
  const maskSmall = document.createElement('canvas');
  maskSmall.width = CV_WIDTH;
  maskSmall.height = CV_HEIGHT;
  const maskSmallCtx = maskSmall.getContext('2d')!;
  const maskData = maskSmallCtx.createImageData(CV_WIDTH, CV_HEIGHT);
  for (let i = 0; i < analysis.foregroundMask.length; i++) {
    const o = i * 4;
    maskData.data[o] = 255;
    maskData.data[o + 1] = 255;
    maskData.data[o + 2] = 255;
    maskData.data[o + 3] = Math.round(analysis.foregroundMask[i] * 255);
  }
  maskSmallCtx.putImageData(maskData, 0, 0);

  const foregroundCanvas = document.createElement('canvas');
  foregroundCanvas.width = OUTPUT_WIDTH;
  foregroundCanvas.height = OUTPUT_HEIGHT;
  const fgCtx = foregroundCanvas.getContext('2d')!;
  fgCtx.drawImage(originalCanvas, 0, 0);
  fgCtx.globalCompositeOperation = 'destination-in';
  fgCtx.imageSmoothingEnabled = true;
  fgCtx.imageSmoothingQuality = 'high';
  fgCtx.drawImage(maskSmall, 0, 0, OUTPUT_WIDTH, OUTPUT_HEIGHT);
  fgCtx.globalCompositeOperation = 'source-over';

  // 4. Build inpainted background canvas (original crisp HD background + filled behind subject)
  const inpaintedSmall = document.createElement('canvas');
  inpaintedSmall.width = CV_WIDTH;
  inpaintedSmall.height = CV_HEIGHT;
  const inpCtx = inpaintedSmall.getContext('2d')!;
  const inpRgba = buildInpaintedBackground(
    cvImageData.data,
    analysis.foregroundMask,
    CV_WIDTH,
    CV_HEIGHT,
  );
  const inpImageData = new ImageData(new Uint8ClampedArray(inpRgba), CV_WIDTH, CV_HEIGHT);
  inpCtx.putImageData(inpImageData, 0, 0);

  // Inverted alpha mask for crisp full-res original background
  const invMaskSmall = document.createElement('canvas');
  invMaskSmall.width = CV_WIDTH;
  invMaskSmall.height = CV_HEIGHT;
  const invCtx = invMaskSmall.getContext('2d')!;
  const invData = invCtx.createImageData(CV_WIDTH, CV_HEIGHT);
  for (let i = 0; i < analysis.foregroundMask.length; i++) {
    const o = i * 4;
    invData.data[o] = 255;
    invData.data[o + 1] = 255;
    invData.data[o + 2] = 255;
    invData.data[o + 3] = Math.round((1 - analysis.foregroundMask[i]) * 255);
  }
  invCtx.putImageData(invData, 0, 0);

  const crispBgCanvas = document.createElement('canvas');
  crispBgCanvas.width = OUTPUT_WIDTH;
  crispBgCanvas.height = OUTPUT_HEIGHT;
  const crispBgCtx = crispBgCanvas.getContext('2d')!;
  crispBgCtx.drawImage(originalCanvas, 0, 0);
  crispBgCtx.globalCompositeOperation = 'destination-in';
  crispBgCtx.imageSmoothingEnabled = true;
  crispBgCtx.imageSmoothingQuality = 'high';
  crispBgCtx.drawImage(invMaskSmall, 0, 0, OUTPUT_WIDTH, OUTPUT_HEIGHT);
  crispBgCtx.globalCompositeOperation = 'source-over';

  const backgroundCanvas = document.createElement('canvas');
  backgroundCanvas.width = OUTPUT_WIDTH;
  backgroundCanvas.height = OUTPUT_HEIGHT;
  const bgCtx = backgroundCanvas.getContext('2d')!;
  bgCtx.imageSmoothingEnabled = true;
  bgCtx.imageSmoothingQuality = 'high';
  // Draw smooth inpainted base first, then layer crisp HD unmasked background on top
  bgCtx.filter = 'blur(4px)';
  bgCtx.drawImage(inpaintedSmall, 0, 0, OUTPUT_WIDTH, OUTPUT_HEIGHT);
  bgCtx.filter = 'none';
  bgCtx.drawImage(crispBgCanvas, 0, 0);

  // 5. Render depth heatmap visualization canvas
  const depthSmall = document.createElement('canvas');
  depthSmall.width = CV_WIDTH;
  depthSmall.height = CV_HEIGHT;
  const depthSmallCtx = depthSmall.getContext('2d')!;
  const heatmapRgba = renderDepthColorMap(analysis.depthMap);
  depthSmallCtx.putImageData(
    new ImageData(new Uint8ClampedArray(heatmapRgba), CV_WIDTH, CV_HEIGHT),
    0,
    0,
  );

  const depthCanvas = document.createElement('canvas');
  depthCanvas.width = OUTPUT_WIDTH;
  depthCanvas.height = OUTPUT_HEIGHT;
  const depthCtx = depthCanvas.getContext('2d')!;
  depthCtx.imageSmoothingEnabled = true;
  depthCtx.imageSmoothingQuality = 'high';
  depthCtx.drawImage(depthSmall, 0, 0, OUTPUT_WIDTH, OUTPUT_HEIGHT);

  const processingMs = Math.max(12, Math.round(performance.now() - start));

  const result: ProcessedSpatialLayers = {
    src,
    width: OUTPUT_WIDTH,
    height: OUTPUT_HEIGHT,
    originalCanvas,
    foregroundCanvas,
    backgroundCanvas,
    depthCanvas,
    analysis,
    processingMs,
  };

  if (layerCache.size > 16) {
    const firstKey = layerCache.keys().next().value;
    if (firstKey) layerCache.delete(firstKey);
  }
  layerCache.set(src, result);

  return result;
}

/**
 * Downscales an uploaded File into a clean local data URL so it can be
 * processed locally and optionally persisted without cloud uploads.
 */
export function readLocalImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer el archivo local.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const maxDim = 1280;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.88));
      };
      img.onerror = () => reject(new Error('Formato de imagen no compatible.'));
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
