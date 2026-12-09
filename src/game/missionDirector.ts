import type { GradePreset } from '../math/types';
import type { EnemyKind, SectorTheme } from './types';

interface BaseTheme {
  name: string;
  skyTop: string;
  skyBottom: string;
  cloudColor: string;
  starAlpha: number;
}

const SECTOR_THEMES: readonly BaseTheme[] = [
  {
    name: 'Langit Pagi',
    skyTop: '#0ea5e9',
    skyBottom: '#bae6fd',
    cloudColor: 'rgba(255, 255, 255, 0.48)',
    starAlpha: 0,
  },
  {
    name: 'Siang Cerah',
    skyTop: '#2563eb',
    skyBottom: '#fde0ab',
    cloudColor: 'rgba(255, 248, 230, 0.42)',
    starAlpha: 0.08,
  },
  {
    name: 'Senja Jingga',
    skyTop: '#4338ca',
    skyBottom: '#fb923c',
    cloudColor: 'rgba(254, 215, 170, 0.32)',
    starAlpha: 0.42,
  },
  {
    name: 'Malam Berbintang',
    skyTop: '#0f172a',
    skyBottom: '#373080',
    cloudColor: 'rgba(165, 180, 252, 0.15)',
    starAlpha: 0.92,
  },
  {
    name: 'Galaksi Angkasa',
    skyTop: '#090d1f',
    skyBottom: '#581c87',
    cloudColor: 'rgba(244, 114, 182, 0.13)',
    starAlpha: 1,
  },
];

const GRADE_SPEED_FACTOR: Record<GradePreset, number> = {
  tk: 0.72,
  sd12: 0.86,
  sd34: 1.0,
  sd56: 1.12,
};

export function getSectorTheme(sector: number, gradePreset: GradePreset): SectorTheme {
  const safeSector = Math.max(1, Math.floor(sector));
  const cycle = Math.floor((safeSector - 1) / SECTOR_THEMES.length);
  const base = SECTOR_THEMES[(safeSector - 1) % SECTOR_THEMES.length];
  const cycleSuffix = cycle > 0 ? ` ${cycle + 1}` : '';

  const gradeFactor = GRADE_SPEED_FACTOR[gradePreset];
  // Smooth asymptotic scaling so endless missions remain playable indefinitely
  const sectorBoost = 1 + Math.min(0.85, (safeSector - 1) * 0.065);
  const spawnIntervalSec = Math.max(
    0.72,
    (1.65 - Math.min(0.75, (safeSector - 1) * 0.055)) / Math.max(0.8, gradeFactor)
  );

  return {
    sector: safeSector,
    name: `${base.name}${cycleSuffix}`,
    skyTop: base.skyTop,
    skyBottom: base.skyBottom,
    cloudColor: base.cloudColor,
    starAlpha: base.starAlpha,
    enemiesToClear: Math.min(18, 7 + Math.floor(safeSector * 1.1)),
    spawnIntervalSec: Math.round(spawnIntervalSec * 100) / 100,
    speedMultiplier: Math.round(gradeFactor * sectorBoost * 100) / 100,
    hasBoss: safeSector % 2 === 0,
  };
}

export function pickEnemyKindForSector(sector: number, rng: () => number = Math.random): EnemyKind {
  const roll = rng();
  if (sector === 1) {
    return roll < 0.7 ? 'asteroid' : 'drone';
  }
  if (sector <= 3) {
    if (roll < 0.45) return 'asteroid';
    if (roll < 0.8) return 'drone';
    return 'ufo';
  }
  if (roll < 0.34) return 'asteroid';
  if (roll < 0.67) return 'drone';
  return 'ufo';
}

export function getBossHpForSector(sector: number, gradePreset: GradePreset): number {
  const base = gradePreset === 'tk' ? 5 : gradePreset === 'sd12' ? 7 : 9;
  return base + Math.min(14, Math.floor(sector / 2) * 2);
}
