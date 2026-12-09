import { isShipUnlocked } from '../game/starRewards';
import {
  applyGradePresetBounds,
  clampSkillLevel,
  createAdaptiveState,
  createEmptyTopicStats,
} from '../math/adaptiveEngine';
import { GRADE_PRESETS, type AdaptiveState, type GradePreset } from '../math/types';
import { DEFAULT_SCREEN_TIME_BY_GRADE, type ScreenTimeConfig } from '../wellbeing/guidelines';
import {
  createEmptyDailyUsage,
  ensureTodayUsage,
  type DailyUsageRecord,
} from '../wellbeing/screenTimeManager';

export const STORAGE_KEY = 'math_fighter_state_v1';
export const SCHEMA_VERSION = 2;

export type ShipColorKey = 'sunny' | 'sky' | 'berry' | 'mint' | 'galaxy' | 'rainbow' | 'gold';

export const SHIP_COLORS: Record<
  ShipColorKey,
  {
    label: string;
    primary: string;
    secondary: string;
    wing: string;
    special?: 'galaxy' | 'rainbow' | 'gold';
  }
> = {
  sunny: {
    label: 'Matahari',
    primary: '#facc15',
    secondary: '#f97316',
    wing: '#fb923c',
  },
  sky: {
    label: 'Langit Biru',
    primary: '#38bdf8',
    secondary: '#2563eb',
    wing: '#60a5fa',
  },
  berry: {
    label: 'Stroberi',
    primary: '#f472b6',
    secondary: '#db2777',
    wing: '#fb7185',
  },
  mint: {
    label: 'Zamrud',
    primary: '#34d399',
    secondary: '#059669',
    wing: '#4ade80',
  },
  galaxy: {
    label: 'Galaksi',
    primary: '#818cf8',
    secondary: '#4c1d95',
    wing: '#a855f7',
    special: 'galaxy',
  },
  rainbow: {
    label: 'Pelangi',
    primary: '#f472b6',
    secondary: '#38bdf8',
    wing: '#facc15',
    special: 'rainbow',
  },
  gold: {
    label: 'Emas',
    primary: '#fef08a',
    secondary: '#ca8a04',
    wing: '#facc15',
    special: 'gold',
  },
};

export interface PlayerProfile {
  id: string;
  name: string;
  avatarColor: ShipColorKey;
  gradePreset: GradePreset;
  soundEnabled: boolean;
  voiceReadEnabled: boolean;
  adaptiveState: AdaptiveState;
  highScore: number;
  totalStars: number;
  highestSector: number;
  totalSolved: number;
  totalCorrect: number;
  screenTimeConfig: ScreenTimeConfig;
  dailyUsage: DailyUsageRecord;
  createdAt: number;
  lastPlayedAt: number;
}

export interface AppStorageData {
  schemaVersion: number;
  parentPinHash: string | null;
  activeProfileId: string | null;
  profiles: PlayerProfile[];
}

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function getDefaultStorage(): StorageAdapter | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function createEmptyStore(): AppStorageData {
  return {
    schemaVersion: SCHEMA_VERSION,
    parentPinHash: null,
    activeProfileId: null,
    profiles: [],
  };
}

function sanitizeProfile(
  raw: Partial<PlayerProfile>,
  now: Date,
  sourceSchemaVersion: number
): PlayerProfile | null {
  if (!raw || typeof raw.id !== 'string' || typeof raw.name !== 'string') {
    return null;
  }
  const trimmedName = raw.name.trim().slice(0, 24);
  if (!trimmedName) return null;

  const gradePreset: GradePreset =
    raw.gradePreset && raw.gradePreset in GRADE_PRESETS ? raw.gradePreset : 'tk';
  const avatarColor: ShipColorKey =
    raw.avatarColor && raw.avatarColor in SHIP_COLORS ? raw.avatarColor : 'sunny';
  const baseAdaptive = createAdaptiveState(gradePreset);
  const rawAdaptive = raw.adaptiveState;

  let adaptiveState: AdaptiveState = rawAdaptive
    ? {
        skillLevel:
          typeof rawAdaptive.skillLevel === 'number' && Number.isFinite(rawAdaptive.skillLevel)
            ? Math.max(1, Math.min(12, rawAdaptive.skillLevel))
            : baseAdaptive.skillLevel,
        minLevel:
          typeof rawAdaptive.minLevel === 'number'
            ? Math.max(1, Math.min(12, Math.round(rawAdaptive.minLevel)))
            : baseAdaptive.minLevel,
        maxLevel:
          typeof rawAdaptive.maxLevel === 'number'
            ? Math.max(1, Math.min(12, Math.round(rawAdaptive.maxLevel)))
            : baseAdaptive.maxLevel,
        streak: typeof rawAdaptive.streak === 'number' ? Math.max(0, rawAdaptive.streak) : 0,
        wrongStreak:
          typeof rawAdaptive.wrongStreak === 'number' ? Math.max(0, rawAdaptive.wrongStreak) : 0,
        recentAnswers: Array.isArray(rawAdaptive.recentAnswers)
          ? rawAdaptive.recentAnswers.slice(-12)
          : [],
        reviewQueue: Array.isArray(rawAdaptive.reviewQueue)
          ? rawAdaptive.reviewQueue.slice(-6)
          : [],
        spacedReviews: Array.isArray(rawAdaptive.spacedReviews)
          ? rawAdaptive.spacedReviews
              .filter(
                (item) =>
                  item &&
                  typeof item.topic === 'string' &&
                  typeof item.dueAt === 'number' &&
                  typeof item.stage === 'number'
              )
              .slice(-6)
          : [],
        topicStats: {
          ...createEmptyTopicStats(),
          ...(rawAdaptive.topicStats ?? {}),
        },
      }
    : baseAdaptive;

  // Migrate v1 profiles from unbounded 1..12 & auto-fire ON to grade-bounded progression & manual fire
  const needsV2Migration = sourceSchemaVersion < 2;
  if (needsV2Migration) {
    adaptiveState = applyGradePresetBounds(adaptiveState, gradePreset);
  } else {
    const safeMin = Math.min(adaptiveState.minLevel, adaptiveState.maxLevel);
    const safeMax = Math.max(adaptiveState.minLevel, adaptiveState.maxLevel);
    adaptiveState = {
      ...adaptiveState,
      minLevel: safeMin,
      maxLevel: safeMax,
      skillLevel: clampSkillLevel(adaptiveState.skillLevel, safeMin, safeMax),
    };
  }

  const defaultConfig = DEFAULT_SCREEN_TIME_BY_GRADE[gradePreset];
  const screenTimeConfig: ScreenTimeConfig = {
    ...defaultConfig,
    ...(raw.screenTimeConfig ?? {}),
  };

  const totalStars =
    typeof raw.totalStars === 'number'
      ? Math.max(0, Math.floor(raw.totalStars))
      : typeof raw.highScore === 'number'
        ? Math.max(0, Math.floor(raw.highScore))
        : 0;
  const highestSector = typeof raw.highestSector === 'number' ? Math.max(1, raw.highestSector) : 1;
  const equippedColor: ShipColorKey = isShipUnlocked(avatarColor, totalStars, highestSector)
    ? avatarColor
    : 'sunny';

  return {
    id: raw.id,
    name: trimmedName,
    avatarColor: equippedColor,
    gradePreset,
    soundEnabled: typeof raw.soundEnabled === 'boolean' ? raw.soundEnabled : true,
    voiceReadEnabled:
      typeof raw.voiceReadEnabled === 'boolean' ? raw.voiceReadEnabled : gradePreset === 'tk',
    adaptiveState,
    highScore: typeof raw.highScore === 'number' ? Math.max(0, raw.highScore) : 0,
    totalStars,
    highestSector,
    totalSolved: typeof raw.totalSolved === 'number' ? Math.max(0, raw.totalSolved) : 0,
    totalCorrect: typeof raw.totalCorrect === 'number' ? Math.max(0, raw.totalCorrect) : 0,
    screenTimeConfig,
    dailyUsage: ensureTodayUsage(raw.dailyUsage, now),
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : now.getTime(),
    lastPlayedAt: typeof raw.lastPlayedAt === 'number' ? raw.lastPlayedAt : now.getTime(),
  };
}

export function loadStore(
  adapter: StorageAdapter | null = getDefaultStorage(),
  now = new Date()
): AppStorageData {
  if (!adapter) return createEmptyStore();
  try {
    const rawText = adapter.getItem(STORAGE_KEY);
    if (!rawText) return createEmptyStore();
    const parsed = JSON.parse(rawText) as Partial<AppStorageData>;
    const sourceSchemaVersion =
      typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : 1;
    const profiles = Array.isArray(parsed.profiles)
      ? parsed.profiles
          .map((p) => sanitizeProfile(p, now, sourceSchemaVersion))
          .filter((p): p is PlayerProfile => p !== null)
      : [];

    const activeProfileId =
      parsed.activeProfileId && profiles.some((p) => p.id === parsed.activeProfileId)
        ? parsed.activeProfileId
        : (profiles[0]?.id ?? null);

    return {
      schemaVersion: SCHEMA_VERSION,
      parentPinHash: typeof parsed.parentPinHash === 'string' ? parsed.parentPinHash : null,
      activeProfileId,
      profiles,
    };
  } catch {
    return createEmptyStore();
  }
}

export function saveStore(
  data: AppStorageData,
  adapter: StorageAdapter | null = getDefaultStorage()
): boolean {
  if (!adapter) return false;
  try {
    adapter.setItem(STORAGE_KEY, JSON.stringify({ ...data, schemaVersion: SCHEMA_VERSION }));
    return true;
  } catch {
    return false;
  }
}

export function createPlayerProfile(
  name: string,
  gradePreset: GradePreset,
  avatarColor: ShipColorKey = 'sunny',
  now = new Date()
): PlayerProfile {
  const trimmed = name.trim().slice(0, 24) || 'Pilot Cilik';
  return {
    id: `pilot-${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name: trimmed,
    avatarColor,
    gradePreset,
    soundEnabled: true,
    voiceReadEnabled: gradePreset === 'tk',
    adaptiveState: createAdaptiveState(gradePreset),
    highScore: 0,
    totalStars: 0,
    highestSector: 1,
    totalSolved: 0,
    totalCorrect: 0,
    screenTimeConfig: { ...DEFAULT_SCREEN_TIME_BY_GRADE[gradePreset] },
    dailyUsage: createEmptyDailyUsage(now),
    createdAt: now.getTime(),
    lastPlayedAt: now.getTime(),
  };
}

export function upsertProfile(store: AppStorageData, profile: PlayerProfile): AppStorageData {
  const exists = store.profiles.some((p) => p.id === profile.id);
  const profiles = exists
    ? store.profiles.map((p) => (p.id === profile.id ? profile : p))
    : [profile, ...store.profiles];
  return {
    ...store,
    activeProfileId: profile.id,
    profiles,
  };
}

export function removeProfile(store: AppStorageData, profileId: string): AppStorageData {
  const profiles = store.profiles.filter((p) => p.id !== profileId);
  const activeProfileId =
    store.activeProfileId === profileId ? (profiles[0]?.id ?? null) : store.activeProfileId;
  return {
    ...store,
    activeProfileId,
    profiles,
  };
}

export function getActiveProfile(store: AppStorageData): PlayerProfile | null {
  if (!store.activeProfileId) return store.profiles[0] ?? null;
  return store.profiles.find((p) => p.id === store.activeProfileId) ?? store.profiles[0] ?? null;
}
