import { describe, expect, it } from 'vitest';
import {
  createPlayerProfile,
  getActiveProfile,
  loadStore,
  removeProfile,
  saveStore,
  upsertProfile,
  type StorageAdapter,
} from '../src/storage/profileStore';

function createMemoryStorage(): StorageAdapter {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, val) => {
      map.set(key, val);
    },
  };
}

describe('Profile Store (Multi-profile localStorage)', () => {
  it('persists and restores multiple child profiles cleanly', () => {
    const storage = createMemoryStorage();
    const now = new Date(2026, 11, 9, 10, 0);

    let store = loadStore(storage, now);
    expect(store.profiles).toHaveLength(0);

    const p1 = createPlayerProfile('Aisyah', 'tk', 'berry', now);
    const p2 = createPlayerProfile('Raka', 'sd34', 'sky', now);
    store = upsertProfile(store, p1);
    store = upsertProfile(store, p2);
    expect(saveStore(store, storage)).toBe(true);

    const reloaded = loadStore(storage, now);
    expect(reloaded.profiles).toHaveLength(2);
    expect(getActiveProfile(reloaded)?.name).toBe('Raka');
    // Locked ship colors on fresh 0-star profiles safely fall back to starter 'sunny'
    expect(getActiveProfile(reloaded)?.avatarColor).toBe('sunny');

    const afterDelete = removeProfile(reloaded, p2.id);
    expect(afterDelete.profiles).toHaveLength(1);
    expect(getActiveProfile(afterDelete)?.name).toBe('Aisyah');
  });

  it('creates new profiles locked to their grade preset bounds', () => {
    const tkProfile = createPlayerProfile('Bintang', 'tk', 'sunny');
    const sdProfile = createPlayerProfile('Nadia', 'sd12', 'sky');
    expect(tkProfile.adaptiveState.minLevel).toBe(1);
    expect(tkProfile.adaptiveState.maxLevel).toBe(2);
    expect(sdProfile.adaptiveState.minLevel).toBe(3);
    expect(sdProfile.adaptiveState.maxLevel).toBe(5);
  });

  it('migrates v1 TK profiles back into TK level bounds', () => {
    const v1Payload = JSON.stringify({
      schemaVersion: 1,
      parentPinHash: null,
      activeProfileId: 'p-old',
      profiles: [
        {
          id: 'p-old',
          name: 'Caca',
          avatarColor: 'berry',
          gradePreset: 'tk',
          adaptiveState: {
            skillLevel: 7.4,
            minLevel: 1,
            maxLevel: 12,
            streak: 5,
            wrongStreak: 0,
            recentAnswers: [],
            reviewQueue: [],
            topicStats: {},
          },
        },
      ],
    });

    const adapter: StorageAdapter = {
      getItem: () => v1Payload,
      setItem: () => undefined,
    };
    const migrated = loadStore(adapter, new Date(2026, 11, 9, 10, 0));
    const profile = getActiveProfile(migrated)!;
    expect(profile.adaptiveState.minLevel).toBe(1);
    expect(profile.adaptiveState.maxLevel).toBe(2);
    expect(profile.adaptiveState.skillLevel).toBe(2);
  });

  it('recovers gracefully from corrupted JSON in storage', () => {
    const brokenStorage: StorageAdapter = {
      getItem: () => '{not-valid-json',
      setItem: () => undefined,
    };
    const store = loadStore(brokenStorage);
    expect(store.profiles).toEqual([]);
    expect(store.parentPinHash).toBeNull();
  });
});
