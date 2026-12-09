export interface ParentChallenge {
  prompt: string;
  answer: number;
}

export function generateAdultChallenge(rng: () => number = Math.random): ParentChallenge {
  const a = Math.floor(rng() * 11) + 12; // 12..22
  const b = Math.floor(rng() * 6) + 4; // 4..9
  const c = Math.floor(rng() * 15) + 5; // 5..19
  return {
    prompt: `${a} × ${b} + ${c} = ?`,
    answer: a * b + c,
  };
}

export function verifyAdultChallenge(challenge: ParentChallenge, input: string): boolean {
  const parsed = Number.parseInt(input.trim(), 10);
  return Number.isFinite(parsed) && parsed === challenge.answer;
}

export function isValidPinFormat(pin: string): boolean {
  return /^\d{4}$/.test(pin.trim());
}

/**
 * Deterministic lightweight hash for local 4-digit parental PIN (client-only gate).
 */
export function hashPin(pin: string): string {
  const normalized = `mf-parent-v1:${pin.trim()}`;
  let h = 2166136261;
  for (let i = 0; i < normalized.length; i += 1) {
    h ^= normalized.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `p1_${(h >>> 0).toString(16).padStart(8, '0')}`;
}

export function verifyPin(pin: string, expectedHash: string | null): boolean {
  if (!expectedHash) return false;
  if (!isValidPinFormat(pin)) return false;
  return hashPin(pin) === expectedHash;
}
