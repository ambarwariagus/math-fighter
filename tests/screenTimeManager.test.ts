import { describe, expect, it } from 'vitest';
import { DEFAULT_SCREEN_TIME_BY_GRADE } from '../src/wellbeing/guidelines';
import {
  completeEyeBreak,
  createEmptyDailyUsage,
  ensureTodayUsage,
  evaluateScreenTime,
  grantBonusTime,
  isBedtimeNow,
  tickUsage,
} from '../src/wellbeing/screenTimeManager';

describe('Screen Time Manager (WHO / IDAI / 20-20-20)', () => {
  const daytime = new Date(2026, 11, 9, 14, 0, 0); // 14:00 local

  it('triggers EYE_BREAK_DUE after configured interval and clears after break', () => {
    const cfg = DEFAULT_SCREEN_TIME_BY_GRADE.tk; // 25 min daily, 15 min eye break
    let usage = createEmptyDailyUsage(daytime);

    // Simulate 15 minutes (900s) in 30s chunks
    for (let i = 0; i < 30; i += 1) {
      usage = tickUsage(usage, 30, daytime);
    }

    const evalDue = evaluateScreenTime(usage, cfg, daytime);
    expect(evalDue.status).toBe('EYE_BREAK_DUE');
    expect(evalDue.secondsUntilEyeBreak).toBe(0);

    usage = completeEyeBreak(usage);
    const evalAfter = evaluateScreenTime(usage, cfg, daytime);
    expect(evalAfter.status).toBe('OK');
    expect(evalAfter.secondsUntilEyeBreak).toBe(15 * 60);
  });

  it('triggers WIND_DOWN at 5 minutes left and DAILY_LIMIT_REACHED at 0', () => {
    const cfg = { ...DEFAULT_SCREEN_TIME_BY_GRADE.tk, eyeBreakIntervalMinutes: 30 };
    let usage = createEmptyDailyUsage(daytime);

    // 21 minutes used out of 25 -> 4 minutes remaining -> WIND_DOWN
    usage = { ...usage, usedSeconds: 21 * 60 };
    expect(evaluateScreenTime(usage, cfg, daytime).status).toBe('WIND_DOWN');

    // 25 minutes used -> DAILY_LIMIT_REACHED
    usage = { ...usage, usedSeconds: 25 * 60 };
    expect(evaluateScreenTime(usage, cfg, daytime).status).toBe('DAILY_LIMIT_REACHED');

    // Parent grants +15 minutes -> back to OK
    usage = grantBonusTime(usage, 15, daytime);
    const evalBonus = evaluateScreenTime(usage, cfg, daytime);
    expect(evalBonus.status).toBe('OK');
    expect(evalBonus.remainingSeconds).toBe(15 * 60);
  });

  it('detects bedtime across midnight accurately', () => {
    const cfg = DEFAULT_SCREEN_TIME_BY_GRADE.sd12; // 20:00 - 06:00
    expect(isBedtimeNow(cfg, new Date(2026, 11, 9, 19, 59))).toBe(false);
    expect(isBedtimeNow(cfg, new Date(2026, 11, 9, 20, 0))).toBe(true);
    expect(isBedtimeNow(cfg, new Date(2026, 11, 10, 2, 30))).toBe(true);
    expect(isBedtimeNow(cfg, new Date(2026, 11, 10, 5, 59))).toBe(true);
    expect(isBedtimeNow(cfg, new Date(2026, 11, 10, 6, 0))).toBe(false);
  });

  it('automatically resets daily usage when local date rolls over', () => {
    const yesterday = new Date(2026, 11, 8, 15, 0);
    const today = new Date(2026, 11, 9, 9, 0);
    const oldUsage = {
      ...createEmptyDailyUsage(yesterday),
      usedSeconds: 1800,
      solvedToday: 20,
    };

    const refreshed = ensureTodayUsage(oldUsage, today);
    expect(refreshed.dateKey).toBe('2026-12-09');
    expect(refreshed.usedSeconds).toBe(0);
    expect(refreshed.solvedToday).toBe(0);
  });
});
