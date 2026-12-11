import type { GradePreset } from '../math/types';
import type { EnemyCombatProfile, EnemyKind, SectorTheme } from './types';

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
    (1.58 - Math.min(0.68, (safeSector - 1) * 0.052)) / Math.max(0.82, gradeFactor)
  );

  return {
    sector: safeSector,
    name: `${base.name}${cycleSuffix}`,
    skyTop: base.skyTop,
    skyBottom: base.skyBottom,
    cloudColor: base.cloudColor,
    starAlpha: base.starAlpha,
    enemiesToClear: Math.min(45, 13 + (safeSector - 1) * 3),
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
  const tier = Math.max(1, Math.floor(Math.max(2, sector) / 2));
  if (gradePreset === 'tk') {
    return 14 + Math.min(28, tier * 4);
  }
  if (gradePreset === 'sd12') {
    return 18 + Math.min(35, tier * 5);
  }
  if (gradePreset === 'sd34') {
    return 22 + Math.min(42, tier * 6);
  }
  return 26 + Math.min(42, tier * 6);
}

/**
 * Balanced Sector 1–15+ enemy resistance curve:
 * - Sector 1–3: Warmup; Mini-Boss (S2) fires 1 slow telegraphed orb.
 * - Sector 4–5: UFOs start firing occasional slow plasma shots; Boss Phase 2 uses gentle 2-orb spread for SD 3–6.
 * - Sector 6–9: Seeker drones unlock with gentle horizontal tracking.
 * - Sector 10–14: Splitter asteroids (2 HP -> 2 small fragments) unlock; Boss Phase 2 uses wide 3-orb fan for SD 3–6.
 * - Sector 15+: All speeds and bullet caps stay asymptotically bounded so Sector 15–20+ remain fair and playable.
 */
export function getEnemyCombatProfile(
  sector: number,
  gradePreset: GradePreset
): EnemyCombatProfile {
  const safeSector = Math.max(1, Math.floor(sector));
  const sectorProgress = Math.min(13, Math.max(0, safeSector - 2)); // caps at Sector 15

  const maxActiveEnemyBullets =
    gradePreset === 'tk' ? 2 : gradePreset === 'sd12' ? 3 : 4;
  const maxEnemiesOnScreen =
    gradePreset === 'tk' ? 5 : gradePreset === 'sd12' ? 6 : 7;

  const baseBulletSpeed: Record<GradePreset, number> = {
    tk: 145,
    sd12: 170,
    sd34: 192,
    sd56: 210,
  };
  const enemyBulletSpeed = Math.round(baseBulletSpeed[gradePreset] + sectorProgress * 3.2);

  const baseBossInterval: Record<GradePreset, number> = {
    tk: 3.4,
    sd12: 3.0,
    sd34: 2.7,
    sd56: 2.5,
  };
  const minBossInterval: Record<GradePreset, number> = {
    tk: 2.6,
    sd12: 2.2,
    sd34: 1.95,
    sd56: 1.8,
  };
  const bossFireIntervalSec =
    Math.round(
      Math.max(
        minBossInterval[gradePreset],
        baseBossInterval[gradePreset] - sectorProgress * 0.06
      ) * 100
    ) / 100;

  const isUpperGrade = gradePreset === 'sd34' || gradePreset === 'sd56';
  const bossShotCountPhase1 = isUpperGrade && safeSector >= 10 ? 2 : 1;
  let bossShotCountPhase2 = 1;
  if (gradePreset === 'sd12' && safeSector >= 4) {
    bossShotCountPhase2 = 2;
  } else if (isUpperGrade) {
    bossShotCountPhase2 = safeSector >= 10 ? 3 : safeSector >= 4 ? 2 : 1;
  }

  const ufoCanShoot = safeSector >= 4;
  const baseUfoInterval: Record<GradePreset, number> = {
    tk: 4.5,
    sd12: 3.9,
    sd34: 3.4,
    sd56: 3.1,
  };
  const ufoFireIntervalSec =
    Math.round(
      Math.max(2.3, baseUfoInterval[gradePreset] - Math.min(11, Math.max(0, safeSector - 4)) * 0.07) *
        100
    ) / 100;

  const pairRates: Record<GradePreset, number> = {
    tk: 0.16,
    sd12: 0.22,
    sd34: 0.28,
    sd56: 0.32,
  };
  const armoredDroneRates: Record<GradePreset, number> = {
    tk: 0.25,
    sd12: 0.35,
    sd34: 0.42,
    sd56: 0.48,
  };
  const seekerRates: Record<GradePreset, number> = {
    tk: 0.22,
    sd12: 0.3,
    sd34: 0.38,
    sd56: 0.44,
  };
  const splitterRates: Record<GradePreset, number> = {
    tk: 0.2,
    sd12: 0.28,
    sd34: 0.35,
    sd56: 0.42,
  };

  const telegraphDurationSec =
    gradePreset === 'tk' ? 0.7 : gradePreset === 'sd12' ? 0.62 : 0.55;

  return {
    maxActiveEnemyBullets,
    maxEnemiesOnScreen,
    enemyBulletSpeed,
    bossFireIntervalSec,
    bossShotCountPhase1,
    bossShotCountPhase2,
    ufoCanShoot,
    ufoFireIntervalSec,
    pairSpawnChance: safeSector >= 4 ? pairRates[gradePreset] : 0,
    armoredDroneChance: safeSector >= 7 ? armoredDroneRates[gradePreset] : 0,
    seekerChance: safeSector >= 6 ? seekerRates[gradePreset] : 0,
    splitterChance: safeSector >= 10 ? splitterRates[gradePreset] : 0,
    telegraphDurationSec,
  };
}
