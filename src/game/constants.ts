import type { GradePreset } from '../math/types';

export const VIRTUAL_WIDTH = 480;
export const VIRTUAL_HEIGHT = 760;

// Vertical clearance below the 3-row top HUD and above the bottom Fire/Star Power HUD
export const HUD_SAFE_TOP_Y = 205;
export const BOSS_HOVER_Y = HUD_SAFE_TOP_Y + 72; // 277: keeps boss body + HP bar cleanly below HUD
export const PLAYER_MIN_Y = HUD_SAFE_TOP_Y + 25; // 230: keeps player plane below top HUD
export const PLAYER_MAX_Y = VIRTUAL_HEIGHT - 118; // 642: keeps player plane above bottom Fire button

export const PLAYER_RADIUS = 24;
export const PLAYER_SPEED = 330; // px/s
export const PLAYER_START_Y = VIRTUAL_HEIGHT - 150;
export const TOUCH_DRAG_SENSITIVITY = 1.18;

export const MAX_FUEL = 100;
export const MAX_AMMO = 30;
export const MAX_SHIELD = 3;

export const INITIAL_FUEL_REWARD = MAX_FUEL;
export const INITIAL_AMMO_REWARD = MAX_AMMO;
export const REFUEL_REWARD = MAX_FUEL;
export const REARM_REWARD = MAX_AMMO;

export interface FuelDrainProfile {
  basePerSec: number;
  moveBonusPerSec: number;
}

/**
 * Research-aligned fuel drain rates per grade preset to protect children's flow state
 * while maintaining healthy micro-learning cadence alongside ammo refills:
 * - TK:    ~71s active (~83s cruising)
 * - SD 1–2: ~59s active (~69s cruising)
 * - SD 3–4: ~53s active (~61s cruising)
 * - SD 5–6: ~47s active (~54s cruising)
 */
export const FUEL_DRAIN_BY_GRADE: Record<GradePreset, FuelDrainProfile> = {
  tk: { basePerSec: 1.2, moveBonusPerSec: 0.2 },
  sd12: { basePerSec: 1.45, moveBonusPerSec: 0.25 },
  sd34: { basePerSec: 1.65, moveBonusPerSec: 0.25 },
  sd56: { basePerSec: 1.85, moveBonusPerSec: 0.3 },
};

export function getFuelDrainRate(gradePreset: GradePreset, isMoving: boolean): number {
  const profile = FUEL_DRAIN_BY_GRADE[gradePreset];
  return profile.basePerSec + (isMoving ? profile.moveBonusPerSec : 0);
}

export const FIRE_COOLDOWN_SEC = 0.26;
export const BULLET_SPEED = 620;
export const BULLET_RADIUS = 6;

export const TOUCH_FINGER_OFFSET_Y = 56;
export const INVULNERABLE_DURATION_SEC = 1.4;
