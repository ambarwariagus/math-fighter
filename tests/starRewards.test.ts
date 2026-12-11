import { describe, expect, it } from 'vitest';
import {
  getPilotRankProgress,
  getStarPowerProgress,
  isShipUnlocked,
  STAR_POWER_STEP_SCORE,
} from '../src/game/starRewards';

describe('Star Rewards (Pilot Ranks, Unlockable Ships & Star Power)', () => {
  it('requires BOTH cumulative stars and highest sector to rank up', () => {
    const start = getPilotRankProgress(0, 1);
    expect(start.current.title).toBe('Kadet Langit');
    expect(start.next?.title).toBe('Pilot Awan');
    expect(start.starsToNext).toBe(3000);
    expect(start.sectorsToNext).toBe(2);

    // Enough stars (5000) but sector is still 2 (< 3) -> stays Kadet Langit
    const starsOnly = getPilotRankProgress(5000, 2);
    expect(starsOnly.current.title).toBe('Kadet Langit');
    expect(starsOnly.progressPct).toBeLessThan(100);

    // Both stars >= 3000 and sector >= 3 -> unlocks Pilot Awan
    const bothMet = getPilotRankProgress(3200, 3);
    expect(bothMet.current.title).toBe('Pilot Awan');
    expect(bothMet.next?.title).toBe('Penerbang Ulung');

    const top = getPilotRankProgress(70000, 22);
    expect(top.current.title).toBe('Legenda Angkasa');
    expect(top.next).toBeNull();
    expect(top.progressPct).toBe(100);
  });

  it('keeps only the starter plane unlocked initially and requires >= 5000 stars + sector for others', () => {
    expect(isShipUnlocked('sunny', 0, 1)).toBe(true);
    expect(isShipUnlocked('sky', 0, 1)).toBe(false);
    expect(isShipUnlocked('berry', 0, 1)).toBe(false);
    expect(isShipUnlocked('mint', 0, 1)).toBe(false);

    // Stars alone or sector alone is not enough for 'sky' (5000 stars + Sector 4)
    expect(isShipUnlocked('sky', 4999, 5)).toBe(false);
    expect(isShipUnlocked('sky', 6000, 3)).toBe(false);
    expect(isShipUnlocked('sky', 5000, 4)).toBe(true);

    // Special planes require higher combined stars + sectors
    expect(isShipUnlocked('galaxy', 18000, 9)).toBe(false);
    expect(isShipUnlocked('galaxy', 18000, 10)).toBe(true);

    expect(isShipUnlocked('rainbow', 26000, 12)).toBe(true);
    expect(isShipUnlocked('gold', 40000, 14)).toBe(false);
    expect(isShipUnlocked('gold', 40000, 15)).toBe(true);
  });

  it('tracks cyclic in-mission Star Power percentage accurately', () => {
    expect(getStarPowerProgress(0).progressPct).toBe(0);
    expect(getStarPowerProgress(STAR_POWER_STEP_SCORE / 2).progressPct).toBe(50);
    expect(getStarPowerProgress(STAR_POWER_STEP_SCORE).progressPct).toBe(0);
    expect(getStarPowerProgress(STAR_POWER_STEP_SCORE + STAR_POWER_STEP_SCORE / 2).progressPct).toBe(50);
  });
});
