import { describe, expect, it } from 'vitest';
import { generateQuestion, getTopicsForDifficulty } from '../src/math/curriculum';

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

describe('Kurikulum Merdeka Math Generator (Level 1–12)', () => {
  it('generates valid, unique-choice questions across all 12 levels and all topics', () => {
    const rng = createSeededRng(42);

    for (let level = 1; level <= 12; level += 1) {
      const topics = getTopicsForDifficulty(level);
      expect(topics.length).toBeGreaterThan(0);

      for (const topic of topics) {
        for (let iter = 0; iter < 25; iter += 1) {
          const q = generateQuestion(level, topic, rng);

          expect(q.difficulty).toBe(level);
          expect(q.topic).toBe(topic);
          expect(q.prompt.length).toBeGreaterThan(0);
          expect(q.hint.length).toBeGreaterThan(0);
          expect(q.speechText.length).toBeGreaterThan(0);
          expect(q.choices).toContain(q.correctAnswer);
          expect(new Set(q.choices).size).toBe(q.choices.length);
          expect(q.choices.length).toBeGreaterThanOrEqual(2);
          expect(q.choices.length).toBeLessThanOrEqual(4);
          expect(q.prompt).not.toContain('NaN');
          expect(q.correctAnswer).not.toContain('NaN');
          expect(q.correctAnswer).not.toContain('Infinity');
        }
      }
    }
  });

  it('always attaches visual aids for TK Level 1–2 counting, addition, and subtraction', () => {
    const rng = createSeededRng(101);

    for (let level = 1; level <= 2; level += 1) {
      const countQ = generateQuestion(level, 'counting', rng);
      expect(countQ.visualAid?.kind).toBe('count_items');

      const addQ = generateQuestion(level, 'addition', rng);
      expect(addQ.visualAid?.kind).toBe('combine_items');
    }

    const subQ = generateQuestion(2, 'subtraction', rng);
    expect(subQ.visualAid?.kind).toBe('combine_items');
  });

  it('never generates negative answers for Levels 1–8', () => {
    const rng = createSeededRng(777);
    for (let level = 1; level <= 8; level += 1) {
      for (let i = 0; i < 40; i += 1) {
        const q = generateQuestion(level, undefined, rng);
        expect(q.correctAnswer.startsWith('-')).toBe(false);
      }
    }
  });

  it('produces clean integer quotients for division questions', () => {
    const rng = createSeededRng(999);
    for (const level of [5, 6, 7, 9, 10]) {
      for (let i = 0; i < 20; i += 1) {
        const q = generateQuestion(level, 'division', rng);
        const ans = Number(q.correctAnswer);
        expect(Number.isInteger(ans)).toBe(true);
        expect(ans).toBeGreaterThan(0);
      }
    }
  });

  it('produces 4 unique proper-fraction choices at Level 6 and non-spoiler hints at Level 7–10', () => {
    const rng = createSeededRng(2026);
    for (let i = 0; i < 40; i += 1) {
      const f6 = generateQuestion(6, 'fraction', rng);
      expect(f6.choices).toHaveLength(4);
      expect(new Set(f6.choices).size).toBe(4);
      for (const ch of f6.choices) {
        const [num, den] = ch.split('/').map(Number);
        expect(num).toBeGreaterThan(0);
        expect(num).toBeLessThan(den);
      }

      const f7 = generateQuestion(7, 'fraction', rng);
      expect(f7.hint).not.toContain(`= ${f7.correctAnswer.split('/')[0]}`);

      const m10 = generateQuestion(10, 'mixed', rng);
      expect(m10.hint).not.toContain('Hasilnya ');
    }
  });
});
