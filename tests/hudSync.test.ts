import { describe, expect, it } from 'vitest';
import { MAX_AMMO, MAX_FUEL } from '../src/game/constants';
import type { HudSnapshot } from '../src/game/types';
import { buildHudViewModel, HudDomSync, type HudDomRefs } from '../src/ui/hudSync';

function createMockElement() {
  const classes = new Set<string>();
  const attrs = new Map<string, string>();
  return {
    textContent: '',
    title: '',
    hidden: false,
    style: { width: '' },
    classList: {
      toggle: (name: string, force?: boolean) => {
        const next = force ?? !classes.has(name);
        if (next) classes.add(name);
        else classes.delete(name);
        return next;
      },
      contains: (name: string) => classes.has(name),
    },
    setAttribute: (key: string, value: string) => {
      attrs.set(key, value);
    },
    getAttribute: (key: string) => attrs.get(key) ?? null,
  };
}

function createMockHudRefs() {
  const raw = {
    pilotEl: createMockElement(),
    scoreEl: createMockElement(),
    fuelTextEl: createMockElement(),
    fuelBarEl: createMockElement(),
    fuelBtnEl: createMockElement(),
    fuelTrackEl: createMockElement(),
    fuelWarnEl: createMockElement(),
    ammoTextEl: createMockElement(),
    ammoBarEl: createMockElement(),
    ammoBtnEl: createMockElement(),
    ammoTrackEl: createMockElement(),
    ammoWarnEl: createMockElement(),
    shieldEl: createMockElement(),
    sectorProgressEl: createMockElement(),
    starPowerEl: createMockElement(),
    starPowerIconEl: createMockElement(),
    starPowerBarEl: createMockElement(),
    starPowerValEl: createMockElement(),
    timeEl: createMockElement(),
  };
  return { raw, refs: raw as unknown as HudDomRefs };
}

function makeSnapshot(overrides: Partial<HudSnapshot> = {}): HudSnapshot {
  return {
    score: 250,
    sector: 2,
    sectorName: 'Langit Senja',
    sectorProgress: 3,
    sectorGoal: 10,
    fuel: MAX_FUEL,
    ammo: MAX_AMMO,
    shield: 3,
    maxShield: 3,
    combo: 1,
    isBossActive: false,
    doubleLaserSec: 0,
    starPowerPct: 40,
    ...overrides,
  };
}

describe('HUD ViewModel & Event-Driven Diff Sync', () => {
  it('builds accessible labels and non-color low-resource flags accurately', () => {
    const lowSnap = makeSnapshot({
      fuel: 18,
      ammo: 3,
      shield: 1,
      isBossActive: true,
      doubleLaserSec: 6,
    });
    const vm = buildHudViewModel(lowSnap, 'Bintang');

    expect(vm.pilotText).toBe('✈️ Bintang · S2');
    expect(vm.fuelLow).toBe(true);
    expect(vm.ammoLow).toBe(true);
    expect(vm.shieldText).toBe('🛡️🤍🤍');
    expect(vm.shieldAriaLabel).toBe('Perisai 1 dari 3');
    expect(vm.sectorText).toBe('👾 Mini-Boss!');
    expect(vm.starPowerActive).toBe(true);
    expect(vm.starPowerIcon).toBe('⚡2x');
    expect(vm.starPowerValText).toBe('6d');
  });

  it('skips redundant DOM writes when HUD snapshot and timer are unchanged', () => {
    const { raw, refs } = createMockHudRefs();
    const sync = new HudDomSync(refs);
    const snap = makeSnapshot();

    const firstPass = sync.syncHud(snap, 'Aisyah');
    expect(firstPass).toBeGreaterThan(0);
    expect(raw.fuelWarnEl.hidden).toBe(true);
    expect(raw.ammoWarnEl.hidden).toBe(true);

    // Identical snapshot should perform zero DOM mutations
    expect(sync.syncHud(snap, 'Aisyah')).toBe(0);

    // Changing only score should trigger only a single mutation
    expect(sync.syncHud(makeSnapshot({ score: 300 }), 'Aisyah')).toBe(1);
    expect(raw.scoreEl.textContent).toBe('⭐ 300');

    // Dropping fuel below threshold toggles both class and non-color warning badge
    sync.syncHud(makeSnapshot({ score: 300, fuel: 15 }), 'Aisyah');
    expect(raw.fuelBtnEl.classList.contains('low')).toBe(true);
    expect(raw.fuelWarnEl.hidden).toBe(false);
    expect(raw.fuelTrackEl.getAttribute('aria-valuenow')).toBe('15');

    // Timer diffing skips unchanged clock text
    expect(sync.syncTime('24:59', false)).toBe(2);
    expect(sync.syncTime('24:59', false)).toBe(0);
    expect(sync.syncTime('04:59', true)).toBe(2);
    expect(raw.timeEl.classList.contains('wind-down')).toBe(true);
  });
});
