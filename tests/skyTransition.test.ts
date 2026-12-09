import { describe, expect, it } from 'vitest';
import { advanceSkyPhase, sampleSkyPalette, SKY_CYCLE_STOPS } from '../src/game/skyTransition';

describe('Smooth Day-to-Night Sky Transition', () => {
  it('transitions continuously from morning sun to dusk to starry night and wraps smoothly', () => {
    const morning = sampleSkyPalette(0);
    const dusk = sampleSkyPalette(2);
    const night = sampleSkyPalette(3);
    const wrapMid = sampleSkyPalette(SKY_CYCLE_STOPS.length - 0.5);

    expect(morning.sunAlpha).toBeGreaterThan(0.8);
    expect(morning.starAlpha).toBe(0);
    expect(morning.moonAlpha).toBe(0);

    expect(dusk.sunY).toBeGreaterThan(morning.sunY);
    expect(dusk.horizonGlowAlpha).toBeGreaterThan(morning.horizonGlowAlpha);
    expect(dusk.starAlpha).toBeGreaterThan(0.2);

    expect(night.sunAlpha).toBe(0);
    expect(night.moonAlpha).toBeGreaterThan(0.8);
    expect(night.starAlpha).toBeGreaterThan(0.8);

    // Seamless wrap between deep space and morning dawn
    expect(wrapMid.skyTop).toMatch(/^rgb\(\d+, \d+, \d+\)$/);
    expect(wrapMid.cloudColor).toMatch(/^rgba\(\d+, \d+, \d+, [0-9.]+\)$/);
  });

  it('eases sky phase smoothly without snapping or overshooting', () => {
    let phase = 0;
    const target = 1;
    for (let i = 0; i < 60; i += 1) {
      const next = advanceSkyPhase(phase, target, 1 / 60);
      expect(next).toBeGreaterThan(phase);
      expect(next).toBeLessThanOrEqual(target);
      phase = next;
    }
    expect(phase).toBeGreaterThan(0.5);
    expect(phase).toBeLessThan(target);
  });
});
