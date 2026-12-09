import { describe, expect, it } from 'vitest';
import { getFuelDrainRate, MAX_FUEL } from '../src/game/constants';
import {
  getBossHpForSector,
  getSectorTheme,
  pickEnemyKindForSector,
} from '../src/game/missionDirector';

describe('Endless Mission Director', () => {
  it('generates endless sectors smoothly up to Sector 30+ with bounded speed', () => {
    let prevSpeed = 0;
    for (let s = 1; s <= 30; s += 1) {
      const theme = getSectorTheme(s, 'sd12');
      expect(theme.sector).toBe(s);
      expect(theme.name.length).toBeGreaterThan(0);
      expect(theme.enemiesToClear).toBeGreaterThanOrEqual(7);
      expect(theme.spawnIntervalSec).toBeGreaterThanOrEqual(0.72);
      expect(theme.speedMultiplier).toBeGreaterThanOrEqual(prevSpeed);
      prevSpeed = theme.speedMultiplier;
    }

    // Even sectors feature a mini-boss
    expect(getSectorTheme(1, 'tk').hasBoss).toBe(false);
    expect(getSectorTheme(2, 'tk').hasBoss).toBe(true);
    expect(getSectorTheme(4, 'sd56').hasBoss).toBe(true);
  });

  it('scales speed and boss HP gentler for TK than SD 5–6', () => {
    const tkTheme = getSectorTheme(4, 'tk');
    const sdTheme = getSectorTheme(4, 'sd56');
    expect(tkTheme.speedMultiplier).toBeLessThan(sdTheme.speedMultiplier);
    expect(getBossHpForSector(4, 'tk')).toBeLessThan(getBossHpForSector(4, 'sd56'));
  });

  it('picks valid enemy kinds across sectors', () => {
    const valid = new Set(['asteroid', 'drone', 'ufo']);
    for (let s = 1; s <= 6; s += 1) {
      expect(valid.has(pickEnemyKindForSector(s, () => 0.1))).toBe(true);
      expect(valid.has(pickEnemyKindForSector(s, () => 0.55))).toBe(true);
      expect(valid.has(pickEnemyKindForSector(s, () => 0.9))).toBe(true);
    }
  });

  it('scales full-tank fuel duration by grade preset above flow-breaking 40s threshold', () => {
    const tkDuration = MAX_FUEL / getFuelDrainRate('tk', true);
    const sd12Duration = MAX_FUEL / getFuelDrainRate('sd12', true);
    const sd34Duration = MAX_FUEL / getFuelDrainRate('sd34', true);
    const sd56Duration = MAX_FUEL / getFuelDrainRate('sd56', true);

    expect(tkDuration).toBeGreaterThan(68);
    expect(tkDuration).toBeGreaterThan(sd12Duration);
    expect(sd12Duration).toBeGreaterThan(sd34Duration);
    expect(sd34Duration).toBeGreaterThan(sd56Duration);
    expect(sd56Duration).toBeGreaterThanOrEqual(45);
  });
});
