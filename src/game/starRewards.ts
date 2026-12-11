import type { ShipColorKey } from '../storage/profileStore';

export interface PilotRank {
  id: string;
  icon: string;
  title: string;
  minStars: number;
  minSector: number;
}

export interface PilotRankProgress {
  current: PilotRank;
  next: PilotRank | null;
  starsToNext: number;
  sectorsToNext: number;
  progressPct: number;
}

export interface ShipUnlockRule {
  minStars: number;
  minSector: number;
}

export const STAR_POWER_STEP_SCORE = 400;
export const DOUBLE_LASER_DURATION_SEC = 7;

export const PILOT_RANKS: readonly PilotRank[] = [
  { id: 'kadet', icon: '🌱', title: 'Kadet Langit', minStars: 0, minSector: 1 },
  { id: 'awan', icon: '🌤️', title: 'Pilot Awan', minStars: 3000, minSector: 3 },
  { id: 'ulung', icon: '✈️', title: 'Penerbang Ulung', minStars: 7500, minSector: 6 },
  { id: 'stratosfer', icon: '🚀', title: 'Kapten Stratosfer', minStars: 15000, minSector: 9 },
  { id: 'bulan', icon: '🌙', title: 'Penjelajah Bulan', minStars: 25000, minSector: 12 },
  { id: 'galaksi', icon: '🌌', title: 'Laksamana Galaksi', minStars: 40000, minSector: 15 },
  { id: 'legenda', icon: '👑', title: 'Legenda Angkasa', minStars: 65000, minSector: 20 },
];

/**
 * Only the starter plane ('sunny') is unlocked initially.
 * All other planes require both a minimum cumulative star count (>= 5,000) and highest sector reached.
 */
export const SHIP_UNLOCK_RULES: Record<ShipColorKey, ShipUnlockRule> = {
  sunny: { minStars: 0, minSector: 1 },
  sky: { minStars: 5000, minSector: 4 },
  berry: { minStars: 8000, minSector: 6 },
  mint: { minStars: 12000, minSector: 8 },
  galaxy: { minStars: 18000, minSector: 10 },
  rainbow: { minStars: 26000, minSector: 12 },
  gold: { minStars: 40000, minSector: 15 },
};

export function isShipUnlocked(
  colorKey: ShipColorKey,
  totalStars: number,
  highestSector: number
): boolean {
  const rule = SHIP_UNLOCK_RULES[colorKey];
  return (
    Math.max(0, Math.floor(totalStars)) >= rule.minStars &&
    Math.max(1, Math.floor(highestSector)) >= rule.minSector
  );
}

export function getPilotRankProgress(
  totalStars: number,
  highestSector: number
): PilotRankProgress {
  const safeStars = Math.max(0, Math.floor(totalStars));
  const safeSector = Math.max(1, Math.floor(highestSector));

  let currentIdx = 0;
  for (let i = 0; i < PILOT_RANKS.length; i += 1) {
    if (safeStars >= PILOT_RANKS[i].minStars && safeSector >= PILOT_RANKS[i].minSector) {
      currentIdx = i;
    }
  }

  const current = PILOT_RANKS[currentIdx];
  const next = PILOT_RANKS[currentIdx + 1] ?? null;

  if (!next) {
    return {
      current,
      next: null,
      starsToNext: 0,
      sectorsToNext: 0,
      progressPct: 100,
    };
  }

  const starSpan = Math.max(1, next.minStars - current.minStars);
  const starRatio = Math.max(0, Math.min(1, (safeStars - current.minStars) / starSpan));

  const sectorSpan = Math.max(1, next.minSector - current.minSector);
  const sectorRatio = Math.max(0, Math.min(1, (safeSector - current.minSector) / sectorSpan));

  // Combined progress reflects both requirements and stays below 100% until both are met
  const combinedPct = Math.round(((starRatio + sectorRatio) / 2) * 100);
  const progressPct = safeStars >= next.minStars && safeSector >= next.minSector
    ? 100
    : Math.min(99, combinedPct);

  return {
    current,
    next,
    starsToNext: Math.max(0, next.minStars - safeStars),
    sectorsToNext: Math.max(0, next.minSector - safeSector),
    progressPct,
  };
}

export function getStarPowerProgress(score: number): {
  currentInCycle: number;
  needed: number;
  progressPct: number;
} {
  const safeScore = Math.max(0, Math.floor(score));
  const currentInCycle = safeScore % STAR_POWER_STEP_SCORE;
  return {
    currentInCycle,
    needed: STAR_POWER_STEP_SCORE,
    progressPct: Math.round((currentInCycle / STAR_POWER_STEP_SCORE) * 100),
  };
}
