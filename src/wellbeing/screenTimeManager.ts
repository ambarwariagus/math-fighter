import type { ScreenTimeConfig } from './guidelines';

export interface DailyUsageRecord {
  dateKey: string; // YYYY-MM-DD (local time)
  usedSeconds: number;
  bonusSeconds: number;
  sinceLastEyeBreakSeconds: number;
  sessionsToday: number;
  solvedToday: number;
  correctToday: number;
  bestSectorToday: number;
}

export type ScreenTimeStatus =
  | 'OK'
  | 'WIND_DOWN'
  | 'EYE_BREAK_DUE'
  | 'DAILY_LIMIT_REACHED'
  | 'BEDTIME_LOCKED';

export interface ScreenTimeEvaluation {
  status: ScreenTimeStatus;
  remainingSeconds: number;
  totalAllowedSeconds: number;
  secondsUntilEyeBreak: number;
  isBedtime: boolean;
}

const WIND_DOWN_THRESHOLD_SECONDS = 5 * 60;

export function getLocalDateKey(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createEmptyDailyUsage(now = new Date()): DailyUsageRecord {
  return {
    dateKey: getLocalDateKey(now),
    usedSeconds: 0,
    bonusSeconds: 0,
    sinceLastEyeBreakSeconds: 0,
    sessionsToday: 0,
    solvedToday: 0,
    correctToday: 0,
    bestSectorToday: 1,
  };
}

export function ensureTodayUsage(
  usage: DailyUsageRecord | undefined,
  now = new Date()
): DailyUsageRecord {
  const today = getLocalDateKey(now);
  if (!usage || usage.dateKey !== today) {
    return createEmptyDailyUsage(now);
  }
  return usage;
}

export function isBedtimeNow(config: ScreenTimeConfig, now = new Date()): boolean {
  if (!config.bedtimeEnabled) return false;

  const currentMins = now.getHours() * 60 + now.getMinutes();
  const startMins = config.bedtimeStartHour * 60 + config.bedtimeStartMinute;
  const endMins = config.bedtimeEndHour * 60 + config.bedtimeEndMinute;

  if (startMins === endMins) return false;
  if (startMins > endMins) {
    // Spans midnight (e.g., 20:00 to 06:00)
    return currentMins >= startMins || currentMins < endMins;
  }
  return currentMins >= startMins && currentMins < endMins;
}

export function tickUsage(
  usage: DailyUsageRecord,
  deltaSeconds: number,
  now = new Date()
): DailyUsageRecord {
  const current = ensureTodayUsage(usage, now);
  const safeDelta = Math.max(0, Math.min(60, deltaSeconds));
  return {
    ...current,
    usedSeconds: current.usedSeconds + safeDelta,
    sinceLastEyeBreakSeconds: current.sinceLastEyeBreakSeconds + safeDelta,
  };
}

export function completeEyeBreak(usage: DailyUsageRecord): DailyUsageRecord {
  return {
    ...usage,
    sinceLastEyeBreakSeconds: 0,
  };
}

export function grantBonusTime(
  usage: DailyUsageRecord,
  extraMinutes: number,
  now = new Date()
): DailyUsageRecord {
  const current = ensureTodayUsage(usage, now);
  const extraSeconds = Math.max(1, Math.round(extraMinutes)) * 60;
  return {
    ...current,
    bonusSeconds: current.bonusSeconds + extraSeconds,
  };
}

export function evaluateScreenTime(
  usage: DailyUsageRecord,
  config: ScreenTimeConfig,
  now = new Date()
): ScreenTimeEvaluation {
  const current = ensureTodayUsage(usage, now);
  const totalAllowedSeconds = Math.max(60, config.dailyLimitMinutes * 60) + current.bonusSeconds;
  const remainingSeconds = Math.max(0, Math.round(totalAllowedSeconds - current.usedSeconds));
  const eyeBreakIntervalSec = Math.max(60, config.eyeBreakIntervalMinutes * 60);
  const secondsUntilEyeBreak = Math.max(
    0,
    Math.round(eyeBreakIntervalSec - current.sinceLastEyeBreakSeconds)
  );
  const bedtime = isBedtimeNow(config, now);

  let status: ScreenTimeStatus = 'OK';
  if (bedtime) {
    status = 'BEDTIME_LOCKED';
  } else if (remainingSeconds <= 0) {
    status = 'DAILY_LIMIT_REACHED';
  } else if (secondsUntilEyeBreak <= 0) {
    status = 'EYE_BREAK_DUE';
  } else if (remainingSeconds <= WIND_DOWN_THRESHOLD_SECONDS) {
    status = 'WIND_DOWN';
  }

  return {
    status,
    remainingSeconds,
    totalAllowedSeconds,
    secondsUntilEyeBreak,
    isBedtime: bedtime,
  };
}

export function formatTimeClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatHourMinute(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}
