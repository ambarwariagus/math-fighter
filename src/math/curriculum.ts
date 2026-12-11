import type { MathQuestion, MathTopic, VisualItemKind } from './types';

export type RandomFn = () => number;

const VISUAL_ITEMS: VisualItemKind[] = ['star', 'rocket', 'apple', 'planet'];
const ITEM_NAMES_ID: Record<VisualItemKind, string> = {
  star: 'bintang',
  rocket: 'roket',
  apple: 'apel',
  planet: 'planet',
};

let questionCounter = 0;

function nextId(): string {
  questionCounter += 1;
  return `q-${Date.now().toString(36)}-${questionCounter}`;
}

function randInt(rng: RandomFn, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function pick<T>(rng: RandomFn, list: readonly T[]): T {
  return list[Math.floor(rng() * list.length)];
}

function shuffle<T>(rng: RandomFn, list: T[]): T[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function formatDecimalId(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return rounded.toString().replace('.', ',');
}

function formatNumberId(value: number): string {
  if (Math.abs(value) >= 1000 && Number.isInteger(value)) {
    return value.toLocaleString('id-ID');
  }
  return String(value);
}

function buildNumericChoices(
  rng: RandomFn,
  correct: number,
  options: {
    count?: number;
    allowNegative?: boolean;
    step?: number;
    minVal?: number;
    maxVal?: number;
    format?: (n: number) => string;
  } = {}
): string[] {
  const count = options.count ?? 4;
  const allowNegative = options.allowNegative ?? false;
  const step = options.step ?? 1;
  const minVal = options.minVal ?? (allowNegative ? -9999 : 0);
  const maxVal = options.maxVal ?? 999999;
  const format = options.format ?? ((n: number) => String(n));

  const values = new Set<number>([correct]);
  const deltas = [
    step,
    -step,
    step * 2,
    -step * 2,
    step * 3,
    -step * 3,
    step * 5,
    -step * 5,
    step * 10,
    -step * 10,
  ];

  const shuffledDeltas = shuffle(rng, deltas);
  for (const d of shuffledDeltas) {
    if (values.size >= count) break;
    const candidate = Math.round((correct + d) * 100) / 100;
    if (candidate >= minVal && candidate <= maxVal && !values.has(candidate)) {
      values.add(candidate);
    }
  }

  let fallback = step;
  let guard = 0;
  while (values.size < count && guard < 200) {
    guard += 1;
    const up = Math.round((correct + fallback) * 100) / 100;
    const down = Math.round((correct - fallback) * 100) / 100;
    if (up <= maxVal && !values.has(up)) {
      values.add(up);
    } else if (down >= minVal && down <= maxVal && !values.has(down)) {
      values.add(down);
    } else if (!values.has(up)) {
      // Relax maxVal only if the constrained range has fewer distinct integers than `count`
      values.add(up);
    }
    fallback += step;
  }

  return shuffle(
    rng,
    Array.from(values).map((v) => format(v))
  );
}

/**
 * International-aligned curriculum topic matrix (Singapore Math, CCSS-M K-6,
 * Cambridge Primary Stages 1-6, UK National Curriculum KS1-KS2, Kurikulum Merdeka):
 * - Lv 1-2:  TK / Kindergarten (CPA visual counting, compare, +/- within 10)
 * - Lv 3-5:  SD 1-2 / Grade 1-2 (+/- within 20 & 100, number bonds, < = >, x2/x3/x4/x5/x10, 1-step word problems)
 * - Lv 6-8:  SD 3-4 / Grade 3-4 (tables up to 12x12, 3-4 digit +/-, visual/equivalent/like fractions, 2-step word problems, intro order of ops)
 * - Lv 9-12: SD 5-6 / Grade 5-6 (unlike fractions & fraction x whole, decimals & % conversions, parentheses, 1-step algebra, negatives at G6, powers, LCM/GCD/mean)
 */
export function getTopicsForDifficulty(difficulty: number): MathTopic[] {
  const lvl = Math.max(1, Math.min(12, Math.round(difficulty)));
  switch (lvl) {
    case 1:
      return ['counting', 'compare', 'addition'];
    case 2:
      return ['counting', 'compare', 'addition', 'subtraction'];
    case 3:
      return ['addition', 'subtraction', 'compare', 'word_problem'];
    case 4:
      return ['addition', 'subtraction', 'multiplication', 'word_problem'];
    case 5:
      return ['addition', 'subtraction', 'multiplication', 'division', 'word_problem'];
    case 6:
      return ['multiplication', 'division', 'fraction', 'addition', 'subtraction'];
    case 7:
      return ['multiplication', 'division', 'fraction', 'subtraction', 'word_problem'];
    case 8:
      return ['addition', 'subtraction', 'multiplication', 'mixed', 'fraction'];
    case 9:
      return ['mixed', 'fraction', 'percent_decimal', 'word_problem', 'division'];
    case 10:
      return ['percent_decimal', 'fraction', 'mixed', 'multiplication', 'division'];
    case 11:
      return ['mixed', 'percent_decimal', 'fraction', 'word_problem'];
    case 12:
    default:
      return ['mixed', 'percent_decimal', 'fraction', 'word_problem'];
  }
}

function genCounting(rng: RandomFn, difficulty: number): MathQuestion {
  const maxCount = difficulty <= 1 ? 7 : 10;
  const minCount = difficulty <= 1 ? 1 : 4;
  const count = randInt(rng, minCount, maxCount);
  const item = pick(rng, VISUAL_ITEMS);
  const itemName = ITEM_NAMES_ID[item];
  const choices = buildNumericChoices(rng, count, {
    count: difficulty <= 1 ? 3 : 4,
    minVal: 1,
  });

  return {
    id: nextId(),
    topic: 'counting',
    difficulty,
    prompt: `Ada berapa ${itemName} di gambar?`,
    visualAid: { kind: 'count_items', item, count },
    choices,
    correctAnswer: String(count),
    hint: `Tunjuk tiap ${itemName} sambil berhitung mulai dari 1 sampai habis.`,
    speechText: `Ada berapa ${itemName} di gambar? Hitung satu per satu ya!`,
  };
}

function genCompare(rng: RandomFn, difficulty: number): MathQuestion {
  if (difficulty <= 2) {
    const maxItems = difficulty === 1 ? 7 : 10;
    const item = pick(rng, ['star', 'apple'] as const);
    const itemName = ITEM_NAMES_ID[item];
    const left = randInt(rng, 1, maxItems);
    let right = randInt(rng, 1, maxItems);
    if (right === left) {
      right = (left % maxItems) + 1;
    }
    const askBigger = rng() < 0.65;
    const answerNum = askBigger ? Math.max(left, right) : Math.min(left, right);
    const correctAnswer = `${answerNum} ${itemName}`;
    const otherNum = answerNum === left ? right : left;
    const choices = shuffle(rng, [`${answerNum} ${itemName}`, `${otherNum} ${itemName}`]);

    return {
      id: nextId(),
      topic: 'compare',
      difficulty,
      prompt: askBigger ? `Mana yang lebih banyak?` : `Mana yang lebih sedikit?`,
      visualAid: { kind: 'compare_groups', item, left, right },
      choices,
      correctAnswer,
      hint: `Hitung dulu kelompok kiri, lalu kelompok kanan, kemudian bandingkan jumlahnya.`,
      speechText: askBigger
        ? `Mana yang lebih banyak? ${left} ${itemName} atau ${right} ${itemName}?`
        : `Mana yang lebih sedikit? ${left} ${itemName} atau ${right} ${itemName}?`,
    };
  }

  // Level 3+: compare two 2-digit numbers with <, >, = (non-spoiler hint!)
  const a = randInt(rng, 10, 95);
  const sameChance = rng() < 0.2;
  const b = sameChance ? a : randInt(rng, 10, 95);
  const symbol = a > b ? '>' : a < b ? '<' : '=';

  return {
    id: nextId(),
    topic: 'compare',
    difficulty,
    prompt: `${a}  ___  ${b}`,
    subPrompt: 'Pilih tanda perbandingan yang tepat!',
    choices: ['<', '=', '>'],
    correctAnswer: symbol,
    hint: `Bandingkan puluhannya dulu (${Math.floor(a / 10)} dan ${Math.floor(b / 10)}), lalu satuannya. Mulut tanda selalu terbuka ke angka yang lebih besar.`,
    speechText: `Pilih tanda yang tepat antara ${a} dan ${b}. Lebih kecil, sama dengan, atau lebih besar?`,
  };
}

export function buildAdditionWithin20Hint(a: number, b: number): string {
  const ans = a + b;
  const big = Math.max(a, b);
  const small = Math.min(a, b);
  if (a === b) {
    return `Angka kembar! Cukup gandakan ${a} (${a} + ${a}).`;
  }
  if (big === 10) {
    return `10 ditambah ${small} langsung menjadi belasan (1 puluhan + ${small} satuan).`;
  }
  if (big < 10 && ans > 10) {
    const need = 10 - big;
    return `Genapkan ke 10: ambil ${need} dari ${small} agar ${big} jadi 10, lalu tambah sisanya (${small - need}).`;
  }
  if (big >= 10) {
    return `Simpan 10-nya, jumlahkan satuannya dulu (${big - 10} + ${small}), lalu gabung dengan 10.`;
  }
  return `Mulai dari angka lebih besar (${big}), lalu hitung maju ${small} langkah.`;
}

export function buildSubtractionWithin20Hint(a: number, b: number): string {
  const ans = a - b;
  if (a > 10 && a < 20 && b < 10 && ans >= 10) {
    return `Simpan 10-nya, cukup kurangkan satuannya (${a - 10} − ${b}), lalu gabung lagi dengan 10.`;
  }
  if (b <= 4) {
    return `Hitung mundur ${b} langkah dari ${a}.`;
  }
  if (b === 10 && a > 10 && a < 20) {
    return `Ambil puluhannya saja (${a} dikurangi 10), sisanya tinggal angka satuannya.`;
  }
  if (a > 10 && a < 20 && b > 10) {
    return `Keduanya belasan! Puluhannya habis (10 − 10 = 0), cukup hitung satuannya: ${a - 10} − ${b - 10}.`;
  }
  if (b === 9 && a >= 11) {
    return `Trik cepat: 9 dekat dengan 10! Kurangi 10 dulu (${a} − 10), lalu tambah 1.`;
  }
  if (ans <= 5) {
    return `Lebih mudah hitung maju: mulai dari ${b}, hitung maju sampai ${a}. Berapa langkah?`;
  }
  if (a > 10 && a < 20 && b < 10) {
    const toTen = a - 10;
    const rest = b - toTen;
    return `Turunkan ke 10 dulu: ${a} − ${toTen} = 10, lalu kurangi sisanya (${rest}) lagi dari 10.`;
  }
  if (a === 20 && b < 10) {
    return `Pecah 20 = 10 + 10. Hitung 10 − ${b} dulu, lalu tambahkan dengan 10 satunya!`;
  }
  return `Kurangkan 10 dulu (${a} − 10 = ${a - 10}), lalu kurangi sisanya (${b - 10}) lagi.`;
}

export function buildCompensationAddHint(a: number, b: number): string {
  if (a % 10 >= 8 || b % 10 >= 8) {
    const near = b % 10 >= 8 ? b : a;
    const other = near === b ? a : b;
    const rounded = Math.ceil(near / 10) * 10;
    const diff = rounded - near;
    return `Trik cepat: ${near} dekat dengan ${rounded}! Hitung ${other} + ${rounded} = ${other + rounded}, lalu kurangi ${diff}.`;
  }
  const aT = Math.floor(a / 10) * 10;
  const bT = Math.floor(b / 10) * 10;
  const aO = a % 10;
  const bO = b % 10;
  const tensSum = aT + bT;
  const onesSum = aO + bO;
  if (aO === 0 || bO === 0) {
    return `Jumlahkan puluhannya dulu (${aT} + ${bT} = ${tensSum}), lalu gabung dengan satuannya (${onesSum}).`;
  }
  return `Pecah angka: puluhan (${aT} + ${bT} = ${tensSum}) dan satuan (${aO} + ${bO} = ${onesSum}). Tinggal gabungkan ${tensSum} + ${onesSum}!`;
}

export function buildCompensationSubHint(a: number, b: number): string {
  if (b % 10 >= 8) {
    const rounded = Math.ceil(b / 10) * 10;
    const diff = rounded - b;
    return `Trik cepat: ${b} dekat dengan ${rounded}! Kurangi ${rounded} dulu (${a} − ${rounded}), lalu tambah ${diff}.`;
  }
  const aTensDigit = Math.floor(a / 10);
  const bTensDigit = Math.floor(b / 10);
  if (aTensDigit === bTensDigit + 1) {
    const bridge = aTensDigit * 10;
    const toBridge = bridge - b;
    const pastBridge = a - bridge;
    if (pastBridge === 0) {
      return `Hitung maju dari ${b} sampai ${a} — cari pasangan ${b % 10} agar genap ke 10.`;
    }
    return `Hitung maju lewat ${bridge}: dari ${b} ke ${bridge} butuh ${toBridge}, lalu ke ${a} butuh ${pastBridge}. Jumlahkan ${toBridge} + ${pastBridge}.`;
  }
  const bTens = bTensDigit * 10;
  const bOnes = b % 10;
  if (bTens > 0) {
    const afterTens = a - bTens;
    return `Kurangi puluhannya dulu (${a} − ${bTens} = ${afterTens}), lalu kurangi satuannya (${afterTens} − ${bOnes}).`;
  }
  return `Kurangkan satuannya dulu (pinjam 1 puluhan = 10 karena satuan tidak cukup), lalu kurangkan sisa puluhannya.`;
}

export function buildThreeDigitAddHint(a: number, b: number): string {
  if (a % 100 >= 85 || b % 100 >= 85) {
    const near = b % 100 >= 85 ? b : a;
    const other = near === b ? a : b;
    const rounded = Math.ceil(near / 100) * 100;
    const diff = rounded - near;
    return `Angka cantik: ${near} dekat dengan ${rounded}! Hitung ${other} + ${rounded} = ${other + rounded}, lalu kurangi ${diff}.`;
  }
  const aH = Math.floor(a / 100) * 100;
  const bH = Math.floor(b / 100) * 100;
  const aT = Math.floor((a % 100) / 10) * 10;
  const bT = Math.floor((b % 100) / 10) * 10;
  const aO = a % 10;
  const bO = b % 10;
  return `Pecah angka: ${aH} + ${bH} = ${aH + bH}, puluhan ${aT} + ${bT} = ${aT + bT}, satuan ${aO} + ${bO} = ${aO + bO}. Tinggal gabungkan semuanya!`;
}

export function buildThreeDigitSubHint(a: number, b: number): string {
  // Strategy 1: Friendly Hundred ("Angka Cantik") when b is close to a clean hundred (e.g. 296 -> 300)
  const bMod100 = b % 100;
  if (bMod100 >= 85) {
    const rounded = Math.ceil(b / 100) * 100;
    if (a >= rounded) {
      const diff = rounded - b;
      return `Angka cantik: ${b} dekat dengan ${rounded}! Hitung ${a} − ${rounded} = ${a - rounded}, lalu kembalikan kelebihannya (+ ${diff}).`;
    }
  }
  // Strategy 2: Friendly Ten when b ends in 7, 8, or 9 (e.g. 89 -> 90, 168 -> 170)
  const bMod10 = b % 10;
  if (bMod10 >= 7) {
    const roundedTen = Math.ceil(b / 10) * 10;
    if (a >= roundedTen) {
      const diff = roundedTen - b;
      if (roundedTen < 100) {
        return `Angka cantik: ${b} dekat dengan ${roundedTen}! Hitung ${a} − ${roundedTen} = ${a - roundedTen}, lalu tambah ${diff}.`;
      }
      const rH = Math.floor(roundedTen / 100) * 100;
      const rT = roundedTen % 100;
      return `Angka cantik: bulatkan ${b} ke ${roundedTen} (lebih ${diff}). Kurangi ${rH} dulu (${a - rH}), kurangi ${rT}, lalu tambah ${diff}.`;
    }
  }
  // Strategy 3: Clean place-value split when no borrowing across hundreds is needed
  const aH = Math.floor(a / 100) * 100;
  const bH = Math.floor(b / 100) * 100;
  const aRest = a % 100;
  const bRest = b % 100;
  if (bH > 0 && aRest >= bRest) {
    if (aH === bH) {
      return `Ratusannya sama (${aH} − ${bH} = 0), jadi cukup hitung sisanya: ${aRest} − ${bRest}!`;
    }
    return `Pisahkan ratusan & sisanya: ${aH} − ${bH} = ${aH - bH}, lalu ${aRest} − ${bRest}. Gabungkan hasilnya!`;
  }
  // Strategy 4: Simple 2-step reduction (non-spoiler for exact hundreds/tens)
  if (bH > 0) {
    if (bRest === 0) {
      return `Angka ratusan bulat! Cukup kurangi ratusannya (${Math.floor(a / 100)} − ${Math.floor(b / 100)} ratusan), angka belakangnya (${aRest}) tetap.`;
    }
    return `Kurangi ratusannya dulu: ${a} − ${bH} = ${a - bH}, lalu kurangi sisanya (${bRest}).`;
  }
  const bT = Math.floor(b / 10) * 10;
  const bO = b % 10;
  if (bO === 0) {
    return `Angka puluhan bulat! Kurangi puluhannya (${Math.floor(a / 10)} − ${Math.floor(b / 10)} puluhan), satuannya (${a % 10}) tetap.`;
  }
  return `Kurangi puluhannya dulu: ${a} − ${bT} = ${a - bT}, lalu kurangi ${bO}.`;
}

export function buildDivisionHint(dividend: number, divisor: number): string {
  const quotient = dividend / divisor;

  if (divisor === 10) {
    return `Trik ÷10: cukup hilangkan satu angka 0 di belakang ${dividend}.`;
  }

  if (quotient <= 10) {
    if (divisor === 5) {
      return `Trik ÷5: kalikan ${dividend} dengan 2 dulu (${dividend * 2}), lalu bagi 10.`;
    }
    if (divisor === 4) {
      return `Trik ÷4: bagi 2 dua kali (${dividend} ÷ 2 = ${dividend / 2}, lalu bagi 2 lagi).`;
    }
    if (divisor === 2) {
      return `Trik ÷2: ambil setengah dari ${dividend}.`;
    }
    return `Pikirkan kebalikannya: ${divisor} × berapa supaya hasilnya ${dividend}?`;
  }

  // Olympiad mental division for quotient > 10: decompose around nearest friendly 10× multiple
  if (quotient % 10 === 0) {
    return `Bagi angka depannya dulu (${dividend / 10} ÷ ${divisor}), lalu tambahkan angka 0 di belakangnya.`;
  }

  const lowerTenMult = Math.floor(quotient / 10) * 10;
  const upperTenMult = lowerTenMult + 10;
  const upDist = upperTenMult - quotient;

  // Backward decomposition ("Angka Cantik") when very close to upper multiple of 10×divisor (e.g. 108 ÷ 6 = (120 − 12) ÷ 6)
  if (upDist <= 3) {
    const upperPart = upperTenMult * divisor;
    const diffPart = upperPart - dividend;
    return `Trik angka cantik: pecah ${dividend} = ${upperPart} − ${diffPart}. Hitung ${upperPart} ÷ ${divisor} = ${upperTenMult}, lalu kurangi hasil ${diffPart} ÷ ${divisor}!`;
  }

  // Forward decomposition around lower multiple of 10×divisor (e.g. 96 ÷ 6 = (60 + 36) ÷ 6)
  const basePart = lowerTenMult * divisor;
  const remPart = dividend - basePart;
  return `Trik pecah angka: ${dividend} = ${basePart} + ${remPart}. Hitung ${basePart} ÷ ${divisor} = ${lowerTenMult}, lalu tambahkan hasil ${remPart} ÷ ${divisor}!`;
}

export function buildBasicMultiplicationHint(a: number, b: number): string {
  if (a === 10 || b === 10) {
    const other = a === 10 ? b : a;
    return `Trik ×10: cukup tambahkan angka 0 di belakang ${other}.`;
  }
  if (a === 2 || b === 2) {
    const other = a === 2 ? b : a;
    return `Trik ×2: cukup gandakan angkanya (${other} + ${other}).`;
  }
  if (a === 9 || b === 9) {
    const other = a === 9 ? b : a;
    return `Trik ×9: hitung ${other} × 10 dulu (${other * 10}), lalu kurangi ${other} satu kali.`;
  }
  if (a === 5 || b === 5) {
    const other = a === 5 ? b : a;
    return `Trik ×5: kalikan ${other} dengan 10 dulu (${other * 10}), lalu bagi 2.`;
  }
  if (a === 4 || b === 4) {
    const other = a === 4 ? b : a;
    return `Trik ×4: gandakan ${other} dua kali (${other} × 2 = ${other * 2}, lalu kalikan 2 lagi).`;
  }
  if (a === 3 || b === 3) {
    const other = a === 3 ? b : a;
    return `Trik ×3: gandakan ${other} dulu (${other} × 2 = ${other * 2}), lalu tambah ${other} sekali lagi.`;
  }
  const big = Math.max(a, b);
  const small = Math.min(a, b);
  return `Pecah agar mudah: hitung (${big} × ${small - 1}) lalu tambah ${big}, atau hitung lompat ${big} sebanyak ${small} kali.`;
}

function genAddition(rng: RandomFn, difficulty: number): MathQuestion {
  if (difficulty <= 2) {
    // Level 2 includes visual number bonds to 10 (e.g., 6 + 4, 7 + 3)
    const isBondToTen = difficulty === 2 && rng() < 0.35;
    const a = isBondToTen ? randInt(rng, 3, 7) : randInt(rng, 1, difficulty === 1 ? 4 : 6);
    const b = isBondToTen ? 10 - a : randInt(rng, 1, difficulty === 1 ? 3 : 4);
    const ans = a + b;
    const item = pick(rng, VISUAL_ITEMS);
    const big = Math.max(a, b);
    const small = Math.min(a, b);

    return {
      id: nextId(),
      topic: 'addition',
      difficulty,
      prompt: `${a} + ${b} = ?`,
      visualAid: { kind: 'combine_items', item, left: a, right: b, operator: '+' },
      choices: buildNumericChoices(rng, ans, { count: difficulty === 1 ? 3 : 4, minVal: 1 }),
      correctAnswer: String(ans),
      hint:
        a === b
          ? `Angka kembar! Cukup gandakan ${a} (${a} + ${a}).`
          : `Mulai dari angka lebih besar (${big}), lalu hitung maju ${small} langkah.`,
      speechText: `Berapa hasil ${a} ditambah ${b}?`,
    };
  }

  if (difficulty === 3) {
    // Grade 1 (CCSS 1.OA / Singapore P1): addition within 20 + number bonds / missing addend
    if (rng() < 0.35) {
      const target = rng() < 0.55 ? 10 : randInt(rng, 11, 18);
      const a = randInt(rng, 2, target - 2);
      const ans = target - a;
      return {
        id: nextId(),
        topic: 'addition',
        difficulty,
        prompt: `${a} + ___ = ${target}`,
        subPrompt: `Cari pasangan angka agar jumlahnya ${target}`,
        choices: buildNumericChoices(rng, ans, { minVal: 1 }),
        correctAnswer: String(ans),
        hint: `Hitung maju dari ${a} sampai mencapai ${target}. Berapa langkah?`,
        speechText: `${a} ditambah berapa supaya hasilnya ${target}?`,
      };
    }

    const a = randInt(rng, 4, 12);
    const b = randInt(rng, 2, 8);
    const ans = a + b;
    return {
      id: nextId(),
      topic: 'addition',
      difficulty,
      prompt: `${a} + ${b} = ?`,
      choices: buildNumericChoices(rng, ans, { minVal: 1 }),
      correctAnswer: String(ans),
      hint: buildAdditionWithin20Hint(a, b),
      speechText: `Berapa hasil ${a} ditambah ${b}?`,
    };
  }

  if (difficulty === 4) {
    // Grade 1-2 bridge: 2-digit + 2-digit without heavy regrouping (within 90)
    const aTens = randInt(rng, 1, 5);
    const bTens = randInt(rng, 1, 3);
    const aOnes = randInt(rng, 1, 6);
    const bOnes = randInt(rng, 1, 9 - aOnes);
    const a = aTens * 10 + aOnes;
    const b = bTens * 10 + bOnes;
    const ans = a + b;
    return {
      id: nextId(),
      topic: 'addition',
      difficulty,
      prompt: `${a} + ${b} = ?`,
      choices: buildNumericChoices(rng, ans, { minVal: 10 }),
      correctAnswer: String(ans),
      hint: `Jumlahkan puluhannya (${aTens * 10} + ${bTens * 10}) dan satuannya (${aOnes} + ${bOnes}).`,
      speechText: `Berapa hasil ${a} ditambah ${b}?`,
    };
  }

  if (difficulty === 5) {
    // Grade 2: 2-digit + 2-digit with regrouping within 100
    const a = randInt(rng, 18, 65);
    const b = randInt(rng, 14, 99 - a);
    const ans = a + b;
    return {
      id: nextId(),
      topic: 'addition',
      difficulty,
      prompt: `${a} + ${b} = ?`,
      choices: buildNumericChoices(rng, ans, { minVal: 15 }),
      correctAnswer: String(ans),
      hint: buildCompensationAddHint(a, b),
      speechText: `Berapa hasil ${a} ditambah ${b}?`,
    };
  }

  if (difficulty === 6) {
    // Grade 3: 3-digit addition within 1.000 with Friendly Hundred & place-value mental hints
    const a = randInt(rng, 110, 480);
    const b = randInt(rng, 45, 290);
    const ans = a + b;
    return {
      id: nextId(),
      topic: 'addition',
      difficulty,
      prompt: `${a} + ${b} = ?`,
      choices: buildNumericChoices(rng, ans, { step: 10, minVal: 100 }),
      correctAnswer: String(ans),
      hint: buildThreeDigitAddHint(a, b),
      speechText: `Berapa hasil ${a} ditambah ${b}?`,
    };
  }

  // Level 8+: 4-digit (ribuan)
  const a = randInt(rng, 110, 450) * 10;
  const b = randInt(rng, 35, 280) * 10;
  const ans = a + b;
  const aTh = Math.floor(a / 1000) * 1000;
  const bTh = Math.floor(b / 1000) * 1000;
  const aRem = a % 1000;
  const bRem = b % 1000;
  let addBigHint: string;
  if (a % 1000 >= 850 || b % 1000 >= 850) {
    const near = b % 1000 >= 850 ? b : a;
    const other = near === b ? a : b;
    const rounded = Math.ceil(near / 1000) * 1000;
    const diff = rounded - near;
    addBigHint = `Angka cantik: ${formatNumberId(near)} dekat dengan ${formatNumberId(rounded)}! Hitung ${formatNumberId(other)} + ${formatNumberId(rounded)} = ${formatNumberId(other + rounded)}, lalu kurangi ${diff}.`;
  } else if (bTh === 0) {
    addBigHint = `Simpan ribuannya (${formatNumberId(aTh)}), cukup jumlahkan sisanya (${aRem} + ${bRem}) lalu gabungkan.`;
  } else {
    addBigHint = `Pecah angka: ribuan ${formatNumberId(aTh)} + ${formatNumberId(bTh)} = ${formatNumberId(aTh + bTh)}, lalu jumlahkan sisanya (${aRem} + ${bRem}) dan gabungkan.`;
  }
  return {
    id: nextId(),
    topic: 'addition',
    difficulty,
    prompt: `${formatNumberId(a)} + ${formatNumberId(b)} = ?`,
    choices: buildNumericChoices(rng, ans, {
      step: 10,
      minVal: 100,
      format: formatNumberId,
    }),
    correctAnswer: formatNumberId(ans),
    hint: addBigHint,
    speechText: `Berapa hasil ${a} ditambah ${b}?`,
  };
}

function genSubtraction(rng: RandomFn, difficulty: number): MathQuestion {
  if (difficulty <= 2) {
    const a = randInt(rng, 3, 9);
    const b = randInt(rng, 1, Math.min(4, a - 1));
    const ans = a - b;
    const item = pick(rng, VISUAL_ITEMS);

    return {
      id: nextId(),
      topic: 'subtraction',
      difficulty,
      prompt: `${a} − ${b} = ?`,
      visualAid: { kind: 'combine_items', item, left: a, right: b, operator: '-' },
      choices: buildNumericChoices(rng, ans, { count: 4, minVal: 0 }),
      correctAnswer: String(ans),
      hint: `Ada ${a} gambar, lalu ${b} diambil. Hitung sisanya ya!`,
      speechText: `Berapa hasil ${a} dikurangi ${b}?`,
    };
  }

  if (difficulty === 3) {
    // Grade 1: subtraction within 20
    const a = randInt(rng, 8, 20);
    const b = randInt(rng, 2, a - 1);
    const ans = a - b;
    return {
      id: nextId(),
      topic: 'subtraction',
      difficulty,
      prompt: `${a} − ${b} = ?`,
      choices: buildNumericChoices(rng, ans, { minVal: 0 }),
      correctAnswer: String(ans),
      hint: buildSubtractionWithin20Hint(a, b),
      speechText: `Berapa hasil ${a} dikurangi ${b}?`,
    };
  }

  if (difficulty === 4) {
    // Grade 1-2 bridge: 2-digit subtraction WITHOUT borrowing (no regrouping)
    const aTens = randInt(rng, 3, 8);
    const bTens = randInt(rng, 1, aTens - 1);
    const aOnes = randInt(rng, 3, 9);
    const bOnes = randInt(rng, 1, aOnes);
    const a = aTens * 10 + aOnes;
    const b = bTens * 10 + bOnes;
    const ans = a - b;
    return {
      id: nextId(),
      topic: 'subtraction',
      difficulty,
      prompt: `${a} − ${b} = ?`,
      choices: buildNumericChoices(rng, ans, { minVal: 0 }),
      correctAnswer: String(ans),
      hint: `Kurangkan puluhannya (${aTens * 10} − ${bTens * 10}) dan satuannya (${aOnes} − ${bOnes}).`,
      speechText: `Berapa hasil ${a} dikurangi ${b}?`,
    };
  }

  if (difficulty === 5) {
    // Grade 2: 2-digit subtraction WITH borrowing within 100
    const aTens = randInt(rng, 4, 9);
    const bTens = randInt(rng, 1, aTens - 1);
    const aOnes = randInt(rng, 0, 6);
    const bOnes = randInt(rng, aOnes + 1, 9);
    const a = aTens * 10 + aOnes;
    const b = bTens * 10 + bOnes;
    const ans = a - b;
    return {
      id: nextId(),
      topic: 'subtraction',
      difficulty,
      prompt: `${a} − ${b} = ?`,
      choices: buildNumericChoices(rng, ans, { minVal: 0 }),
      correctAnswer: String(ans),
      hint: buildCompensationSubHint(a, b),
      speechText: `Berapa hasil ${a} dikurangi ${b}?`,
    };
  }

  if (difficulty <= 7) {
    // Grade 3-4: 3-digit subtraction within 1.000 with Friendly Hundred & 2-step mental hints
    const a = randInt(rng, 220, difficulty === 6 ? 650 : 920);
    const b = randInt(rng, 65, a - 40);
    const ans = a - b;
    return {
      id: nextId(),
      topic: 'subtraction',
      difficulty,
      prompt: `${a} − ${b} = ?`,
      choices: buildNumericChoices(rng, ans, { step: 10, minVal: 10 }),
      correctAnswer: String(ans),
      hint: buildThreeDigitSubHint(a, b),
      speechText: `Berapa hasil ${a} dikurangi ${b}?`,
    };
  }

  // Level 8+: 4-digit (ribuan) — non-spoiler even when b is a round thousand or round hundred
  const a = randInt(rng, 120, 480) * 10;
  const b = randInt(rng, 25, Math.floor(a / 10) - 20) * 10;
  const ans = a - b;
  const bTh = Math.floor(b / 1000) * 1000;
  const bRem = b % 1000;
  const bH = Math.floor(b / 100) * 100;
  const bT = b % 100;
  const roundedTh = Math.ceil(b / 1000) * 1000;
  let subBigHint: string;
  if (bRem >= 850 && a >= roundedTh) {
    subBigHint = `Angka cantik: ${formatNumberId(b)} dekat dengan ${formatNumberId(roundedTh)}! Hitung ${formatNumberId(a)} − ${formatNumberId(roundedTh)} = ${formatNumberId(a - roundedTh)}, lalu tambah ${roundedTh - b}.`;
  } else if (bTh > 0 && bRem === 0) {
    subBigHint = `Cukup kurangi angka ribuannya saja (${Math.floor(a / 1000)} − ${Math.floor(b / 1000)} ribuan), lalu ikuti angka belakangnya (${a % 1000}).`;
  } else if (bTh > 0) {
    subBigHint = `Kurangi bertahap: ${formatNumberId(a)} − ${formatNumberId(bTh)} = ${formatNumberId(a - bTh)}, lalu kurangi sisanya (${bRem}).`;
  } else if (bT === 0) {
    subBigHint = `Angka ratusan bulat! Kurangi ratusannya (${Math.floor(a / 100)} − ${Math.floor(b / 100)} ratusan), lalu ikuti puluhannya (${a % 100}).`;
  } else {
    subBigHint = `Kurangi bertahap: ${formatNumberId(a)} − ${bH} = ${formatNumberId(a - bH)}, lalu kurangi ${bT}.`;
  }
  return {
    id: nextId(),
    topic: 'subtraction',
    difficulty,
    prompt: `${formatNumberId(a)} − ${formatNumberId(b)} = ?`,
    choices: buildNumericChoices(rng, ans, {
      step: 10,
      minVal: 0,
      format: formatNumberId,
    }),
    correctAnswer: formatNumberId(ans),
    hint: subBigHint,
    speechText: `Berapa hasil ${a} dikurangi ${b}?`,
  };
}

function genMultiplication(rng: RandomFn, difficulty: number): MathQuestion {
  if (difficulty <= 4) {
    // Grade 2 starter tables (Singapore P2 / UK Y2 / Cambridge S2): x2, x5, x10 with visual array
    const rows = randInt(rng, 2, 4);
    const cols = pick(rng, [2, 5, 10]);
    const ans = rows * cols;
    const item = pick(rng, ['star', 'rocket'] as const);
    return {
      id: nextId(),
      topic: 'multiplication',
      difficulty,
      prompt: `${rows} × ${cols} = ?`,
      subPrompt: `${rows} baris, setiap baris ada ${cols} ${ITEM_NAMES_ID[item]}`,
      visualAid: { kind: 'groups_grid', rows, cols, item },
      choices: buildNumericChoices(rng, ans, { minVal: 2, step: cols === 10 ? 5 : 1 }),
      correctAnswer: String(ans),
      hint: `${rows} × ${cols} sama dengan menjumlahkan angka ${cols} sebanyak ${rows} kali.`,
      speechText: `Berapa hasil ${rows} dikali ${cols}?`,
    };
  }

  if (difficulty === 5) {
    // Grade 2 full starter tables: x2, x3, x4, x5, x10
    const a = pick(rng, [2, 3, 4, 5, 10]);
    const b = randInt(rng, 2, 9);
    const ans = a * b;
    return {
      id: nextId(),
      topic: 'multiplication',
      difficulty,
      prompt: `${a} × ${b} = ?`,
      choices: buildNumericChoices(rng, ans, { minVal: 2, step: a === 10 ? 5 : 1 }),
      correctAnswer: String(ans),
      hint: buildBasicMultiplicationHint(a, b),
      speechText: `Berapa hasil ${a} dikali ${b}?`,
    };
  }

  if (difficulty === 6) {
    // Grade 3: full multiplication facts up to 10 x 10 (including x6, x7, x8, x9)
    const a = randInt(rng, 3, 10);
    const b = randInt(rng, 3, 10);
    const ans = a * b;
    return {
      id: nextId(),
      topic: 'multiplication',
      difficulty,
      prompt: `${a} × ${b} = ?`,
      choices: buildNumericChoices(rng, ans, { minVal: 4 }),
      correctAnswer: String(ans),
      hint: buildBasicMultiplicationHint(a, b),
      speechText: `Berapa hasil ${a} dikali ${b}?`,
    };
  }

  if (difficulty === 7) {
    // Grade 3-4 (UK Y4 MTC / Singapore P4): tables up to 12x12 + light 2-digit x 1-digit
    const useTwelveTable = rng() < 0.5;
    const a = useTwelveTable ? pick(rng, [6, 7, 8, 9, 11, 12]) : randInt(rng, 13, 19);
    const b = useTwelveTable ? randInt(rng, 4, 12) : randInt(rng, 3, 6);
    const ans = a * b;
    let mulHint: string;
    if (a === 11 || b === 11) {
      const other = a === 11 ? b : a;
      mulHint = `Trik ×11: hitung (${other} × 10) + ${other} = ${other * 10} + ${other}.`;
    } else if (a === 12 || b === 12) {
      const other = a === 12 ? b : a;
      mulHint = `Trik ×12: pecah jadi (${other} × 10) + (${other} × 2) = ${other * 10} + ${other * 2}.`;
    } else if (a >= 10) {
      const tens = Math.floor(a / 10) * 10;
      const ones = a % 10;
      mulHint =
        ones === 0
          ? `Trik puluhan bulat: hitung ${a / 10} × ${b} dulu, lalu tambahkan angka 0 di belakangnya!`
          : `Pecah menjadi (${tens} × ${b}) + (${ones} × ${b}) = ${tens * b} + ${ones * b}.`;
    } else {
      mulHint = buildBasicMultiplicationHint(a, b);
    }
    return {
      id: nextId(),
      topic: 'multiplication',
      difficulty,
      prompt: `${a} × ${b} = ?`,
      choices: buildNumericChoices(rng, ans, { step: Math.min(b, 6), minVal: 12 }),
      correctAnswer: String(ans),
      hint: mulHint,
      speechText: `Berapa hasil ${a} dikali ${b}?`,
    };
  }

  if (difficulty <= 8) {
    // Grade 4: 2-digit x 1-digit (up to 28 x 9)
    const a = randInt(rng, 12, 28);
    const b = randInt(rng, 4, 9);
    const ans = a * b;
    const tens = Math.floor(a / 10) * 10;
    const ones = a % 10;
    return {
      id: nextId(),
      topic: 'multiplication',
      difficulty,
      prompt: `${a} × ${b} = ?`,
      choices: buildNumericChoices(rng, ans, { step: b, minVal: 20 }),
      correctAnswer: String(ans),
      hint:
        ones === 0
          ? `Trik puluhan bulat: hitung ${a / 10} × ${b} dulu, lalu tambahkan angka 0 di belakangnya!`
          : `Pecah menjadi (${tens} × ${b}) + (${ones} × ${b}) = ${tens * b} + ${ones * b}.`,
      speechText: `Berapa hasil ${a} dikali ${b}?`,
    };
  }

  // Level 10+: mental-friendly 2-digit x 2-digit (e.g., x11, x12, x15, x20 or teens x teens)
  const a = randInt(rng, 12, 24);
  const b = pick(rng, [11, 12, 13, 14, 15, 20]);
  const ans = a * b;
  return {
    id: nextId(),
    topic: 'multiplication',
    difficulty,
    prompt: `${a} × ${b} = ?`,
    choices: buildNumericChoices(rng, ans, { step: 5, minVal: 50 }),
    correctAnswer: String(ans),
    hint:
      b === 20
        ? `Kalikan ${a} × 2 dulu, lalu tambahkan angka 0 di belakangnya.`
        : `Hitung (${a} × 10) + (${a} × ${b - 10}) = ${a * 10} + ${a * (b - 10)}.`,
    speechText: `Berapa hasil ${a} dikali ${b}?`,
  };
}

function genDivision(rng: RandomFn, difficulty: number): MathQuestion {
  let divisor: number;
  let quotient: number;

  if (difficulty <= 5) {
    // Grade 2: inverse of x2, x3, x4, x5, x10
    divisor = pick(rng, [2, 3, 4, 5, 10]);
    quotient = randInt(rng, 2, 8);
  } else if (difficulty === 6) {
    // Grade 3: inverse of up to 10x10
    divisor = randInt(rng, 3, 10);
    quotient = randInt(rng, 3, 10);
  } else if (difficulty === 7) {
    // Grade 3-4: inverse of up to 12x12
    divisor = randInt(rng, 4, 12);
    quotient = randInt(rng, 4, 12);
  } else if (difficulty === 9) {
    // Grade 5: multi-digit by 1-digit or clean 12
    divisor = randInt(rng, 4, 12);
    quotient = randInt(rng, 6, 18);
  } else {
    // Grade 5-6: clean 2-digit division
    divisor = randInt(rng, 6, 15);
    quotient = randInt(rng, 7, 20);
  }

  const dividend = divisor * quotient;
  return {
    id: nextId(),
    topic: 'division',
    difficulty,
    prompt: `${dividend} ÷ ${divisor} = ?`,
    choices: buildNumericChoices(rng, quotient, { minVal: 1 }),
    correctAnswer: String(quotient),
    hint: buildDivisionHint(dividend, divisor),
    speechText: `Berapa hasil ${dividend} dibagi ${divisor}?`,
  };
}

interface UnlikeFractionSpec {
  aNum: number;
  aDen: number;
  bNum: number;
  bDen: number;
  op: '+' | '−';
  ansNum: number;
  ansDen: number;
}

// Curated Grade 5-6 unlike-denominator fraction specs whose answers are always
// clean proper fractions already in simplest form (gcd(ansNum, ansDen) === 1).
const UNLIKE_FRACTION_SPECS: readonly UnlikeFractionSpec[] = [
  { aNum: 1, aDen: 2, bNum: 1, bDen: 4, op: '+', ansNum: 3, ansDen: 4 },
  { aNum: 3, aDen: 4, bNum: 1, bDen: 2, op: '−', ansNum: 1, ansDen: 4 },
  { aNum: 1, aDen: 2, bNum: 1, bDen: 8, op: '+', ansNum: 5, ansDen: 8 },
  { aNum: 1, aDen: 2, bNum: 3, bDen: 8, op: '+', ansNum: 7, ansDen: 8 },
  { aNum: 3, aDen: 4, bNum: 1, bDen: 8, op: '+', ansNum: 7, ansDen: 8 },
  { aNum: 3, aDen: 4, bNum: 1, bDen: 8, op: '−', ansNum: 5, ansDen: 8 },
  { aNum: 7, aDen: 8, bNum: 1, bDen: 2, op: '−', ansNum: 3, ansDen: 8 },
  { aNum: 7, aDen: 8, bNum: 1, bDen: 4, op: '−', ansNum: 5, ansDen: 8 },
  { aNum: 5, aDen: 8, bNum: 1, bDen: 2, op: '−', ansNum: 1, ansDen: 8 },
  { aNum: 2, aDen: 3, bNum: 1, bDen: 6, op: '+', ansNum: 5, ansDen: 6 },
  { aNum: 5, aDen: 6, bNum: 2, bDen: 3, op: '−', ansNum: 1, ansDen: 6 },
  { aNum: 1, aDen: 5, bNum: 1, bDen: 10, op: '+', ansNum: 3, ansDen: 10 },
  { aNum: 3, aDen: 5, bNum: 1, bDen: 10, op: '+', ansNum: 7, ansDen: 10 },
  { aNum: 4, aDen: 5, bNum: 1, bDen: 10, op: '+', ansNum: 9, ansDen: 10 },
  { aNum: 2, aDen: 5, bNum: 3, bDen: 10, op: '+', ansNum: 7, ansDen: 10 },
  { aNum: 9, aDen: 10, bNum: 1, bDen: 5, op: '−', ansNum: 7, ansDen: 10 },
  { aNum: 9, aDen: 10, bNum: 3, bDen: 5, op: '−', ansNum: 3, ansDen: 10 },
  { aNum: 7, aDen: 10, bNum: 2, bDen: 5, op: '−', ansNum: 3, ansDen: 10 },
  { aNum: 1, aDen: 2, bNum: 1, bDen: 3, op: '+', ansNum: 5, ansDen: 6 },
  { aNum: 1, aDen: 2, bNum: 1, bDen: 3, op: '−', ansNum: 1, ansDen: 6 },
  { aNum: 1, aDen: 3, bNum: 1, bDen: 4, op: '+', ansNum: 7, ansDen: 12 },
  { aNum: 2, aDen: 3, bNum: 1, bDen: 4, op: '−', ansNum: 5, ansDen: 12 },
  { aNum: 3, aDen: 4, bNum: 1, bDen: 3, op: '−', ansNum: 5, ansDen: 12 },
];

function buildProperFractionChoices(
  rng: RandomFn,
  ansNum: number,
  ansDen: number
): string[] {
  const correct = `${ansNum}/${ansDen}`;
  const set = new Set<string>([correct]);
  const candidates: string[] = [];

  for (let n = 1; n < ansDen; n += 1) {
    if (n !== ansNum) {
      candidates.push(`${n}/${ansDen}`);
    }
  }
  candidates.push(
    `${ansNum}/${ansDen + 1}`,
    `${ansNum}/${ansDen + 2}`,
    '1/2',
    '1/3',
    '1/4',
    '2/3',
    '3/4',
    '2/5',
    '3/8',
    '5/8'
  );

  for (const c of shuffle(rng, candidates)) {
    if (set.size >= 4) break;
    const [n, d] = c.split('/').map(Number);
    if (n > 0 && n < d) {
      set.add(c);
    }
  }

  return shuffle(rng, Array.from(set));
}

function genFraction(rng: RandomFn, difficulty: number): MathQuestion {
  if (difficulty <= 6) {
    // Grade 3: visual proper fractions
    const denoms = [2, 3, 4, 5, 6, 8];
    const denominator = pick(rng, denoms);
    const numerator = randInt(rng, 1, denominator - 1);
    const correct = `${numerator}/${denominator}`;

    return {
      id: nextId(),
      topic: 'fraction',
      difficulty,
      prompt: 'Berapa pecahan bagian yang berwarna?',
      subPrompt: 'Pembilang = bagian berwarna, Penyebut = total semua kotak',
      visualAid: { kind: 'fraction_bar', numerator, denominator },
      choices: buildProperFractionChoices(rng, numerator, denominator),
      correctAnswer: correct,
      hint: `Hitung jumlah kotak yang berwarna sebagai pembilang, dan total semua kotak sebagai penyebut.`,
      speechText: `Berapa pecahan bagian yang berwarna dari gambar tersebut?`,
    };
  }

  if (difficulty <= 8) {
    // Grade 3-4: mix of Equivalent Fractions (CCSS 3.NF.A.3 / 4.NF.A.1) & Same-Denominator +/-
    if (rng() < 0.45) {
      const basePairs: ReadonlyArray<[number, number]> = [
        [1, 2],
        [1, 3],
        [2, 3],
        [1, 4],
        [3, 4],
        [1, 5],
        [2, 5],
        [3, 5],
      ];
      const [baseNum, baseDen] = pick(rng, basePairs);
      const minMult = baseDen <= 2 ? 3 : 2;
      const mult = randInt(rng, minMult, baseDen <= 3 ? 5 : 4);
      const targetDen = baseDen * mult;
      const ansNum = baseNum * mult;

      return {
        id: nextId(),
        topic: 'fraction',
        difficulty,
        prompt: `${baseNum}/${baseDen} = ?/${targetDen}`,
        subPrompt: 'Cari pembilang yang tepat untuk pecahan senilai!',
        choices: buildNumericChoices(rng, ansNum, { minVal: 1, maxVal: targetDen - 1 }),
        correctAnswer: String(ansNum),
        hint: `Penyebut ${baseDen} dikali ${mult} menjadi ${targetDen}. Kalikan pembilang ${baseNum} dengan ${mult} juga.`,
        speechText: `${baseNum} per ${baseDen} sama dengan berapa per ${targetDen}?`,
      };
    }

    const denominator = pick(rng, [4, 5, 6, 8, 10]);
    const isAdd = rng() < 0.6;
    let a: number;
    let b: number;
    let res: number;

    if (isAdd) {
      a = randInt(rng, 1, denominator - 2);
      b = randInt(rng, 1, denominator - a);
      res = a + b;
    } else {
      a = randInt(rng, 2, denominator - 1);
      b = randInt(rng, 1, a - 1);
      res = a - b;
    }

    const correct = `${res}/${denominator}`;
    const numChoices = buildNumericChoices(rng, res, { minVal: 1 }).map((n) => `${n}/${denominator}`);
    const op = isAdd ? '+' : '−';

    return {
      id: nextId(),
      topic: 'fraction',
      difficulty,
      prompt: `${a}/${denominator} ${op} ${b}/${denominator} = ?`,
      subPrompt: 'Penyebutnya sudah sama, hitung bagian atasnya saja!',
      choices: numChoices,
      correctAnswer: correct,
      hint: `Karena penyebut sudah sama (${denominator}), cukup hitung bagian atasnya: ${a} ${op} ${b}.`,
      speechText: `Berapa hasil ${a} per ${denominator} ${isAdd ? 'ditambah' : 'dikurangi'} ${b} per ${denominator}?`,
    };
  }

  // Level 9-12 (Grade 5-6): Unlike-denominator +/- (Lv 9+) & Fraction x Whole Number (Lv 10+)
  const useFractionOfWhole = difficulty >= 10 && rng() < 0.5;
  if (useFractionOfWhole) {
    const fracPool: ReadonlyArray<[number, number]> = [
      [1, 2],
      [1, 3],
      [2, 3],
      [1, 4],
      [3, 4],
      [2, 5],
      [3, 5],
      [3, 8],
    ];
    const [num, den] = pick(rng, fracPool);
    const mult = randInt(rng, 2, difficulty >= 11 ? 9 : 6);
    const whole = den * mult;
    const ans = num * mult;

    return {
      id: nextId(),
      topic: 'fraction',
      difficulty,
      prompt: `${num}/${den} × ${whole} = ?`,
      subPrompt: 'Hitung nilai pecahan dari bilangan bulat',
      choices: buildNumericChoices(rng, ans, { minVal: 1 }),
      correctAnswer: String(ans),
      hint: `Bagi ${whole} dengan penyebut ${den} terlebih dahulu, lalu kalikan hasilnya dengan ${num}.`,
      speechText: `Berapa hasil ${num} per ${den} dikali ${whole}?`,
    };
  }

  // Related denominators at Lv 9, full unlike denominators at Lv 10-12
  const pool =
    difficulty === 9
      ? UNLIKE_FRACTION_SPECS.slice(0, 18)
      : UNLIKE_FRACTION_SPECS;
  const spec = pick(rng, pool);
  const correct = `${spec.ansNum}/${spec.ansDen}`;
  const convA = spec.aNum * (spec.ansDen / spec.aDen);
  const convB = spec.bNum * (spec.ansDen / spec.bDen);
  let unlikeHint: string;
  if (spec.aDen === spec.ansDen) {
    unlikeHint = `Samakan penyebut ke ${spec.ansDen}: ubah ${spec.bNum}/${spec.bDen} menjadi ${convB}/${spec.ansDen}, lalu hitung ${convA} ${spec.op} ${convB}!`;
  } else if (spec.bDen === spec.ansDen) {
    unlikeHint = `Samakan penyebut ke ${spec.ansDen}: ubah ${spec.aNum}/${spec.aDen} menjadi ${convA}/${spec.ansDen}, lalu hitung ${convA} ${spec.op} ${convB}!`;
  } else {
    unlikeHint = `Samakan penyebut ke ${spec.ansDen}: ${spec.aNum}/${spec.aDen} = ${convA}/${spec.ansDen} dan ${spec.bNum}/${spec.bDen} = ${convB}/${spec.ansDen}. Tinggal hitung ${convA} ${spec.op} ${convB}!`;
  }
  return {
    id: nextId(),
    topic: 'fraction',
    difficulty,
    prompt: `${spec.aNum}/${spec.aDen} ${spec.op} ${spec.bNum}/${spec.bDen} = ?`,
    subPrompt: 'Samakan penyebutnya terlebih dahulu!',
    choices: buildProperFractionChoices(rng, spec.ansNum, spec.ansDen),
    correctAnswer: correct,
    hint: unlikeHint,
    speechText: `Berapa hasil ${spec.aNum} per ${spec.aDen} ${spec.op === '+' ? 'ditambah' : 'dikurangi'} ${spec.bNum} per ${spec.bDen}?`,
  };
}

function genMixed(rng: RandomFn, difficulty: number): MathQuestion {
  if (difficulty === 8) {
    // Grade 4: intro order of operations (multiply before add)
    const a = randInt(rng, 4, 15);
    const b = randInt(rng, 2, 7);
    const c = randInt(rng, 2, 6);
    const ans = a + b * c;
    return {
      id: nextId(),
      topic: 'mixed',
      difficulty,
      prompt: `${a} + ${b} × ${c} = ?`,
      subPrompt: 'Ingat urutan operasi: perkalian dikerjakan lebih dulu!',
      choices: buildNumericChoices(rng, ans, { minVal: 1 }),
      correctAnswer: String(ans),
      hint: `Kerjakan ${b} × ${c} terlebih dahulu, lalu tambahkan ${a}.`,
      speechText: `Berapa hasil ${a} ditambah ${b} dikali ${c}? Ingat kerjakan perkalian lebih dulu.`,
    };
  }

  if (difficulty === 9) {
    // Grade 5 (CCSS 5.OA.A.1): parentheses with division or multiplication
    if (rng() < 0.5) {
      const a = randInt(rng, 10, 22);
      const b = randInt(rng, 3, 8);
      const c = randInt(rng, 2, 6);
      const ans = (a - b) * c;
      return {
        id: nextId(),
        topic: 'mixed',
        difficulty,
        prompt: `(${a} − ${b}) × ${c} = ?`,
        subPrompt: 'Kerjakan yang di dalam kurung dulu ya!',
        choices: buildNumericChoices(rng, ans, { step: c, minVal: 1 }),
        correctAnswer: String(ans),
        hint: `Hitung dulu hasil dalam kurung (${a} − ${b}), lalu kalikan dengan ${c}.`,
        speechText: `Berapa hasil dalam kurung ${a} dikurangi ${b}, lalu dikali ${c}?`,
      };
    }

    const divisor = pick(rng, [2, 3, 4, 5]);
    const quotient = randInt(rng, 3, 12);
    const total = divisor * quotient;
    const partA = randInt(rng, 4, total - 4);
    const partB = total - partA;
    return {
      id: nextId(),
      topic: 'mixed',
      difficulty,
      prompt: `(${partA} + ${partB}) ÷ ${divisor} = ?`,
      subPrompt: 'Kerjakan yang di dalam kurung dulu ya!',
      choices: buildNumericChoices(rng, quotient, { minVal: 1 }),
      correctAnswer: String(quotient),
      hint: `Jumlahkan dulu yang di dalam kurung (${partA} + ${partB}), lalu bagi dengan ${divisor}.`,
      speechText: `Berapa hasil dalam kurung ${partA} ditambah ${partB}, lalu dibagi ${divisor}?`,
    };
  }

  if (difficulty === 10) {
    // Grade 5-6 (Singapore P6 / CCSS 6.EE.B.7): 1-step linear equations & 2-step order of ops
    if (rng() < 0.55) {
      const mode = rng() < 0.5 ? 'mul' : 'add';
      if (mode === 'mul') {
        const coef = randInt(rng, 3, 9);
        const n = randInt(rng, 4, 12);
        const rhs = coef * n;
        return {
          id: nextId(),
          topic: 'mixed',
          difficulty,
          prompt: `${coef} × n = ${rhs}. Nilai n = ?`,
          subPrompt: 'Cari nilai angka misterius n!',
          choices: buildNumericChoices(rng, n, { minVal: 1 }),
          correctAnswer: String(n),
          hint: `Untuk mencari n, bagi ${rhs} dengan ${coef}.`,
          speechText: `${coef} dikali n sama dengan ${rhs}. Berapakah nilai n?`,
        };
      }

      const a = randInt(rng, 12, 38);
      const n = randInt(rng, 8, 35);
      const rhs = a + n;
      return {
        id: nextId(),
        topic: 'mixed',
        difficulty,
        prompt: `n + ${a} = ${rhs}. Nilai n = ?`,
        subPrompt: 'Cari nilai angka misterius n!',
        choices: buildNumericChoices(rng, n, { minVal: 1 }),
        correctAnswer: String(n),
        hint: `Untuk mencari n, kurangkan ${rhs} dengan ${a}.`,
        speechText: `n ditambah ${a} sama dengan ${rhs}. Berapakah nilai n?`,
      };
    }

    const b = randInt(rng, 3, 7);
    const c = randInt(rng, 2, 6);
    const prod = b * c;
    const a = prod + randInt(rng, 5, 25);
    const ans = a - prod;
    return {
      id: nextId(),
      topic: 'mixed',
      difficulty,
      prompt: `${a} − ${b} × ${c} = ?`,
      subPrompt: 'Kerjakan perkalian lebih dulu sebelum pengurangan!',
      choices: buildNumericChoices(rng, ans, { minVal: 1 }),
      correctAnswer: String(ans),
      hint: `Hitung ${b} × ${c} dulu, lalu kurangkan dari ${a}.`,
      speechText: `Berapa hasil ${a} dikurangi ${b} dikali ${c}?`,
    };
  }

  if (difficulty === 11) {
    // Grade 6 (UK Y6 / Cambridge S6 / Kurikulum Merdeka Kls 6): negative integers & 2-step algebra
    if (rng() < 0.65) {
      const mode = rng() < 0.5 ? 'neg_plus' : 'sub_neg';
      if (mode === 'neg_plus') {
        const neg = -randInt(rng, 4, 15);
        const add = randInt(rng, 5, 22);
        const ans = neg + add;
        return {
          id: nextId(),
          topic: 'mixed',
          difficulty,
          prompt: `(${neg}) + ${add} = ?`,
          subPrompt: 'Operasi bilangan bulat positif dan negatif',
          choices: buildNumericChoices(rng, ans, { allowNegative: true }),
          correctAnswer: String(ans),
          hint: `Bayangkan suhu mulai dari ${neg}° lalu naik ${add}° ke arah positif.`,
          speechText: `Berapa hasil negatif ${Math.abs(neg)} ditambah ${add}?`,
        };
      }

      const a = randInt(rng, 5, 16);
      const b = randInt(rng, a + 2, a + 14);
      const ans = a - b;
      return {
        id: nextId(),
        topic: 'mixed',
        difficulty,
        prompt: `${a} − ${b} = ?`,
        subPrompt: 'Hasil berupa bilangan negatif',
        choices: buildNumericChoices(rng, ans, { allowNegative: true }),
        correctAnswer: String(ans),
        hint: `Cari selisih ${b} dan ${a}, lalu beri tanda negatif karena pengurangnya lebih besar.`,
        speechText: `Berapa hasil ${a} dikurangi ${b}?`,
      };
    }

    // 2-step equation: a × n + b = rhs
    const coef = randInt(rng, 2, 6);
    const n = randInt(rng, 3, 10);
    const add = randInt(rng, 4, 15);
    const rhs = coef * n + add;
    return {
      id: nextId(),
      topic: 'mixed',
      difficulty,
      prompt: `${coef} × n + ${add} = ${rhs}. Nilai n = ?`,
      subPrompt: 'Cari nilai n secara bertahap!',
      choices: buildNumericChoices(rng, n, { minVal: 1 }),
      correctAnswer: String(n),
      hint: `Kurangkan ${rhs} dengan ${add} dulu, lalu bagi hasilnya dengan ${coef}.`,
      speechText: `${coef} dikali n ditambah ${add} sama dengan ${rhs}. Berapakah nilai n?`,
    };
  }

  // Level 12: squares + operation or negative integer + multiplication
  if (rng() < 0.35) {
    const neg = -randInt(rng, 5, 14);
    const b = randInt(rng, 3, 6);
    const c = randInt(rng, 2, 5);
    const ans = neg + b * c;
    return {
      id: nextId(),
      topic: 'mixed',
      difficulty,
      prompt: `(${neg}) + ${b} × ${c} = ?`,
      subPrompt: 'Kerjakan perkalian dulu, lalu jumlahkan dengan bilangan negatif',
      choices: buildNumericChoices(rng, ans, { allowNegative: true }),
      correctAnswer: String(ans),
      hint: `Hitung ${b} × ${c} terlebih dahulu, lalu tambahkan dengan (${neg}).`,
      speechText: `Berapa hasil negatif ${Math.abs(neg)} ditambah ${b} dikali ${c}?`,
    };
  }

  const base = randInt(rng, 4, 12);
  const extra = randInt(rng, 8, 30);
  const isAdd = rng() < 0.65;
  const sq = base * base;
  const ans = isAdd ? sq + extra : sq - extra;
  const op = isAdd ? '+' : '−';
  return {
    id: nextId(),
    topic: 'mixed',
    difficulty,
    prompt: `${base}² ${op} ${extra} = ?`,
    subPrompt: 'Ingat: bilangan pangkat dua dikalikan dengan dirinya sendiri',
    choices: buildNumericChoices(rng, ans, { allowNegative: true }),
    correctAnswer: String(ans),
    hint: `Hitung ${base} × ${base} terlebih dahulu, lalu ${isAdd ? 'tambahkan' : 'kurangkan'} ${extra}.`,
    speechText: `Berapa hasil ${base} kuadrat ${isAdd ? 'ditambah' : 'dikurangi'} ${extra}?`,
  };
}

interface EquivalenceSpec {
  fraction: string;
  decimal: string;
  percent: string;
}

const FRAC_DEC_PCT_TABLE: readonly EquivalenceSpec[] = [
  { fraction: '1/2', decimal: '0,5', percent: '50%' },
  { fraction: '1/4', decimal: '0,25', percent: '25%' },
  { fraction: '3/4', decimal: '0,75', percent: '75%' },
  { fraction: '1/5', decimal: '0,2', percent: '20%' },
  { fraction: '2/5', decimal: '0,4', percent: '40%' },
  { fraction: '3/5', decimal: '0,6', percent: '60%' },
  { fraction: '4/5', decimal: '0,8', percent: '80%' },
  { fraction: '1/10', decimal: '0,1', percent: '10%' },
  { fraction: '3/10', decimal: '0,3', percent: '30%' },
  { fraction: '7/10', decimal: '0,7', percent: '70%' },
];

function buildBenchmarkPercentHint(percent: number, base: number): string {
  switch (percent) {
    case 50:
      return `50% artinya setengah. Cukup bagi ${base} dengan 2.`;
    case 25:
      return `25% artinya seperempat. Cukup bagi ${base} dengan 4.`;
    case 10:
      return `10% artinya sepersepuluh. Cukup bagi ${base} dengan 10.`;
    case 20:
      return `Cari 10% dari ${base} dulu (bagi 10), lalu kalikan hasilnya dengan 2.`;
    case 30:
      return `Cari 10% dari ${base} dulu (bagi 10), lalu kalikan hasilnya dengan 3.`;
    case 75:
      return `75% adalah 3/4. Bagi ${base} dengan 4 dulu (25%), lalu kalikan 3.`;
    case 15:
      return `Cari 10% dari ${base} (bagi 10), lalu tambahkan setengahnya (5%).`;
    default:
      return `${percent}% = ${percent}/100. Hitung (${percent} × ${base}) ÷ 100.`;
  }
}

function genPercentDecimal(rng: RandomFn, difficulty: number): MathQuestion {
  if (difficulty <= 9) {
    // Grade 5: decimal +/- (1 d.p.) AND clean decimal multiplication (x0,5 / x1,5 / x2,5 / x10)
    if (rng() < 0.38) {
      const decFactor = pick(rng, [0.5, 1.5, 2.5]);
      const whole = pick(rng, [4, 6, 8, 10, 12]);
      const ans = Math.round(decFactor * whole);
      const wholePart = Math.floor(decFactor);
      return {
        id: nextId(),
        topic: 'percent_decimal',
        difficulty,
        prompt: `${formatDecimalId(decFactor)} × ${whole} = ?`,
        subPrompt: 'Perkalian bilangan desimal',
        choices: buildNumericChoices(rng, ans, { minVal: 1 }),
        correctAnswer: String(ans),
        hint:
          decFactor === 0.5
            ? `0,5 artinya setengah. Cukup bagi ${whole} dengan 2!`
            : `Pecah ${formatDecimalId(decFactor)} = ${wholePart} + 0,5. Hitung (${wholePart} × ${whole}) = ${wholePart * whole}, lalu tambah setengah dari ${whole}!`,
        speechText: `Berapa hasil ${formatDecimalId(decFactor)} dikali ${whole}?`,
      };
    }

    const aTenths = randInt(rng, 12, 68);
    const bTenths = randInt(rng, 5, 35);
    const isAdd = rng() < 0.6;
    const ansTenths = isAdd ? aTenths + bTenths : Math.max(2, aTenths - bTenths);
    const leftInt = isAdd ? aTenths : ansTenths + bTenths;
    const rightInt = bTenths;
    const leftVal = leftInt / 10;
    const rightVal = rightInt / 10;
    const ans = ansTenths / 10;
    const op = isAdd ? '+' : '−';

    return {
      id: nextId(),
      topic: 'percent_decimal',
      difficulty,
      prompt: `${formatDecimalId(leftVal)} ${op} ${formatDecimalId(rightVal)} = ?`,
      subPrompt: 'Sejajarkan tanda koma saat menghitung desimal',
      choices: buildNumericChoices(rng, ans, {
        step: 0.1,
        minVal: 0.1,
        format: formatDecimalId,
      }),
      correctAnswer: formatDecimalId(ans),
      hint: `Trik lepas koma: hitung dulu seperti bilangan bulat (${leftInt} ${op} ${rightInt}), lalu pasang kembali 1 angka di belakang koma!`,
      speechText: `Berapa hasil ${formatDecimalId(leftVal)} ${isAdd ? 'ditambah' : 'dikurangi'} ${formatDecimalId(rightVal)}?`,
    };
  }

  // Level 10: mix of Fraction/Decimal <-> Percent conversions & clean percentage of a number
  if (difficulty === 10 && rng() < 0.45) {
    const target = pick(rng, FRAC_DEC_PCT_TABLE);
    const askFromFraction = rng() < 0.55;
    const distractorPool = shuffle(
      rng,
      FRAC_DEC_PCT_TABLE.filter((item) => item.percent !== target.percent).map((i) => i.percent)
    ).slice(0, 3);
    const choices = shuffle(rng, [target.percent, ...distractorPool]);

    const [fNum, fDen] = target.fraction.split('/').map(Number);
    const perUnitPct = Math.round(100 / fDen);
    return {
      id: nextId(),
      topic: 'percent_decimal',
      difficulty,
      prompt: askFromFraction
        ? `Pecahan ${target.fraction} dalam persen adalah ...`
        : `Desimal ${target.decimal} dalam persen adalah ...`,
      subPrompt: 'Konversi pecahan, desimal, dan persen',
      choices,
      correctAnswer: target.percent,
      hint: askFromFraction
        ? fNum === 1
          ? `Cukup bagi 100% dengan penyebutnya: 100% ÷ ${fDen}!`
          : `100% ÷ ${fDen} = ${perUnitPct}%, lalu kalikan dengan pembilang ${fNum} (${fNum} × ${perUnitPct}%)!`
        : `Geser koma 2 langkah ke kanan (${target.decimal} × 100) untuk mengubah ke persen!`,
      speechText: askFromFraction
        ? `Berapa persen nilai dari pecahan ${target.fraction}?`
        : `Berapa persen nilai dari desimal ${target.decimal}?`,
    };
  }

  // Level 10-12: clean integer percentages
  const percentPool = difficulty === 10 ? [10, 20, 25, 50] : [10, 15, 20, 25, 30, 50, 75];
  const percent = pick(rng, percentPool);
  const unit = percent === 15 ? 20 : percent === 25 || percent === 75 ? 4 : 10;
  const mult = randInt(rng, 2, difficulty >= 12 ? 12 : 8);
  const base = unit * mult * (unit === 4 ? 5 : 2);
  const ans = Math.round((percent * base) / 100);

  return {
    id: nextId(),
    topic: 'percent_decimal',
    difficulty,
    prompt: `${percent}% dari ${base} = ?`,
    subPrompt: 'Hitung persentase energi bahan bakar pesawat',
    choices: buildNumericChoices(rng, ans, { step: Math.max(1, Math.round(ans * 0.1)), minVal: 1 }),
    correctAnswer: String(ans),
    hint: buildBenchmarkPercentHint(percent, base),
    speechText: `Berapa ${percent} persen dari ${base}?`,
  };
}

function genWordProblem(rng: RandomFn, difficulty: number): MathQuestion {
  // Grade 1-2 (CCSS 1.OA.A.1 / 2.OA.A.1, Singapore P1-P2): 1-step contextual word problems
  if (difficulty === 3) {
    const isAdd = rng() < 0.55;
    if (isAdd) {
      const a = randInt(rng, 4, 11);
      const b = randInt(rng, 2, 8);
      const ans = a + b;
      return {
        id: nextId(),
        topic: 'word_problem',
        difficulty,
        prompt: `Pesawat mengumpulkan ${a} bintang emas lalu menemukan ${b} bintang lagi. Berapa semua bintangnya?`,
        choices: buildNumericChoices(rng, ans, { minVal: 1 }),
        correctAnswer: String(ans),
        hint: `Jumlahkan ${a} + ${b}. ${buildAdditionWithin20Hint(a, b)}`,
        speechText: `Pesawat mengumpulkan ${a} bintang emas lalu menemukan ${b} bintang lagi. Berapa semua bintangnya?`,
      };
    }

    const a = randInt(rng, 9, 18);
    const b = randInt(rng, 2, Math.min(7, a - 2));
    const ans = a - b;
    return {
      id: nextId(),
      topic: 'word_problem',
      difficulty,
      prompt: `Di hanggar ada ${a} roket. Sebanyak ${b} roket sudah dipakai terbang. Berapa sisa roket di hanggar?`,
      choices: buildNumericChoices(rng, ans, { minVal: 0 }),
      correctAnswer: String(ans),
      hint: `Hitung ${a} − ${b}. ${buildSubtractionWithin20Hint(a, b)}`,
      speechText: `Di hanggar ada ${a} roket. Sebanyak ${b} roket sudah dipakai terbang. Berapa sisa roket di hanggar?`,
    };
  }

  if (difficulty <= 5) {
    // Grade 2: 1-step word problem within 100 or equal groups (x2, x5, x10)
    if (difficulty === 5 && rng() < 0.45) {
      const bags = randInt(rng, 3, 7);
      const perBag = pick(rng, [2, 5, 10]);
      const ans = bags * perBag;
      return {
        id: nextId(),
        topic: 'word_problem',
        difficulty,
        prompt: `Ada ${bags} kotak baterai, tiap kotak berisi ${perBag} baterai. Berapa total baterai semuanya?`,
        choices: buildNumericChoices(rng, ans, { minVal: 2, step: perBag === 10 ? 5 : 1 }),
        correctAnswer: String(ans),
        hint: `Hitung ${bags} × ${perBag}. ${buildBasicMultiplicationHint(bags, perBag)}`,
        speechText: `Ada ${bags} kotak baterai, tiap kotak berisi ${perBag} baterai. Berapa total baterai semuanya?`,
      };
    }

    const isAdd = rng() < 0.5;
    if (isAdd) {
      const a =
        difficulty === 4 ? randInt(rng, 1, 5) * 10 + randInt(rng, 1, 5) : randInt(rng, 15, 45);
      const b =
        difficulty === 4
          ? randInt(rng, 1, 3) * 10 + randInt(rng, 1, 9 - (a % 10))
          : randInt(rng, 10, 32);
      const ans = a + b;
      return {
        id: nextId(),
        topic: 'word_problem',
        difficulty,
        prompt: `Pada misi pagi terkumpul ${a} bintang, lalu misi siang ${b} bintang. Berapa jumlah bintang hari ini?`,
        choices: buildNumericChoices(rng, ans, { minVal: 10 }),
        correctAnswer: String(ans),
        hint: `Hitung ${a} + ${b}. ${buildCompensationAddHint(a, b)}`,
        speechText: `Pada misi pagi terkumpul ${a} bintang, lalu misi siang ${b} bintang. Berapa jumlah bintang hari ini?`,
      };
    }

    let a: number;
    let b: number;
    if (difficulty === 4) {
      // Match Lv 4 no-borrowing subtraction progression
      const aTens = randInt(rng, 3, 8);
      const bTens = randInt(rng, 1, aTens - 1);
      const aOnes = randInt(rng, 3, 9);
      const bOnes = randInt(rng, 1, aOnes);
      a = aTens * 10 + aOnes;
      b = bTens * 10 + bOnes;
    } else {
      a = randInt(rng, 35, 85);
      b = randInt(rng, 12, a - 10);
    }
    const ans = a - b;
    const subStepHint =
      a % 10 >= b % 10
        ? `Kurangkan puluhannya (${Math.floor(a / 10) * 10} − ${Math.floor(b / 10) * 10}) dan satuannya (${a % 10} − ${b % 10}).`
        : buildCompensationSubHint(a, b);
    return {
      id: nextId(),
      topic: 'word_problem',
      difficulty,
      prompt: `Tangki pesawat terisi ${a} liter bahan bakar. Setelah terbang terpakai ${b} liter. Berapa sisanya?`,
      choices: buildNumericChoices(rng, ans, { minVal: 1 }),
      correctAnswer: String(ans),
      hint: `Hitung ${a} − ${b}. ${subStepHint}`,
      speechText: `Tangki pesawat terisi ${a} liter bahan bakar. Setelah terbang terpakai ${b} liter. Berapa sisanya?`,
    };
  }

  if (difficulty <= 8) {
    // Grade 3-4: 2-step contextual word problem
    const crates = randInt(rng, 3, 8);
    const perCrate = randInt(rng, 4, 9);
    const bonus = randInt(rng, 2, 10);
    const ans = crates * perCrate + bonus;
    return {
      id: nextId(),
      topic: 'word_problem',
      difficulty,
      prompt: `Ada ${crates} peti amunisi, tiap peti berisi ${perCrate} roket, ditambah ${bonus} roket cadangan. Berapa total roket?`,
      choices: buildNumericChoices(rng, ans, { minVal: 5 }),
      correctAnswer: String(ans),
      hint: `Kalikan dulu ${crates} × ${perCrate}, lalu tambahkan ${bonus}.`,
      speechText: `Ada ${crates} peti amunisi, setiap peti berisi ${perCrate} roket, ditambah ${bonus} roket cadangan. Berapa total roket?`,
    };
  }

  if (difficulty <= 10) {
    // Grade 5: Distance = Speed x Time
    const speed = pick(rng, [40, 50, 60, 80, 90]);
    const minutes = randInt(rng, 3, 7);
    const ans = speed * minutes;
    return {
      id: nextId(),
      topic: 'word_problem',
      difficulty,
      prompt: `Pesawat melaju ${speed} km tiap menit. Berapa jarak yang ditempuh dalam ${minutes} menit?`,
      choices: buildNumericChoices(rng, ans, { step: 20, minVal: 20, format: (n) => `${n} km` }),
      correctAnswer: `${ans} km`,
      hint: `Jarak = Kecepatan × Waktu = ${speed} × ${minutes}.`,
      speechText: `Pesawat melaju ${speed} kilometer tiap menit. Berapa jarak yang ditempuh dalam ${minutes} menit?`,
    };
  }

  // Level 11-12 (Grade 6): KPK (LCM), FPB (GCD), and Mean / Rata-rata
  const roll = rng();
  if (roll < 0.34) {
    // Mean / Rata-rata (Singapore P5-6, CCSS 6.SP, UK Y6)
    const mean = randInt(rng, 6, 16);
    const offset = randInt(rng, 2, 4);
    const s1 = mean - offset;
    const s2 = mean;
    const s3 = mean + offset;
    const scores = shuffle(rng, [s1, s2, s3]);
    return {
      id: nextId(),
      topic: 'word_problem',
      difficulty,
      prompt: `Skor 3 misi pilot adalah ${scores[0]}, ${scores[1]}, dan ${scores[2]}. Berapa rata-rata skornya?`,
      subPrompt: 'Rata-rata = jumlah semua nilai ÷ banyak data',
      choices: buildNumericChoices(rng, mean, { minVal: 1 }),
      correctAnswer: String(mean),
      hint: `Jumlahkan ${scores[0]} + ${scores[1]} + ${scores[2]}, lalu bagi dengan 3.`,
      speechText: `Skor 3 misi pilot adalah ${scores[0]}, ${scores[1]}, dan ${scores[2]}. Berapa rata-rata skornya?`,
    };
  }

  if (roll < 0.67) {
    // FPB (GCD) contextual sharing problem
    const gcdPairs: ReadonlyArray<[number, number, number]> = [
      [12, 18, 6],
      [16, 24, 8],
      [15, 25, 5],
      [18, 27, 9],
      [14, 21, 7],
      [20, 30, 10],
    ];
    const [a, b, gcd] = pick(rng, gcdPairs);
    return {
      id: nextId(),
      topic: 'word_problem',
      difficulty,
      prompt: `Ada ${a} bintang dan ${b} roket yang akan dibagi rata ke kotak sebanyak mungkin. Berapa paling banyak kotak yang bisa diisi?`,
      subPrompt: 'Cari Faktor Persekutuan Terbesar (FPB)',
      choices: buildNumericChoices(rng, gcd, { minVal: 2, format: (n) => `${n} kotak` }),
      correctAnswer: `${gcd} kotak`,
      hint: `Cari angka terbesar yang bisa membagi habis ${a} dan ${b} sekaligus.`,
      speechText: `Ada ${a} bintang dan ${b} roket yang akan dibagi rata ke kotak sebanyak mungkin. Berapa paling banyak kotak yang bisa diisi?`,
    };
  }

  // KPK (LCM) contextual beacon problem
  const lcmPairs: ReadonlyArray<[number, number, number]> = [
    [3, 4, 12],
    [4, 6, 12],
    [3, 5, 15],
    [4, 5, 20],
    [6, 8, 24],
    [5, 6, 30],
  ];
  const [a, b, lcm] = pick(rng, lcmPairs);
  return {
    id: nextId(),
    topic: 'word_problem',
    difficulty,
    prompt: `Radar A menyala tiap ${a} detik dan Radar B tiap ${b} detik. Jika menyala bersama sekarang, berapa detik lagi keduanya menyala bersama lagi?`,
    subPrompt: 'Cari Kelipatan Persekutuan Terkecil (KPK)',
    choices: buildNumericChoices(rng, lcm, { step: 2, minVal: Math.max(a, b), format: (n) => `${n} detik` }),
    correctAnswer: `${lcm} detik`,
    hint: `Cari kelipatan yang sama dari ${a} dan ${b} yang paling kecil.`,
    speechText: `Radar A menyala tiap ${a} detik dan Radar B tiap ${b} detik. Berapa detik lagi keduanya menyala bersama lagi?`,
  };
}

export function generateQuestion(
  difficulty: number,
  preferredTopic?: MathTopic,
  rng: RandomFn = Math.random
): MathQuestion {
  const lvl = Math.max(1, Math.min(12, Math.round(difficulty)));
  const availableTopics = getTopicsForDifficulty(lvl);
  const topic =
    preferredTopic && availableTopics.includes(preferredTopic)
      ? preferredTopic
      : pick(rng, availableTopics);

  switch (topic) {
    case 'counting':
      return genCounting(rng, lvl);
    case 'compare':
      return genCompare(rng, lvl);
    case 'addition':
      return genAddition(rng, lvl);
    case 'subtraction':
      return genSubtraction(rng, lvl);
    case 'multiplication':
      return genMultiplication(rng, lvl);
    case 'division':
      return genDivision(rng, lvl);
    case 'fraction':
      return genFraction(rng, lvl);
    case 'mixed':
      return genMixed(rng, lvl);
    case 'percent_decimal':
      return genPercentDecimal(rng, lvl);
    case 'word_problem':
      return genWordProblem(rng, lvl);
  }
}
