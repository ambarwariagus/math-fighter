export type RgbTuple = readonly [number, number, number];

export interface SkyStop {
  skyTop: RgbTuple;
  skyMid: RgbTuple;
  skyBottom: RgbTuple;
  cloudRgb: RgbTuple;
  cloudAlpha: number;
  starAlpha: number;
  sunAlpha: number;
  sunY: number;
  moonAlpha: number;
  moonY: number;
  horizonGlowRgb: RgbTuple;
  horizonGlowAlpha: number;
}

export interface SkyVisualState {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  cloudColor: string;
  starAlpha: number;
  sunAlpha: number;
  sunY: number;
  moonAlpha: number;
  moonY: number;
  horizonGlowColor: string;
  horizonGlowAlpha: number;
}

export const SKY_CYCLE_STOPS: readonly SkyStop[] = [
  // 0: Langit Pagi (Bright fresh morning)
  {
    skyTop: [14, 165, 233],
    skyMid: [56, 189, 248],
    skyBottom: [186, 230, 253],
    cloudRgb: [255, 255, 255],
    cloudAlpha: 0.48,
    starAlpha: 0,
    sunAlpha: 0.95,
    sunY: 135,
    moonAlpha: 0,
    moonY: 560,
    horizonGlowRgb: [254, 240, 138],
    horizonGlowAlpha: 0.14,
  },
  // 1: Siang Cerah -> Menuju Sore (Warm golden afternoon)
  {
    skyTop: [37, 99, 235],
    skyMid: [96, 165, 250],
    skyBottom: [253, 224, 171],
    cloudRgb: [255, 248, 230],
    cloudAlpha: 0.42,
    starAlpha: 0.08,
    sunAlpha: 0.95,
    sunY: 255,
    moonAlpha: 0,
    moonY: 500,
    horizonGlowRgb: [253, 186, 116],
    horizonGlowAlpha: 0.36,
  },
  // 2: Senja Jingga (Golden dusk / sunset)
  {
    skyTop: [67, 56, 202],
    skyMid: [190, 92, 160],
    skyBottom: [251, 146, 60],
    cloudRgb: [254, 215, 170],
    cloudAlpha: 0.32,
    starAlpha: 0.42,
    sunAlpha: 0.72,
    sunY: 470,
    moonAlpha: 0.35,
    moonY: 230,
    horizonGlowRgb: [251, 113, 133],
    horizonGlowAlpha: 0.58,
  },
  // 3: Malam Berbintang (Peaceful starry night)
  {
    skyTop: [15, 23, 42],
    skyMid: [30, 41, 92],
    skyBottom: [55, 48, 128],
    cloudRgb: [165, 180, 252],
    cloudAlpha: 0.15,
    starAlpha: 0.92,
    sunAlpha: 0,
    sunY: 620,
    moonAlpha: 0.95,
    moonY: 145,
    horizonGlowRgb: [99, 102, 241],
    horizonGlowAlpha: 0.16,
  },
  // 4: Galaksi Angkasa (Deep space nebula before gentle dawn wrap)
  {
    skyTop: [9, 13, 31],
    skyMid: [49, 25, 98],
    skyBottom: [88, 28, 135],
    cloudRgb: [244, 114, 182],
    cloudAlpha: 0.13,
    starAlpha: 1,
    sunAlpha: 0,
    sunY: 640,
    moonAlpha: 0.62,
    moonY: 165,
    horizonGlowRgb: [192, 132, 252],
    horizonGlowAlpha: 0.24,
  },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function lerpRgb(a: RgbTuple, b: RgbTuple, t: number): [number, number, number] {
  return [
    Math.round(lerp(a[0], b[0], t)),
    Math.round(lerp(a[1], b[1], t)),
    Math.round(lerp(a[2], b[2], t)),
  ];
}

function toRgbString(rgb: readonly [number, number, number]): string {
  return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
}

function toRgbaString(rgb: readonly [number, number, number], alpha: number): string {
  const safeAlpha = Math.max(0, Math.min(1, Math.round(alpha * 1000) / 1000));
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${safeAlpha})`;
}

/**
 * Computes a smoothly blended sky palette for any continuous skyPhase >= 0.
 * Wraps seamlessly around the 5 atmospheric stages (Morning -> Afternoon -> Dusk -> Night -> Space -> Morning).
 */
export function sampleSkyPalette(skyPhase: number): SkyVisualState {
  const count = SKY_CYCLE_STOPS.length;
  const wrapped = ((skyPhase % count) + count) % count;
  const idxA = Math.floor(wrapped);
  const idxB = (idxA + 1) % count;
  const rawT = wrapped - idxA;
  const t = smoothstep(rawT);

  const a = SKY_CYCLE_STOPS[idxA];
  const b = SKY_CYCLE_STOPS[idxB];

  const skyTop = lerpRgb(a.skyTop, b.skyTop, t);
  const skyMid = lerpRgb(a.skyMid, b.skyMid, t);
  const skyBottom = lerpRgb(a.skyBottom, b.skyBottom, t);
  const cloudRgb = lerpRgb(a.cloudRgb, b.cloudRgb, t);
  const cloudAlpha = lerp(a.cloudAlpha, b.cloudAlpha, t);
  const horizonRgb = lerpRgb(a.horizonGlowRgb, b.horizonGlowRgb, t);
  const horizonGlowAlpha = lerp(a.horizonGlowAlpha, b.horizonGlowAlpha, t);

  return {
    skyTop: toRgbString(skyTop),
    skyMid: toRgbString(skyMid),
    skyBottom: toRgbString(skyBottom),
    cloudColor: toRgbaString(cloudRgb, cloudAlpha),
    starAlpha: lerp(a.starAlpha, b.starAlpha, t),
    sunAlpha: lerp(a.sunAlpha, b.sunAlpha, t),
    sunY: lerp(a.sunY, b.sunY, t),
    moonAlpha: lerp(a.moonAlpha, b.moonAlpha, t),
    moonY: lerp(a.moonY, b.moonY, t),
    horizonGlowColor: toRgbaString(horizonRgb, horizonGlowAlpha),
    horizonGlowAlpha,
  };
}

/**
 * Exponentially eases currentSkyPhase toward targetSkyPhase so sector changes glide smoothly over ~3 seconds.
 */
export function advanceSkyPhase(current: number, target: number, dtSec: number): number {
  const factor = 1 - Math.exp(-Math.max(0, dtSec) * 0.95);
  return current + (target - current) * factor;
}
