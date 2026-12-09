import { describe, expect, it } from 'vitest';
import {
  generateAdultChallenge,
  hashPin,
  isValidPinFormat,
  verifyAdultChallenge,
  verifyPin,
} from '../src/wellbeing/parentalGate';

describe('Parental Gate', () => {
  it('generates and validates adult arithmetic challenges', () => {
    const challenge = generateAdultChallenge(() => 0.5);
    expect(challenge.prompt).toContain('×');
    expect(verifyAdultChallenge(challenge, String(challenge.answer))).toBe(true);
    expect(verifyAdultChallenge(challenge, String(challenge.answer + 1))).toBe(false);
    expect(verifyAdultChallenge(challenge, 'abc')).toBe(false);
  });

  it('validates 4-digit PIN format and deterministic hash verification', () => {
    expect(isValidPinFormat('1234')).toBe(true);
    expect(isValidPinFormat('123')).toBe(false);
    expect(isValidPinFormat('12ab')).toBe(false);

    const hash = hashPin('2580');
    expect(verifyPin('2580', hash)).toBe(true);
    expect(verifyPin('0000', hash)).toBe(false);
    expect(verifyPin('2580', null)).toBe(false);
  });
});
