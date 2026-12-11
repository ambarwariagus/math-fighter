import { describe, expect, it } from 'vitest';
import { getFuelDrainRate, MAX_FUEL, PLAYER_SPEED } from '../src/game/constants';
import {
  getBossHpForSector,
  getEnemyCombatProfile,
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

  it('paces enemy resistance smoothly across Sectors 1–15+ with grade-safe bullet caps', () => {
    // Sector 1-3 warmup: no UFO shots, no seekers, no splitters, Boss S2 shoots 1 orb
    const s2Tk = getEnemyCombatProfile(2, 'tk');
    const s3Sd = getEnemyCombatProfile(3, 'sd56');
    expect(s2Tk.maxActiveEnemyBullets).toBe(2);
    expect(s2Tk.bossShotCountPhase1).toBe(1);
    expect(s2Tk.bossShotCountPhase2).toBe(1);
    expect(s3Sd.ufoCanShoot).toBe(false);
    expect(s3Sd.seekerChance).toBe(0);
    expect(s3Sd.splitterChance).toBe(0);

    // Sector 4-5: UFOs start shooting & pair formations unlock; seekers, armored drones, & splitters still locked
    const s4Sd = getEnemyCombatProfile(4, 'sd34');
    expect(s4Sd.ufoCanShoot).toBe(true);
    expect(s4Sd.pairSpawnChance).toBeGreaterThan(0);
    expect(s4Sd.bossShotCountPhase2).toBe(2);
    expect(s4Sd.seekerChance).toBe(0);
    expect(s4Sd.armoredDroneChance).toBe(0);
    expect(s4Sd.splitterChance).toBe(0);

    // Sector 6-9: Seeker drones unlock at S6, armored drones at S7; splitters still locked
    const s6Sd = getEnemyCombatProfile(6, 'sd34');
    const s7Sd = getEnemyCombatProfile(7, 'sd34');
    expect(s6Sd.seekerChance).toBeGreaterThan(0);
    expect(s6Sd.armoredDroneChance).toBe(0);
    expect(s7Sd.armoredDroneChance).toBeGreaterThan(0);
    expect(s6Sd.splitterChance).toBe(0);

    // Sector 10+: Splitter asteroids unlock & SD 3-6 Boss Phase 2 reaches 3-orb wide spread (TK stays 1)
    const s10Tk = getEnemyCombatProfile(10, 'tk');
    const s10Sd = getEnemyCombatProfile(10, 'sd56');
    expect(s10Tk.bossShotCountPhase2).toBe(1);
    expect(s10Tk.maxActiveEnemyBullets).toBe(2);
    expect(s10Tk.maxEnemiesOnScreen).toBe(5);
    expect(s10Sd.splitterChance).toBeGreaterThan(0);
    expect(s10Sd.bossShotCountPhase2).toBe(3);
    expect(s10Sd.maxActiveEnemyBullets).toBe(4);
    expect(s10Sd.maxEnemiesOnScreen).toBe(7);

    // Sector 15+ asymptotic cap: Sector 25 does not ramp past Sector 15 and stays slower than player ship
    const s15 = getEnemyCombatProfile(15, 'sd56');
    const s25 = getEnemyCombatProfile(25, 'sd56');
    expect(s25.enemyBulletSpeed).toBe(s15.enemyBulletSpeed);
    expect(s25.bossFireIntervalSec).toBe(s15.bossFireIntervalSec);
    expect(s25.enemyBulletSpeed).toBeLessThan(PLAYER_SPEED * 0.8);
  });

  it('paces sector quotas and Boss HP for lasting, exciting sessions without instant melts', () => {
    // Sector quota starts brisk at 13 and scales smoothly to 45 cap by Sector 12+
    expect(getSectorTheme(1, 'tk').enemiesToClear).toBe(13);
    expect(getSectorTheme(4, 'tk').enemiesToClear).toBe(22);
    expect(getSectorTheme(12, 'tk').enemiesToClear).toBe(45);
    expect(getSectorTheme(20, 'tk').enemiesToClear).toBe(45);

    // Boss HP stays substantial enough for Phase 2 and telegraphed shots across all grades, capped at S14+
    expect(getBossHpForSector(2, 'tk')).toBe(18);
    expect(getBossHpForSector(14, 'tk')).toBe(42);
    expect(getBossHpForSector(24, 'tk')).toBe(42);
    expect(getBossHpForSector(2, 'sd12')).toBe(23);
    expect(getBossHpForSector(2, 'sd34')).toBe(28);
    expect(getBossHpForSector(2, 'sd56')).toBe(32);
    expect(getBossHpForSector(14, 'sd56')).toBe(68);
  });
});
