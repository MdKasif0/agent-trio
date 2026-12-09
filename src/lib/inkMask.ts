/**
 * Ink-splash theme transition, modelled on a reference recording:
 * the new theme bleeds out of the toggle as hard-edged ink, with tendrils, droplets that land
 * ahead of the front and islands of the old theme left behind, reaching the far corner in 1.5 s.
 *
 * How: a low-resolution "reveal-time map" (one value per pixel: when it turns to the new theme)
 * is built from distance + fractal noise, then rank-equalised so threshold p reveals exactly p of
 * the screen. An SVG filter thresholds the up-scaled map (smooth, crisp edges at any size) and a
 * SMIL animation drives the threshold along the measured coverage curve. The SVG is used as the
 * mask of the View Transition's new snapshot. Pure functions here; the DOM side is ThemeToggle.
 */

/** Total reveal time measured from the recording (both directions). */
export const INK_DURATION_MS = 1500;

/**
 * Share of the screen showing the new theme over time, measured frame by frame from the
 * recording (60 fps): soft start, two surges with a short hold in between, eased finish.
 * [time 0..1, coverage 0..1]
 */
export const INK_CURVE: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.033, 0.02],
  [0.1, 0.043],
  [0.167, 0.061],
  [0.233, 0.109],
  [0.3, 0.148],
  [0.367, 0.191],
  [0.433, 0.257],
  [0.5, 0.369],
  [0.567, 0.463],
  [0.633, 0.522],
  [0.7, 0.588],
  [0.767, 0.674],
  [0.833, 0.794],
  [0.9, 0.903],
  [0.967, 0.969],
  [1, 1],
];

/** Small, fast, seeded PRNG (mulberry32). */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 2-D value noise in [-1, 1] on a hashed lattice, with smooth interpolation. */
function valueNoise(seed: number) {
  const rand = rng(seed);
  const perm = new Uint16Array(512);
  const vals = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    perm[i] = i;
    vals[i] = rand() * 2 - 1;
  }
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];
  const at = (x: number, y: number) => vals[perm[(perm[x & 255] + y) & 511]];
  const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  return (x: number, y: number) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = smooth(x - x0);
    const fy = smooth(y - y0);
    const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * fx;
    const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * fx;
    return a + (b - a) * fy;
  };
}

function fbm(noise: (x: number, y: number) => number, x: number, y: number, octaves: number) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise(x * freq, y * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}

export type InkFieldOptions = {
  /** Field size in pixels (the mask is scaled up to the viewport). */
  width: number;
  height: number;
  /** Where the ink starts, as fractions of the width and height (the toggle's centre). */
  originX: number;
  originY: number;
  /** Viewport aspect ratio (width / height), so the splash is round, not stretched. */
  aspect: number;
  seed?: number;
};

/**
 * Reveal-time map as alpha values: 255 = revealed first, 0 = revealed last. Rank-equalised, so
 * the share of pixels with alpha above (1 − p)·255 is p.
 */
export function inkField({ width, height, originX, originY, aspect, seed = 7 }: InkFieldOptions): Uint8ClampedArray {
  const n = width * height;
  const value = new Float32Array(n);
  const big = valueNoise(seed);
  const fine = valueNoise(seed + 101);
  const warp = valueNoise(seed + 202);
  const streak = valueNoise(seed + 303);

  // Distance is measured in "height units" so circles stay round on wide screens.
  const ox = originX * aspect;
  const oy = originY;
  const far = Math.max(Math.hypot(ox, oy), Math.hypot(aspect - ox, oy), Math.hypot(ox, 1 - oy), Math.hypot(aspect - ox, 1 - oy));

  for (let j = 0; j < height; j++) {
    const v = (j + 0.5) / height;
    for (let i = 0; i < width; i++) {
      const u = ((i + 0.5) / width) * aspect;
      // Domain warp: bends the front into organic lobes.
      const wx = u + 0.22 * fbm(warp, u * 2.1, v * 2.1, 3);
      const wy = v + 0.22 * fbm(warp, u * 2.1 + 9.7, v * 2.1 + 4.3, 3);
      const dx = wx - ox;
      const dy = wy - oy;
      const d = Math.hypot(dx, dy) / far;
      // Radial tendrils: noise in polar coordinates, sharpened into fingers.
      const angle = Math.atan2(dy, dx);
      const s = streak(angle * 7.5 + 40, d * 2.2);
      const fingers = Math.sign(s) * Math.pow(Math.abs(s), 1.6);
      value[j * width + i] =
        d + 0.16 * fbm(big, wx * 3.2, wy * 3.2, 4) + 0.07 * fbm(fine, wx * 16, wy * 16, 3) + 0.035 * fine(wx * 55 + 3.1, wy * 55 - 7.7) - 0.09 * fingers * Math.min(1, d * 3);
    }
  }

  // Droplets that land ahead of the front, and pockets of the old theme left behind it.
  const rand = rng(seed + 404);
  const spots = Math.round((width * height) / 1400);
  for (let k = 0; k < spots; k++) {
    const cx = rand() * width;
    const cy = rand() * height;
    const r = 1.2 + rand() * rand() * 7;
    const early = rand() < 0.62;
    const shift = (early ? -1 : 1) * (0.07 + rand() * 0.12);
    const x0 = Math.max(0, Math.floor(cx - r));
    const x1 = Math.min(width - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const y1 = Math.min(height - 1, Math.ceil(cy + r));
    // Every pixel of a spot gets the same value, so it pops in (or out) as one blob.
    const centre = value[Math.min(height - 1, Math.floor(cy)) * width + Math.min(width - 1, Math.floor(cx))] + shift;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const wob = 1 + 0.35 * fine(x * 0.9 + k, y * 0.9 - k);
        if (Math.hypot(x - cx, y - cy) <= r * wob) value[y * width + x] = centre;
      }
    }
  }

  // Rank-equalise: the k-th pixel to reveal gets alpha 255·(1 − k/n).
  const order = new Uint32Array(n);
  for (let i = 0; i < n; i++) order[i] = i;
  order.sort((a, b) => value[a] - value[b]);
  const alpha = new Uint8ClampedArray(n);
  for (let k = 0; k < n; k++) alpha[order[k]] = Math.round(255 * (1 - k / (n - 1)));
  return alpha;
}

/** Edge sharpness of the threshold (higher = crisper, still anti-aliased after up-scaling). */
export const INK_SLOPE = 120;

/**
 * The animated mask: an SVG that thresholds the reveal map with feComponentTransfer, the
 * threshold following INK_CURVE. alpha' = S·a − S·(1 − p), so pixels with a > 1 − p show.
 */
export function inkMaskSvg(fieldPng: string, width: number, height: number, durationMs = INK_DURATION_MS, nonce = ""): string {
  const s = INK_SLOPE;
  const keyTimes = INK_CURVE.map(([t]) => t.toFixed(3)).join(";");
  // The last value overshoots slightly so the very last pixels are fully opaque.
  const values = INK_CURVE.map(([, p], i) => (-s * (1 - (i === INK_CURVE.length - 1 ? 1 + 2 / s : p))).toFixed(3)).join(";");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">` +
    `<!--${nonce}-->` +
    `<filter id="ink" x="0" y="0" width="100%" height="100%" filterUnits="userSpaceOnUse">` +
    `<feComponentTransfer><feFuncA type="linear" slope="${s}" intercept="${-s}">` +
    `<animate attributeName="intercept" dur="${durationMs}ms" fill="freeze" calcMode="linear" keyTimes="${keyTimes}" values="${values}"/>` +
    `</feFuncA></feComponentTransfer></filter>` +
    `<image href="${fieldPng}" width="${width}" height="${height}" preserveAspectRatio="none" filter="url(#ink)"/>` +
    `</svg>`
  );
}

/** Coverage at time t (0..1) along the measured curve: handy for tests and fallbacks. */
export function inkCoverage(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const i = INK_CURVE.findIndex(([k]) => k >= t);
  const [t0, p0] = INK_CURVE[i - 1];
  const [t1, p1] = INK_CURVE[i];
  return p0 + ((p1 - p0) * (t - t0)) / (t1 - t0);
}
