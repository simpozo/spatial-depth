import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInpaintedBackground,
  estimateDepthMap,
  renderDepthColorMap,
} from './depthEstimation';
import {
  clampTiltAxis,
  computeParallaxTransforms,
  normalizeGyroAngles,
  smoothTilt,
} from './parallaxMath';
import {
  applyWallpaperToTargets,
  deserializeWallpapersState,
  serializeWallpapersState,
  WALLPAPER_TARGET_OPTIONS,
  type ActiveWallpapersState,
} from './wallpaperStore';

function createSyntheticPortraitBuffer(width: number, height: number): Uint8ClampedArray {
  // Smooth pale blue sky background + sharp high-contrast dark textured subject in lower-center
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      const inSubject =
        x >= width * 0.3 &&
        x <= width * 0.7 &&
        y >= height * 0.35 &&
        y <= height * 0.92;

      if (inSubject) {
        // High-frequency crisp texture representing focused foreground subject
        const stripe = (x + y) % 2 === 0 ? 35 : 88;
        rgba[o] = stripe;
        rgba[o + 1] = stripe - 12;
        rgba[o + 2] = 28;
        rgba[o + 3] = 255;
      } else {
        // Smooth bright distant sky backdrop
        rgba[o] = 212;
        rgba[o + 1] = 228;
        rgba[o + 2] = 246;
        rgba[o + 3] = 255;
      }
    }
  }
  return rgba;
}

test('estimateDepthMap assigns higher depth to sharp centered subject than distant sky', () => {
  const width = 48;
  const height = 84;
  const rgba = createSyntheticPortraitBuffer(width, height);
  const result = estimateDepthMap(rgba, width, height);

  assert.equal(result.depthMap.length, width * height);
  assert.equal(result.foregroundMask.length, width * height);

  const skyIdx = 4 * width + 6;
  const subjectIdx = Math.floor(height * 0.65) * width + Math.floor(width * 0.5);

  assert.ok(
    result.depthMap[subjectIdx] > result.depthMap[skyIdx] + 0.3,
    `Expected subject depth (${result.depthMap[subjectIdx]}) > sky depth (${result.depthMap[skyIdx]})`,
  );
  assert.ok(result.foregroundMask[subjectIdx] > 0.75);
  assert.ok(result.foregroundMask[skyIdx] < 0.25);
  assert.ok(result.separationScore >= 60);
  assert.ok(result.foregroundCoverage > 15 && result.foregroundCoverage < 75);
});

test('buildInpaintedBackground replaces foreground silhouette with surrounding backdrop color', () => {
  const width = 40;
  const height = 40;
  const rgba = createSyntheticPortraitBuffer(width, height);
  const analysis = estimateDepthMap(rgba, width, height);
  const inpainted = buildInpaintedBackground(rgba, analysis.foregroundMask, width, height);

  const centerOffset = (Math.floor(height * 0.65) * width + Math.floor(width * 0.5)) * 4;
  // Original subject pixel was dark (~35-88); inpainted background must be close to sky (~212, 228, 246)
  assert.ok(inpainted[centerOffset] > 180, `Expected inpainted R > 180, got ${inpainted[centerOffset]}`);
  assert.ok(inpainted[centerOffset + 2] > 210, `Expected inpainted B > 210, got ${inpainted[centerOffset + 2]}`);
});

test('renderDepthColorMap outputs bright foreground and dark background RGBA pixels', () => {
  const depth = new Float32Array([0.0, 0.5, 1.0]);
  const rgba = renderDepthColorMap(depth);
  assert.equal(rgba.length, 12);
  // Far depth = dark blue/slate
  assert.ok(rgba[0] < 30 && rgba[3] === 255);
  // Closest depth = bright near-white cyan
  assert.ok(rgba[8] > 230 && rgba[9] > 230 && rgba[10] > 240 && rgba[11] === 255);
});

test('parallaxMath moves foreground opposite to background and preserves overscan scale', () => {
  const tilt = normalizeGyroAngles(26, 45, 45);
  assert.ok(tilt.x > 0.6 && tilt.x < 1);
  assert.equal(clampTiltAxis(0), 0);

  const transforms = computeParallaxTransforms({ x: 0.8, y: -0.4 }, 80, 360, 740);
  // Foreground shifts opposite to background along both axes
  assert.ok(transforms.bgX > 0 && transforms.fgX < 0);
  assert.ok(transforms.bgY < 0 && transforms.fgY > 0);
  assert.ok(Math.abs(transforms.fgX) > Math.abs(transforms.bgX));
  assert.ok(transforms.bgScale > 1.05 && transforms.fgScale > 1.05);

  const smoothed = smoothTilt({ x: 0, y: 0 }, { x: 1, y: -1 }, 0.25);
  assert.equal(smoothed.x, 0.25);
  assert.equal(smoothed.y, -0.25);
});

test('wallpaperStore applies spatial wallpaper cleanly to Lock, Home, Both, and Cover screens', () => {
  assert.equal(WALLPAPER_TARGET_OPTIONS.length, 4);
  assert.deepEqual(
    WALLPAPER_TARGET_OPTIONS.map((o) => o.label),
    ['Pantalla de bloqueo', 'Pantalla de inicio', 'Ambos', 'Pantalla de cubierta'],
  );

  const initial: ActiveWallpapersState = {
    lockScreenId: 'wp-1',
    homeScreenId: 'wp-2',
    coverScreenId: 'wp-3',
    savedWallpapers: [
      {
        id: 'wp-1',
        photoId: 'p1',
        title: 'Uno',
        src: '/a.jpg',
        spatial: { enabled: true, intensity: 70, clockBehindSubject: true, clockStyle: 'bold' },
        separationScore: 84,
        appliedAt: '5 nov 2026',
        targets: ['lock'],
      },
    ],
  };

  const nextBoth = applyWallpaperToTargets(
    initial,
    {
      id: 'wp-new',
      photoId: 'p-new',
      title: 'Nuevo espacial',
      src: '/new.jpg',
      spatial: { enabled: true, intensity: 85, clockBehindSubject: true, clockStyle: 'editorial' },
      separationScore: 91,
      appliedAt: '5 nov 2026',
    },
    'both',
  );

  assert.equal(nextBoth.lockScreenId, 'wp-new');
  assert.equal(nextBoth.homeScreenId, 'wp-new');
  assert.equal(nextBoth.coverScreenId, 'wp-3'); // Cover screen untouched

  const nextCover = applyWallpaperToTargets(
    nextBoth,
    {
      id: 'wp-cover',
      photoId: 'p-cov',
      title: 'Cubierta',
      src: '/cov.jpg',
      spatial: { enabled: true, intensity: 75, clockBehindSubject: false, clockStyle: 'minimal' },
      separationScore: 80,
      appliedAt: '5 nov 2026',
    },
    'cover',
  );

  assert.equal(nextCover.coverScreenId, 'wp-cover');
  assert.equal(nextCover.lockScreenId, 'wp-new');

  const raw = serializeWallpapersState(nextCover);
  const restored = deserializeWallpapersState(raw, initial);
  assert.equal(restored.coverScreenId, 'wp-cover');
  assert.equal(restored.lockScreenId, 'wp-new');
  assert.equal(deserializeWallpapersState('{bad-json', initial).lockScreenId, 'wp-1');
});

import {
  applyWallpaperViaNativeBridge,
  isNativeAndroidRuntime,
} from './androidBridge';

test('androidBridge transfers bounded chunks and reports selector status without claiming applied wallpaper', async () => {
  assert.equal(isNativeAndroidRuntime({}), false);
  const webRes = await applyWallpaperViaNativeBridge('AAAA', 'AAAA', 75, 'both', {});
  assert.equal(webRes.ok, false);
  const calls: Array<{ layer: string; chunk: string }> = [];
  const fakeAndroidWin = {
    SamsungWallpaperBridge: {
      isNativeAndroid: () => true,
      beginSpatialWallpaper: (intensity: number, target: string) => {
        assert.equal(intensity, 82); assert.equal(target, 'lock'); return 'test-id';
      },
      appendSpatialLayer: (id: string, layer: string, chunk: string) => {
        assert.equal(id, 'test-id'); calls.push({ layer, chunk }); return 'OK';
      },
      finishSpatialWallpaper: () => 'PROCESSING',
      getSpatialWallpaperStatus: () => 'OPENED',
      cancelSpatialWallpaper: () => {},
    },
  };
  assert.equal(isNativeAndroidRuntime(fakeAndroidWin), true);
  const bg = 'A'.repeat(65540);
  const nativeRes = await applyWallpaperViaNativeBridge('data:image/jpeg;base64,' + bg, 'data:image/png;base64,AAAA', 82, 'lock', fakeAndroidWin);
  assert.equal(nativeRes.ok, true);
  assert.equal(calls.filter(x => x.layer === 'background').map(x => x.chunk).join(''), bg);
  assert.ok(calls.every(x => x.chunk.length <= 32768));
  fakeAndroidWin.SamsungWallpaperBridge.getSpatialWallpaperStatus = () => 'ERROR:selector no disponible';
  const failure = await applyWallpaperViaNativeBridge('AAAA', 'AAAA', 82, 'lock', fakeAndroidWin);
  assert.equal(failure.ok, false);
  assert.equal(failure.message, 'selector no disponible');
});
