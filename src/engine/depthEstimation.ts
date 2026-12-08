export interface DepthAnalysisResult {
  width: number;
  height: number;
  depthMap: Float32Array; // [0..1], 1 = closest foreground, 0 = farthest background
  foregroundMask: Float32Array; // [0..1] soft alpha mask
  threshold: number;
  separationScore: number; // 0..100
  foregroundCoverage: number; // 0..100 percent
  subjectTopY: number; // 0..1 normalized Y coordinate of upper foreground silhouette
  suitability: 'Óptima' | 'Buena' | 'Moderada';
}

/**
 * Computes luminance (Rec. 709) normalized to [0, 1].
 */
export function computeLuminance(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): Float32Array {
  const total = width * height;
  const lum = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const o = i * 4;
    lum[i] = (0.2126 * rgba[o] + 0.7152 * rgba[o + 1] + 0.0722 * rgba[o + 2]) / 255;
  }
  return lum;
}

/**
 * Separable box blur on a Float32Array field for fast O(N) smoothing.
 */
export function boxBlurFloat(
  src: Float32Array,
  width: number,
  height: number,
  radius: number,
): Float32Array {
  if (radius <= 0) return new Float32Array(src);
  const temp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  const windowSize = radius * 2 + 1;

  // Horizontal pass
  for (let y = 0; y < height; y++) {
    const row = y * width;
    let sum = 0;
    for (let x = -radius; x <= radius; x++) {
      const cx = Math.min(width - 1, Math.max(0, x));
      sum += src[row + cx];
    }
    for (let x = 0; x < width; x++) {
      temp[row + x] = sum / windowSize;
      const removeX = Math.max(0, x - radius);
      const addX = Math.min(width - 1, x + radius + 1);
      sum += src[row + addX] - src[row + removeX];
    }
  }

  // Vertical pass
  for (let x = 0; x < width; x++) {
    let sum = 0;
    for (let y = -radius; y <= radius; y++) {
      const cy = Math.min(height - 1, Math.max(0, y));
      sum += temp[cy * width + x];
    }
    for (let y = 0; y < height; y++) {
      out[y * width + x] = sum / windowSize;
      const removeY = Math.max(0, y - radius);
      const addY = Math.min(height - 1, y + radius + 1);
      sum += temp[addY * width + x] - temp[removeY * width + x];
    }
  }

  return out;
}

/**
 * Estimates per-pixel relative depth locally using multi-cue computer vision:
 * 1. Focus/sharpness cue (Sobel gradient energy -> in-focus subjects vs bokeh background)
 * 2. Border color contrast saliency (distance from top/upper-edge background color distribution)
 * 3. Geometric perspective prior (foreground tends to anchor below upper sky horizon)
 * 4. Multi-scale smoothing & normalization to [0, 1]
 */
export function estimateDepthMap(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): DepthAnalysisResult {
  const total = width * height;
  if (total === 0) {
    return {
      width,
      height,
      depthMap: new Float32Array(0),
      foregroundMask: new Float32Array(0),
      threshold: 0.5,
      separationScore: 0,
      foregroundCoverage: 0,
      subjectTopY: 0.35,
      suitability: 'Moderada',
    };
  }

  const lum = computeLuminance(rgba, width, height);

  // 1. Sample upper border & upper-left/right corners to model distant background / sky color
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  let bgSamples = 0;
  const topRows = Math.max(2, Math.floor(height * 0.14));
  const sideCols = Math.max(2, Math.floor(width * 0.1));

  for (let y = 0; y < topRows; y++) {
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      bgR += rgba[o];
      bgG += rgba[o + 1];
      bgB += rgba[o + 2];
      bgSamples++;
    }
  }
  for (let y = topRows; y < Math.floor(height * 0.45); y++) {
    for (let x = 0; x < sideCols; x++) {
      const oL = (y * width + x) * 4;
      const oR = (y * width + (width - 1 - x)) * 4;
      bgR += rgba[oL] + rgba[oR];
      bgG += rgba[oL + 1] + rgba[oR + 1];
      bgB += rgba[oL + 2] + rgba[oR + 2];
      bgSamples += 2;
    }
  }
  bgR /= Math.max(1, bgSamples);
  bgG /= Math.max(1, bgSamples);
  bgB /= Math.max(1, bgSamples);

  // 2. Compute Sobel edge / focus sharpness field and color saliency field
  const sharpness = new Float32Array(total);
  const colorContrast = new Float32Array(total);

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      const gx =
        -lum[idx - width - 1] +
        lum[idx - width + 1] -
        2 * lum[idx - 1] +
        2 * lum[idx + 1] -
        lum[idx + width - 1] +
        lum[idx + width + 1];
      const gy =
        -lum[idx - width - 1] -
        2 * lum[idx - width] -
        lum[idx - width + 1] +
        lum[idx + width - 1] +
        2 * lum[idx + width] +
        lum[idx + width + 1];
      sharpness[idx] = Math.min(1, Math.sqrt(gx * gx + gy * gy) * 1.35);
    }
  }

  for (let i = 0; i < total; i++) {
    const o = i * 4;
    const dr = (rgba[o] - bgR) / 255;
    const dg = (rgba[o + 1] - bgG) / 255;
    const db = (rgba[o + 2] - bgB) / 255;
    // Perceptual color distance from distant sky/backdrop
    const dist = Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11);
    colorContrast[i] = Math.min(1, dist * 1.95);
  }

  // Spread focus energy across solid subject interiors (multi-scale density)
  const focusRadius = Math.max(2, Math.round(Math.min(width, height) * 0.045));
  const sharpSmooth = boxBlurFloat(sharpness, width, height, focusRadius);
  const sharpWide = boxBlurFloat(sharpSmooth, width, height, focusRadius * 2);
  const colorSmooth = boxBlurFloat(colorContrast, width, height, Math.max(1, Math.round(focusRadius * 0.55)));

  // Normalize sharpWide for adaptive contrast
  let maxSharp = 0.001;
  for (let i = 0; i < total; i++) {
    if (sharpWide[i] > maxSharp) maxSharp = sharpWide[i];
  }

  // 3. Fuse cues with subtle vertical & central subject prior
  const rawDepth = new Float32Array(total);
  for (let y = 0; y < height; y++) {
    const ny = y / Math.max(1, height - 1); // 0 = top, 1 = bottom
    // Sky/top suppression, ground/foreground support
    const verticalPrior = Math.pow(Math.max(0, (ny - 0.12) / 0.88), 0.72);

    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const nx = (x / Math.max(1, width - 1)) * 2 - 1; // -1..1
      // Soft elliptical center saliency around typical portrait/subject region
      const cy = (ny - 0.62) / 0.52;
      const cx = nx / 0.82;
      const centerPrior = Math.exp(-0.5 * (cx * cx + cy * cy));

      const focusCue = Math.min(1, (sharpSmooth[idx] * 0.55 + sharpWide[idx] * 0.45) / maxSharp);
      const colorCue = colorSmooth[idx];

      // Weighted fusion calibrated for clear foreground/background separation
      const combined =
        colorCue * 0.42 +
        focusCue * 0.32 +
        verticalPrior * 0.14 +
        centerPrior * 0.12;

      // Preserve crisp sky/backdrop separation in the very top band if color matches background
      const skyDamping = ny < 0.28 && colorCue < 0.22 ? 0.35 : 1.0;
      rawDepth[idx] = combined * skyDamping;
    }
  }

  // 4. Smooth depth map and normalize to [0, 1]
  const smoothRadius = Math.max(2, Math.round(Math.min(width, height) * 0.022));
  const smoothed = boxBlurFloat(rawDepth, width, height, smoothRadius);

  let minD = Infinity;
  let maxD = -Infinity;
  for (let i = 0; i < total; i++) {
    const v = smoothed[i];
    if (v < minD) minD = v;
    if (v > maxD) maxD = v;
  }
  const range = Math.max(1e-5, maxD - minD);
  const depthMap = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    depthMap[i] = Math.min(1, Math.max(0, (smoothed[i] - minD) / range));
  }

  return segmentLayers(depthMap, width, height);
}

/**
 * Segments a normalized [0, 1] depth map into soft Foreground/Background layers
 * using Otsu variance maximization and computes separation metrics.
 */
export function segmentLayers(
  depthMap: Float32Array,
  width: number,
  height: number,
): DepthAnalysisResult {
  const total = width * height;
  if (total === 0) {
    return {
      width,
      height,
      depthMap,
      foregroundMask: new Float32Array(0),
      threshold: 0.5,
      separationScore: 0,
      foregroundCoverage: 0,
      subjectTopY: 0.35,
      suitability: 'Moderada',
    };
  }

  // Build 64-bin histogram for fast Otsu thresholding
  const bins = 64;
  const hist = new Float32Array(bins);
  for (let i = 0; i < total; i++) {
    const b = Math.min(bins - 1, Math.max(0, Math.floor(depthMap[i] * (bins - 1))));
    hist[b]++;
  }

  let sumAll = 0;
  for (let b = 0; b < bins; b++) sumAll += b * hist[b];

  let sumBg = 0;
  let weightBg = 0;
  let maxBetweenVar = -1;
  let bestBin = Math.floor(bins * 0.52);

  for (let b = 0; b < bins - 1; b++) {
    weightBg += hist[b];
    if (weightBg === 0) continue;
    const weightFg = total - weightBg;
    if (weightFg === 0) break;

    sumBg += b * hist[b];
    const meanBg = sumBg / weightBg;
    const meanFg = (sumAll - sumBg) / weightFg;
    const diff = meanBg - meanFg;
    const betweenVar = weightBg * weightFg * diff * diff;

    if (betweenVar > maxBetweenVar) {
      maxBetweenVar = betweenVar;
      bestBin = b;
    }
  }

  const rawThreshold = bestBin / (bins - 1);
  // Clamp threshold to sensible range so foreground isn't empty or 100% full
  const threshold = Math.min(0.68, Math.max(0.36, rawThreshold));
  const feather = 0.085;

  const rawMask = new Float32Array(total);
  let fgSum = 0;
  let bgSum = 0;
  let fgCount = 0;
  let bgCount = 0;

  for (let i = 0; i < total; i++) {
    const d = depthMap[i];
    // Smoothstep transition around threshold
    const t = Math.min(1, Math.max(0, (d - (threshold - feather)) / (2 * feather)));
    const alpha = t * t * (3 - 2 * t);
    rawMask[i] = alpha;

    if (alpha >= 0.5) {
      fgSum += d;
      fgCount++;
    } else {
      bgSum += d;
      bgCount++;
    }
  }

  // Light feather smoothing on mask for clean photographic cutout edges
  const foregroundMask = boxBlurFloat(
    rawMask,
    width,
    height,
    Math.max(1, Math.round(Math.min(width, height) * 0.009)),
  );

  // Find upper silhouette Y of subject (first row with >= 6% foreground width)
  let subjectTopRow = Math.floor(height * 0.35);
  for (let y = Math.floor(height * 0.08); y < height; y++) {
    let rowFg = 0;
    const offset = y * width;
    for (let x = 0; x < width; x++) {
      if (foregroundMask[offset + x] > 0.55) rowFg++;
    }
    if (rowFg >= width * 0.06) {
      subjectTopRow = y;
      break;
    }
  }

  const meanFgDepth = fgCount > 0 ? fgSum / fgCount : 0.7;
  const meanBgDepth = bgCount > 0 ? bgSum / bgCount : 0.2;
  const depthDelta = Math.max(0, meanFgDepth - meanBgDepth);

  const separationScore = Math.round(Math.min(99, Math.max(38, depthDelta * 155)));
  const foregroundCoverage = Math.round((fgCount / total) * 100);
  const suitability: DepthAnalysisResult['suitability'] =
    separationScore >= 72 ? 'Óptima' : separationScore >= 55 ? 'Buena' : 'Moderada';

  return {
    width,
    height,
    depthMap,
    foregroundMask,
    threshold,
    separationScore,
    foregroundCoverage,
    subjectTopY: Number((subjectTopRow / Math.max(1, height)).toFixed(3)),
    suitability,
  };
}

/**
 * Generates an inpainted background RGBA buffer where foreground pixels
 * are filled smoothly from neighboring background edges so parallax shifts
 * never expose black seams or duplicate silhouettes.
 */
export function buildInpaintedBackground(
  rgba: Uint8ClampedArray,
  foregroundMask: Float32Array,
  width: number,
  height: number,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba);
  const total = width * height;
  const filled = new Uint8Array(total);

  // Mark confident background pixels
  for (let i = 0; i < total; i++) {
    filled[i] = foregroundMask[i] < 0.38 ? 1 : 0;
  }

  // Horizontal nearest-background interpolation (fast scanline inpainting)
  const leftIdx = new Int32Array(width);
  const rightIdx = new Int32Array(width);

  for (let y = 0; y < height; y++) {
    const row = y * width;
    let lastValid = -1;
    for (let x = 0; x < width; x++) {
      if (filled[row + x]) lastValid = x;
      leftIdx[x] = lastValid;
    }
    lastValid = -1;
    for (let x = width - 1; x >= 0; x--) {
      if (filled[row + x]) lastValid = x;
      rightIdx[x] = lastValid;
    }

    for (let x = 0; x < width; x++) {
      const idx = row + x;
      if (filled[idx]) continue;

      const lx = leftIdx[x];
      const rx = rightIdx[x];
      const dst = idx * 4;

      if (lx !== -1 && rx !== -1) {
        const span = Math.max(1, rx - lx);
        const t = (x - lx) / span;
        const lOff = (row + lx) * 4;
        const rOff = (row + rx) * 4;
        out[dst] = Math.round(rgba[lOff] * (1 - t) + rgba[rOff] * t);
        out[dst + 1] = Math.round(rgba[lOff + 1] * (1 - t) + rgba[rOff + 1] * t);
        out[dst + 2] = Math.round(rgba[lOff + 2] * (1 - t) + rgba[rOff + 2] * t);
        out[dst + 3] = 255;
      } else if (lx !== -1) {
        const lOff = (row + lx) * 4;
        out[dst] = rgba[lOff];
        out[dst + 1] = rgba[lOff + 1];
        out[dst + 2] = rgba[lOff + 2];
        out[dst + 3] = 255;
      } else if (rx !== -1) {
        const rOff = (row + rx) * 4;
        out[dst] = rgba[rOff];
        out[dst + 1] = rgba[rOff + 1];
        out[dst + 2] = rgba[rOff + 2];
        out[dst + 3] = 255;
      }
    }
  }

  return out;
}

/**
 * Renders the normalized depth map into a high-contrast One UI spatial heatmap
 * (deep navy = distant background, sapphire = mid-ground, crisp cyan-white = closest foreground).
 */
export function renderDepthColorMap(depthMap: Float32Array): Uint8ClampedArray {
  const out = new Uint8ClampedArray(depthMap.length * 4);
  for (let i = 0; i < depthMap.length; i++) {
    const d = Math.min(1, Math.max(0, depthMap[i]));
    let r = 0;
    let g = 0;
    let b = 0;

    if (d < 0.35) {
      const t = d / 0.35;
      r = Math.round(11 + t * 14);
      g = Math.round(16 + t * 44);
      b = Math.round(34 + t * 92);
    } else if (d < 0.7) {
      const t = (d - 0.35) / 0.35;
      r = Math.round(25 + t * 45);
      g = Math.round(60 + t * 115);
      b = Math.round(126 + t * 124);
    } else {
      const t = (d - 0.7) / 0.3;
      r = Math.round(70 + t * 182);
      g = Math.round(175 + t * 76);
      b = Math.round(250 + t * 5);
    }

    const o = i * 4;
    out[o] = r;
    out[o + 1] = g;
    out[o + 2] = b;
    out[o + 3] = 255;
  }
  return out;
}
