import { describe, expect, it } from 'vitest';
import {
  applyGradePresetBounds,
  createAdaptiveState,
  getAccuracyPercentage,
  nextAdaptiveQuestion,
  recordAnswer,
  setDifficultyBounds,
} from '../src/math/adaptiveEngine';
import { generateQuestion } from '../src/math/curriculum';
import { GRADE_PRESETS, type GradePreset } from '../src/math/types';

describe('Adaptive Math Engine', () => {
  it('increases skill level gradually on consecutive correct answers without jumping grades', () => {
    let state = createAdaptiveState('tk');
    const startLevel = state.skillLevel;

    for (let i = 0; i < 4; i += 1) {
      const q = nextAdaptiveQuestion(state, () => 0.2);
      state = recordAnswer(state, q, true, 4000);
    }

    expect(state.skillLevel).toBeGreaterThan(startLevel);
    expect(state.skillLevel).toBeLessThan(2.0); // gradual progression, no sudden jump
    expect(state.streak).toBe(4);
    expect(state.wrongStreak).toBe(0);
    expect(getAccuracyPercentage(state)).toBe(100);
  });

  it('strictly keeps each grade preset within its curriculum bounds even after 40 streaks', () => {
    const presets: GradePreset[] = ['tk', 'sd12', 'sd34', 'sd56'];

    for (const preset of presets) {
      const info = GRADE_PRESETS[preset];
      let state = createAdaptiveState(preset);
      expect(state.minLevel).toBe(info.recommendedMin);
      expect(state.maxLevel).toBe(info.recommendedMax);

      for (let i = 0; i < 40; i += 1) {
        const q = nextAdaptiveQuestion(state, () => (i * 0.17) % 1);
        expect(q.difficulty).toBeGreaterThanOrEqual(info.recommendedMin);
        expect(q.difficulty).toBeLessThanOrEqual(info.recommendedMax);
        state = recordAnswer(state, q, true, 2500);
      }

      expect(state.skillLevel).toBe(info.recommendedMax);
    }
  });

  it('lowers skill level gently and queues spaced review on mistakes', () => {
    let state = createAdaptiveState('sd34');
    // Move slightly above minLevel so decrease is observable
    const warmup = generateQuestion(6, 'multiplication', () => 0.3);
    state = recordAnswer(state, warmup, true, 3000);
    state = recordAnswer(state, warmup, true, 3000);
    const beforeWrong = state.skillLevel;

    state = recordAnswer(state, warmup, false, 9000);
    expect(state.skillLevel).toBeLessThan(beforeWrong);
    expect(state.wrongStreak).toBe(1);
    expect(state.reviewQueue).toContain('multiplication');

    const levelAfterOneWrong = state.skillLevel;
    state = recordAnswer(state, warmup, false, 9500);
    expect(state.skillLevel).toBeLessThan(levelAfterOneWrong);
    expect(state.wrongStreak).toBe(2);

    // Solving it later removes it from review queue
    state = recordAnswer(state, warmup, true, 5000);
    expect(state.reviewQueue).not.toContain('multiplication');
  });

  it('supports upgrading grade bounds and parent-configured custom clamps', () => {
    let state = createAdaptiveState('tk');
    state = applyGradePresetBounds(state, 'sd12');
    expect(state.minLevel).toBe(3);
    expect(state.maxLevel).toBe(5);
    expect(state.skillLevel).toBe(3);

    state = setDifficultyBounds(state, 1, 2);
    expect(state.skillLevel).toBe(2);
    const q = nextAdaptiveQuestion(state, () => 0.5);
    expect(q.difficulty).toBeGreaterThanOrEqual(1);
    expect(q.difficulty).toBeLessThanOrEqual(2);
  });

  it('schedules inter-session spaced repetition (24h -> 3d -> 7d -> graduated)', () => {
    const DAY_MS = 24 * 60 * 60 * 1000;
    const t0 = new Date(2026, 11, 9, 10, 0).getTime();
    let state = createAdaptiveState('sd34');
    const q = generateQuestion(6, 'fraction', () => 0.3);

    // 1. Miss -> stage 0 (due immediately intra-session)
    state = recordAnswer(state, q, false, 8000, t0);
    expect(state.spacedReviews).toHaveLength(1);
    expect(state.spacedReviews[0].topic).toBe('fraction');
    expect(state.spacedReviews[0].stage).toBe(0);

    // 2. Solve intra-session -> advances to stage 1 (+24h)
    state = recordAnswer(state, q, true, 5000, t0 + 60_000);
    expect(state.spacedReviews[0].stage).toBe(1);
    expect(state.spacedReviews[0].dueAt).toBe(t0 + 60_000 + DAY_MS);

    // 3. Next day (due!) -> nextAdaptiveQuestion prioritizes it and marks isSpacedReview
    const tDay1 = t0 + 60_000 + DAY_MS + 1000;
    const dueQ = nextAdaptiveQuestion(state, () => 0.1, tDay1);
    expect(dueQ.topic).toBe('fraction');
    expect(dueQ.isSpacedReview).toBe(true);

    // Solve on Day 1 -> stage 2 (+72h / 3 days)
    state = recordAnswer(state, dueQ, true, 4500, tDay1);
    expect(state.spacedReviews[0].stage).toBe(2);

    // Solve on Day 4 -> stage 3 (+168h / 7 days)
    const tDay4 = tDay1 + 3 * DAY_MS + 1000;
    state = recordAnswer(state, dueQ, true, 4000, tDay4);
    expect(state.spacedReviews[0].stage).toBe(3);

    // Solve on Day 11 -> graduated and removed from spacedReviews
    const tDay11 = tDay4 + 7 * DAY_MS + 1000;
    state = recordAnswer(state, dueQ, true, 3800, tDay11);
    expect(state.spacedReviews).toHaveLength(0);
  });

  it('avoids repeating the same topic consecutively and cycles across available topics', () => {
    let state = createAdaptiveState('sd56');
    const seenTopics: string[] = [];

    for (let i = 0; i < 12; i += 1) {
      const q = nextAdaptiveQuestion(state, () => 0.15);
      if (seenTopics.length > 0) {
        expect(q.topic).not.toBe(seenTopics[seenTopics.length - 1]);
      }
      seenTopics.push(q.topic);
      state = recordAnswer(state, q, true, 4000);
    }

    // Should have covered at least 4 distinct topics across 12 questions
    expect(new Set(seenTopics).size).toBeGreaterThanOrEqual(4);
  });

  it('never hammers the same topic back-to-back after a wrong answer in Grade 3, while still scheduling interleaved review', () => {
    const t0 = new Date(2026, 11, 11, 10, 0).getTime();
    let state = createAdaptiveState('sd34');
    const divQ = generateQuestion(6, 'division', () => 0.2);

    // Child misses a division question
    state = recordAnswer(state, divQ, false, 7000, t0);

    // Very next question (even with low rng that triggers review) must NOT be division again
    const qAfterMiss = nextAdaptiveQuestion(state, () => 0.05, t0 + 15_000);
    expect(qAfterMiss.topic).not.toBe('division');

    // After answering one different topic, interleaved spaced review brings division back
    state = recordAnswer(state, qAfterMiss, true, 4000, t0 + 30_000);
    const qReview = nextAdaptiveQuestion(state, () => 0.1, t0 + 45_000);
    expect(qReview.topic).toBe('division');
    expect(qReview.isSpacedReview).toBe(true);
  });
});
