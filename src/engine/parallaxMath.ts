export interface TiltVector {
  x: number; // Normalized [-1, 1] left/right tilt
  y: number; // Normalized [-1, 1] up/down tilt
}

export interface ParallaxTransforms {
  bgX: number; // px offset
  bgY: number; // px offset
  bgScale: number;
  clockX: number; // px offset for mid-ground One UI lockscreen clock
  clockY: number;
  fgX: number; // px offset (moves opposite / faster relative to background)
  fgY: number;
  fgScale: number;
  rotateXDeg: number;
  rotateYDeg: number;
  sheenX: number; // 0..100 percent
  sheenY: number; // 0..100 percent
}

/**
 * Soft-clamps a raw axis value using tanh so extreme gyroscope angles feel elastic
 * and never abruptly hit a wall.
 */
export function clampTiltAxis(value: number, maxLimit = 1): number {
  if (!Number.isFinite(value)) return 0;
  return Math.tanh(value) * maxLimit;
}

/**
 * Converts Samsung gyroscope orientation angles (gamma: left/right [-90..90],
 * beta: front/back tilt around natural 45deg holding posture) into normalized [-1, 1] tilt.
 */
export function normalizeGyroAngles(
  gamma: number | null,
  beta: number | null,
  neutralBeta = 45,
): TiltVector {
  const safeGamma = typeof gamma === 'number' && Number.isFinite(gamma) ? gamma : 0;
  const safeBeta = typeof beta === 'number' && Number.isFinite(beta) ? beta : neutralBeta;

  // +-26 degrees of comfortable wrist roll reaches full parallax range
  const rawX = safeGamma / 26;
  const rawY = (safeBeta - neutralBeta) / 26;

  return {
    x: clampTiltAxis(rawX, 1),
    y: clampTiltAxis(rawY, 1),
  };
}

/**
 * Frame-rate independent exponential smoothing toward target tilt.
 */
export function smoothTilt(
  current: TiltVector,
  target: TiltVector,
  smoothing = 0.14,
): TiltVector {
  const alpha = Math.min(1, Math.max(0.01, smoothing));
  return {
    x: current.x + (target.x - current.x) * alpha,
    y: current.y + (target.y - current.y) * alpha,
  };
}

/**
 * Computes opposing foreground/background parallax displacement vectors,
 * safety overscan scale, mid-ground clock shift, and specular sheen position.
 */
export function computeParallaxTransforms(
  tilt: TiltVector,
  intensity: number, // 0..100
  viewportWidth: number,
  viewportHeight: number,
): ParallaxTransforms {
  const strength = Math.min(1, Math.max(0, intensity / 100));
  const clampedX = Math.min(1, Math.max(-1, tilt.x));
  const clampedY = Math.min(1, Math.max(-1, tilt.y));

  // Background moves subtly WITH tilt; Foreground shifts OPPOSITE and further for strong 3D depth separation
  const maxBgShiftX = viewportWidth * 0.032 * strength;
  const maxBgShiftY = viewportHeight * 0.022 * strength;

  const maxFgShiftX = viewportWidth * 0.056 * strength;
  const maxFgShiftY = viewportHeight * 0.036 * strength;

  const bgX = clampedX * maxBgShiftX;
  const bgY = clampedY * maxBgShiftY;

  const fgX = -clampedX * maxFgShiftX;
  const fgY = -clampedY * maxFgShiftY;

  // Mid-plane clock sits physically between background and foreground
  const clockX = -clampedX * viewportWidth * 0.014 * strength;
  const clockY = -clampedY * viewportHeight * 0.01 * strength;

  // Scale slightly > 1 so shifted edges never expose empty canvas borders
  const bgScale = 1.07 + strength * 0.05;
  const fgScale = 1.08 + strength * 0.06;

  return {
    bgX,
    bgY,
    bgScale,
    clockX,
    clockY,
    fgX,
    fgY,
    fgScale,
    rotateXDeg: -clampedY * 4.5 * strength,
    rotateYDeg: clampedX * 5.2 * strength,
    sheenX: 50 + clampedX * 32,
    sheenY: 36 + clampedY * 24,
  };
}
