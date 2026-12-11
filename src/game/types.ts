import type { GradePreset } from '../math/types';
import type { ShipColorKey } from '../storage/profileStore';

export type EnemyKind = 'asteroid' | 'drone' | 'ufo' | 'boss';

export interface PlayerShip {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  colorKey: ShipColorKey;
  fuel: number;
  ammo: number;
  shield: number;
  maxShield: number;
  fireCooldown: number;
  invulnerableTimer: number;
  doubleLaserTimer: number;
  magnetTimer: number;
  thrusterPhase: number;
}

export interface Bullet {
  id: number;
  x: number;
  y: number;
  vy: number;
  radius: number;
  color: string;
}

export interface EnemyBullet {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  pulse: number;
}

export type EnemyBehavior = 'standard' | 'seeker' | 'splitter' | 'fragment';

export interface Enemy {
  id: number;
  kind: EnemyKind;
  behavior: EnemyBehavior;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  scoreValue: number;
  wobblePhase: number;
  wobbleAmp: number;
  hue: number;
  hitFlash: number;
  fireCooldown: number;
  chargeTimer: number;
  phase2Announced?: boolean;
}

export interface StarPickup {
  id: number;
  x: number;
  y: number;
  vy: number;
  radius: number;
  kind: 'star' | 'fuel_drop' | 'ammo_drop' | 'shield_drop' | 'magnet_drop';
  pulse: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  shape: 'circle' | 'star';
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
}

export interface BackgroundLayerItem {
  x: number;
  y: number;
  size: number;
  speed: number;
  alpha: number;
}

export interface SectorTheme {
  sector: number;
  name: string;
  skyTop: string;
  skyBottom: string;
  cloudColor: string;
  starAlpha: number;
  enemiesToClear: number;
  spawnIntervalSec: number;
  speedMultiplier: number;
  hasBoss: boolean;
}

export interface HudSnapshot {
  score: number;
  sector: number;
  sectorName: string;
  sectorProgress: number;
  sectorGoal: number;
  fuel: number;
  ammo: number;
  shield: number;
  maxShield: number;
  combo: number;
  isBossActive: boolean;
  doubleLaserSec: number;
  starPowerPct: number;
}

export type ResourceShortageKind = 'fuel' | 'ammo' | 'shield';

export interface EnemyCombatProfile {
  maxActiveEnemyBullets: number;
  maxEnemiesOnScreen: number;
  enemyBulletSpeed: number;
  bossFireIntervalSec: number;
  bossShotCountPhase1: number;
  bossShotCountPhase2: number;
  ufoCanShoot: boolean;
  ufoFireIntervalSec: number;
  pairSpawnChance: number;
  armoredDroneChance: number;
  seekerChance: number;
  splitterChance: number;
  telegraphDurationSec: number;
}

export interface GameConfig {
  gradePreset: GradePreset;
  colorKey: ShipColorKey;
}
