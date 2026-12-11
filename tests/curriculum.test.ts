import { describe, expect, it } from 'vitest';
import {
  buildBasicMultiplicationHint,
  buildCompensationAddHint,
  buildCompensationSubHint,
  buildDivisionHint,
  buildSubtractionWithin20Hint,
  buildThreeDigitAddHint,
  buildThreeDigitSubHint,
  generateQuestion,
  getTopicsForDifficulty,
} from '../src/math/curriculum';

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    [x, y] = [y, x % y];
  }
  return x;
}

describe('International-Aligned Math Generator (Level 1–12)', () => {
  it('generates valid, unique-choice questions across all 12 levels and all topics', () => {
    const rng = createSeededRng(42);

    for (let level = 1; level <= 12; level += 1) {
      const topics = getTopicsForDifficulty(level);
      expect(topics.length).toBeGreaterThan(0);

      for (const topic of topics) {
        for (let iter = 0; iter < 50; iter += 1) {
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
          expect(q.hint).not.toContain(`= ${q.correctAnswer}.`);
          if (level <= 10) {
            expect(q.hint).not.toContain('(-');
          }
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

  it('never generates negative answers for Levels 1–10 (negatives start at Grade 6 Lv 11)', () => {
    const rng = createSeededRng(777);
    for (let level = 1; level <= 10; level += 1) {
      for (let i = 0; i < 60; i += 1) {
        const q = generateQuestion(level, undefined, rng);
        expect(q.correctAnswer.startsWith('-')).toBe(false);
      }
    }
  });

  it('aligns SD 1–2 starter multiplication (x2, x3, x4, x5, x10), gentle Lv 4 subtraction, and 1-step word problems', () => {
    const rng = createSeededRng(314);
    expect(getTopicsForDifficulty(3)).toContain('word_problem');
    expect(getTopicsForDifficulty(4)).toContain('word_problem');
    expect(getTopicsForDifficulty(5)).toContain('word_problem');

    // Lv 4 multiplication uses visual array with starter columns [2, 5, 10]
    for (let i = 0; i < 30; i += 1) {
      const m4 = generateQuestion(4, 'multiplication', rng);
      expect(m4.visualAid?.kind).toBe('groups_grid');
      if (m4.visualAid?.kind === 'groups_grid') {
        expect([2, 5, 10]).toContain(m4.visualAid.cols);
        expect(m4.visualAid.rows).toBeLessThanOrEqual(4);
      }
    }

    // Lv 4 subtraction has no borrowing (ones digit of minuend >= ones digit of subtrahend)
    for (let i = 0; i < 30; i += 1) {
      const s4 = generateQuestion(4, 'subtraction', rng);
      const [a, b] = s4.prompt.replace(' = ?', '').split(' − ').map(Number);
      expect(a % 10).toBeGreaterThanOrEqual(b % 10);
    }

    // Lv 6 includes 3-digit subtraction
    expect(getTopicsForDifficulty(6)).toContain('subtraction');
    const s6 = generateQuestion(6, 'subtraction', rng);
    const [a6] = s6.prompt.replace(' = ?', '').split(' − ').map(Number);
    expect(a6).toBeGreaterThanOrEqual(200);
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

  it('produces 4 unique proper-fraction choices at Lv 6, mathematically exact unlike fractions at Lv 9–12, and non-spoiler hints', () => {
    const rng = createSeededRng(2026);

    // Non-spoiler hints on Lv 3 compare
    for (let i = 0; i < 30; i += 1) {
      const c3 = generateQuestion(3, 'compare', rng);
      expect(c3.hint).not.toContain(' > ');
      expect(c3.hint).not.toContain(' < ');
      expect(c3.hint).not.toContain('(=)');
    }

    // Lv 6 visual proper fractions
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

    // Verify mathematical exactness & irreducible simplest form of Lv 9-12 unlike-denominator fractions
    for (const lvl of [9, 10, 11, 12]) {
      expect(getTopicsForDifficulty(lvl)).toContain('fraction');
      for (let i = 0; i < 40; i += 1) {
        const q = generateQuestion(lvl, 'fraction', rng);
        if (q.prompt.includes('×')) {
          const match = q.prompt.match(/^(\d+)\/(\d+) × (\d+) = \?$/);
          expect(match).not.toBeNull();
          if (match) {
            const expected = (Number(match[1]) * Number(match[3])) / Number(match[2]);
            expect(Number(q.correctAnswer)).toBe(expected);
          }
        } else {
          const match = q.prompt.match(/^(\d+)\/(\d+) ([+−]) (\d+)\/(\d+) = \?$/);
          expect(match).not.toBeNull();
          if (match) {
            const [, n1, d1, op, n2, d2] = match;
            const [ansN, ansD] = q.correctAnswer.split('/').map(Number);
            const lhs =
              op === '+'
                ? Number(n1) * Number(d2) + Number(n2) * Number(d1)
                : Number(n1) * Number(d2) - Number(n2) * Number(d1);
            const rhs = Number(d1) * Number(d2);
            expect(lhs * ansD).toBe(ansN * rhs);
            expect(gcd(ansN, ansD)).toBe(1);
            expect(ansN).toBeGreaterThan(0);
            expect(ansN).toBeLessThan(ansD);
          }
        }
      }
    }
    // Verify olympiad-grade mental math hints (never counting back >4 steps, compensation, smart multiplication)
    expect(buildSubtractionWithin20Hint(17, 11)).toContain('7 − 1');
    expect(buildSubtractionWithin20Hint(15, 3)).toContain('5 − 3');
    expect(buildSubtractionWithin20Hint(14, 6)).toContain('Turunkan ke 10');
    expect(buildSubtractionWithin20Hint(14, 9)).toContain('dekat dengan 10');
    expect(buildSubtractionWithin20Hint(12, 3)).toContain('Hitung mundur 3');
    expect(buildSubtractionWithin20Hint(18, 5)).toContain('8 − 5');
    for (let a = 8; a <= 20; a += 1) {
      for (let b = 2; b < a; b += 1) {
        const hint = buildSubtractionWithin20Hint(a, b);
        expect(hint).not.toContain('(-');
        if (b >= 5) {
          expect(hint).not.toContain('Hitung mundur');
        }
      }
    }
    expect(buildSubtractionWithin20Hint(20, 8)).toContain('10 − 8');

    expect(buildCompensationAddHint(46, 29)).toContain('dekat dengan 30');
    expect(buildCompensationSubHint(73, 19)).toContain('dekat dengan 20');
    expect(buildCompensationSubHint(23, 14)).toContain('lewat 20');
    expect(buildCompensationSubHint(23, 14)).toContain('6 + 3');
    expect(buildCompensationSubHint(73, 26)).toContain('73 − 20 = 53');
    expect(buildThreeDigitSubHint(529, 296)).toContain('529 − 300 = 229');
    expect(buildThreeDigitSubHint(529, 296)).toContain('+ 4');
    expect(buildThreeDigitSubHint(529, 296)).not.toContain('233');
    expect(buildThreeDigitAddHint(345, 196)).toContain('345 + 200 = 545');
    expect(buildBasicMultiplicationHint(9, 7)).toContain('70');
    expect(buildBasicMultiplicationHint(5, 8)).toContain('bagi 2');
    expect(buildBasicMultiplicationHint(4, 7)).toContain('gandakan 7 dua kali');

    // Olympiad mental division decomposition hints (forward, backward, and ÷4 / ÷5 shortcuts)
    expect(buildDivisionHint(108, 6)).toContain('120 − 12');
    expect(buildDivisionHint(108, 6)).toContain('120 ÷ 6 = 20');
    expect(buildDivisionHint(108, 6)).not.toContain('18');
    expect(buildDivisionHint(96, 6)).toContain('60 + 36');
    expect(buildDivisionHint(96, 6)).toContain('60 ÷ 6 = 10');
    expect(buildDivisionHint(96, 6)).not.toContain('16');
    expect(buildDivisionHint(168, 12)).toContain('120 + 48');
    expect(buildDivisionHint(45, 5)).toContain('90');
    expect(buildDivisionHint(36, 4)).toContain('18');
    // Ensure Level 8 round subtraction hints never spoil the final answer
    for (let i = 0; i < 60; i += 1) {
      const s8 = generateQuestion(8, 'subtraction', rng);
      expect(s8.hint).not.toContain(`= ${s8.correctAnswer}.`);
    }

    // Ensure Level 9-12 unlike-denominator fraction hints show concrete equivalent numerator conversion
    const f9 = generateQuestion(9, 'fraction', rng);
    expect(f9.hint).toContain('Samakan penyebut ke');
  });
});
