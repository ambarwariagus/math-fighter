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
    format?: (n: number) => string;
  } = {}
): string[] {
  const count = options.count ?? 4;
  const allowNegative = options.allowNegative ?? false;
  const step = options.step ?? 1;
  const minVal = options.minVal ?? (allowNegative ? -9999 : 0);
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
    if (candidate >= minVal && !values.has(candidate)) {
      values.add(candidate);
    }
  }

  let fallback = step;
  while (values.size < count) {
    const up = Math.round((correct + fallback) * 100) / 100;
    if (!values.has(up)) {
      values.add(up);
    } else {
      const down = Math.round((correct - fallback) * 100) / 100;
      if (down >= minVal && !values.has(down)) {
        values.add(down);
      }
    }
    fallback += step;
  }

  return shuffle(
    rng,
    Array.from(values).map((v) => format(v))
  );
}

export function getTopicsForDifficulty(difficulty: number): MathTopic[] {
  const lvl = Math.max(1, Math.min(12, Math.round(difficulty)));
  switch (lvl) {
    case 1:
      return ['counting', 'compare', 'addition'];
    case 2:
      return ['counting', 'compare', 'addition', 'subtraction'];
    case 3:
      return ['addition', 'subtraction', 'compare'];
    case 4:
      return ['addition', 'subtraction', 'multiplication'];
    case 5:
      return ['addition', 'subtraction', 'multiplication', 'division'];
    case 6:
      return ['multiplication', 'division', 'fraction', 'addition'];
    case 7:
      return ['multiplication', 'division', 'fraction', 'word_problem'];
    case 8:
      return ['addition', 'subtraction', 'multiplication', 'mixed', 'fraction'];
    case 9:
      return ['mixed', 'percent_decimal', 'word_problem', 'division'];
    case 10:
      return ['percent_decimal', 'mixed', 'multiplication', 'division'];
    case 11:
      return ['mixed', 'percent_decimal', 'word_problem'];
    case 12:
    default:
      return ['mixed', 'percent_decimal', 'word_problem'];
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
    subPrompt: 'Hitung pelan-pelan satu per satu ya!',
    visualAid: { kind: 'count_items', item, count },
    choices,
    correctAnswer: String(count),
    hint: `Tunjuk tiap ${itemName} sambil berhitung mulai dari 1 sampai habis.`,
    speechText: `Ada berapa ${itemName} di gambar? Hitung satu per satu ya!`,
  };
}

function genCompare(rng: RandomFn, difficulty: number): MathQuestion {
  if (difficulty <= 2) {
    const item = pick(rng, ['star', 'apple'] as const);
    const itemName = ITEM_NAMES_ID[item];
    const left = randInt(rng, 1, 7);
    let right = randInt(rng, 1, 7);
    if (right === left) {
      right = (left % 7) + 1;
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
      subPrompt: `Bandingkan kelompok kiri dan kanan`,
      visualAid: { kind: 'compare_groups', item, left, right },
      choices,
      correctAnswer,
      hint: `Kelompok kiri ada ${left} ${itemName}, kelompok kanan ada ${right} ${itemName}.`,
      speechText: askBigger
        ? `Mana yang lebih banyak? ${left} ${itemName} atau ${right} ${itemName}?`
        : `Mana yang lebih sedikit? ${left} ${itemName} atau ${right} ${itemName}?`,
    };
  }

  // Level 3+: compare two numbers with <, >, =
  const a = randInt(rng, 10, 85);
  const sameChance = rng() < 0.2;
  const b = sameChance ? a : randInt(rng, 10, 85);
  const symbol = a > b ? '>' : a < b ? '<' : '=';

  return {
    id: nextId(),
    topic: 'compare',
    difficulty,
    prompt: `${a}  ___  ${b}`,
    subPrompt: 'Pilih tanda perbandingan yang tepat!',
    choices: ['<', '=', '>'],
    correctAnswer: symbol,
    hint:
      symbol === '>'
        ? `${a} lebih besar dari ${b}, jadi mulut tanda terbuka ke angka lebih besar (${a} > ${b}).`
        : symbol === '<'
          ? `${a} lebih kecil dari ${b}, jadi mulut tanda terbuka ke ${b} (${a} < ${b}).`
          : `${a} dan ${b} nilainya sama persis (=).`,
    speechText: `Pilih tanda yang tepat antara ${a} dan ${b}. Lebih kecil, sama dengan, atau lebih besar?`,
  };
}

function genAddition(rng: RandomFn, difficulty: number): MathQuestion {
  if (difficulty <= 2) {
    const maxA = difficulty === 1 ? 4 : 6;
    const maxB = difficulty === 1 ? 3 : 4;
    const a = randInt(rng, 1, maxA);
    const b = randInt(rng, 1, maxB);
    const ans = a + b;
    const item = pick(rng, VISUAL_ITEMS);

    return {
      id: nextId(),
      topic: 'addition',
      difficulty,
      prompt: `${a} + ${b} = ?`,
      subPrompt: 'Gabungkan semua gambar untuk menemukan jumlahnya!',
      visualAid: { kind: 'combine_items', item, left: a, right: b, operator: '+' },
      choices: buildNumericChoices(rng, ans, { count: difficulty === 1 ? 3 : 4, minVal: 1 }),
      correctAnswer: String(ans),
      hint: `Mulai dari ${a}, lalu hitung maju sebanyak ${b} langkah.`,
      speechText: `Berapa hasil ${a} ditambah ${b}?`,
    };
  }

  if (difficulty === 3) {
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
      hint: `Simpan ${a} di kepala, lalu hitung maju ${b} jari.`,
      speechText: `Berapa hasil ${a} ditambah ${b}?`,
    };
  }

  if (difficulty <= 5) {
    const a = randInt(rng, 12, difficulty === 4 ? 48 : 65);
    const b = randInt(rng, 6, difficulty === 4 ? 29 : 34);
    const ans = a + b;
    return {
      id: nextId(),
      topic: 'addition',
      difficulty,
      prompt: `${a} + ${b} = ?`,
      choices: buildNumericChoices(rng, ans, { minVal: 5 }),
      correctAnswer: String(ans),
      hint: `Jumlahkan satuannya (${a % 10} + ${b % 10}), lalu jumlahkan puluhannya.`,
      speechText: `Berapa hasil ${a} ditambah ${b}?`,
    };
  }

  if (difficulty === 6) {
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
      hint: `Susun ke bawah: ratusan + ratusan, puluhan + puluhan, satuan + satuan.`,
      speechText: `Berapa hasil ${a} ditambah ${b}?`,
    };
  }

  // Level 8+ ribuan
  const a = randInt(rng, 110, 450) * 10;
  const b = randInt(rng, 35, 280) * 10;
  const ans = a + b;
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
    hint: `Jumlahkan ratusan dan ribuannya secara bertahap.`,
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
      subPrompt: 'Hitung sisa gambar yang tidak dicoret!',
      visualAid: { kind: 'combine_items', item, left: a, right: b, operator: '-' },
      choices: buildNumericChoices(rng, ans, { count: 4, minVal: 0 }),
      correctAnswer: String(ans),
      hint: `Ada ${a} gambar, lalu ${b} diambil. Hitung sisanya ya!`,
      speechText: `Berapa hasil ${a} dikurangi ${b}?`,
    };
  }

  if (difficulty === 3) {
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
      hint: `Hitung mundur ${b} langkah dari ${a}.`,
      speechText: `Berapa hasil ${a} dikurangi ${b}?`,
    };
  }

  if (difficulty <= 5) {
    const a = randInt(rng, 25, 95);
    const b = randInt(rng, 7, a - 5);
    const ans = a - b;
    return {
      id: nextId(),
      topic: 'subtraction',
      difficulty,
      prompt: `${a} − ${b} = ?`,
      choices: buildNumericChoices(rng, ans, { minVal: 0 }),
      correctAnswer: String(ans),
      hint: `Kurangkan puluhannya dulu, lalu kurangkan satuannya (pinjam 10 jika perlu).`,
      speechText: `Berapa hasil ${a} dikurangi ${b}?`,
    };
  }

  // Level 8+
  const a = randInt(rng, 120, 480) * 10;
  const b = randInt(rng, 25, Math.floor(a / 10) - 20) * 10;
  const ans = a - b;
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
    hint: `Kurangkan dari belakang (satuan, puluhan, ratusan, lalu ribuan).`,
    speechText: `Berapa hasil ${a} dikurangi ${b}?`,
  };
}

function genMultiplication(rng: RandomFn, difficulty: number): MathQuestion {
  if (difficulty <= 4) {
    const a = pick(rng, [2, 3, 5]);
    const b = randInt(rng, 2, 5);
    const ans = a * b;
    const item = pick(rng, ['star', 'rocket'] as const);
    return {
      id: nextId(),
      topic: 'multiplication',
      difficulty,
      prompt: `${a} × ${b} = ?`,
      subPrompt: `${a} baris, setiap baris ada ${b} ${ITEM_NAMES_ID[item]}`,
      visualAid: { kind: 'groups_grid', rows: a, cols: b, item },
      choices: buildNumericChoices(rng, ans, { minVal: 2 }),
      correctAnswer: String(ans),
      hint: `${a} × ${b} sama dengan menjumlahkan angka ${b} sebanyak ${a} kali.`,
      speechText: `Berapa hasil ${a} dikali ${b}?`,
    };
  }

  if (difficulty <= 6) {
    const maxFactor = difficulty === 5 ? 6 : 9;
    const a = randInt(rng, 2, maxFactor);
    const b = randInt(rng, 2, maxFactor);
    const ans = a * b;
    return {
      id: nextId(),
      topic: 'multiplication',
      difficulty,
      prompt: `${a} × ${b} = ?`,
      choices: buildNumericChoices(rng, ans, { minVal: 2 }),
      correctAnswer: String(ans),
      hint: `Ingat tabel perkalian ${a}, atau tambahkan ${a} berulang sebanyak ${b} kali.`,
      speechText: `Berapa hasil ${a} dikali ${b}?`,
    };
  }

  if (difficulty <= 8) {
    const a = randInt(rng, 11, difficulty === 7 ? 19 : 28);
    const b = randInt(rng, 3, difficulty === 7 ? 6 : 9);
    const ans = a * b;
    const tens = Math.floor(a / 10) * 10;
    const ones = a % 10;
    return {
      id: nextId(),
      topic: 'multiplication',
      difficulty,
      prompt: `${a} × ${b} = ?`,
      choices: buildNumericChoices(rng, ans, { step: b, minVal: 10 }),
      correctAnswer: String(ans),
      hint: `Pecah menjadi (${tens} × ${b}) + (${ones} × ${b}) = ${tens * b} + ${ones * b}.`,
      speechText: `Berapa hasil ${a} dikali ${b}?`,
    };
  }

  // Level 10+
  const a = randInt(rng, 12, 26);
  const b = randInt(rng, 11, 18);
  const ans = a * b;
  return {
    id: nextId(),
    topic: 'multiplication',
    difficulty,
    prompt: `${a} × ${b} = ?`,
    choices: buildNumericChoices(rng, ans, { step: 5, minVal: 50 }),
    correctAnswer: String(ans),
    hint: `Hitung (${a} × 10) + (${a} × ${b - 10}) = ${a * 10} + ${a * (b - 10)}.`,
    speechText: `Berapa hasil ${a} dikali ${b}?`,
  };
}

function genDivision(rng: RandomFn, difficulty: number): MathQuestion {
  let divisor: number;
  let quotient: number;

  if (difficulty <= 5) {
    divisor = pick(rng, [2, 3, 4, 5]);
    quotient = randInt(rng, 2, 6);
  } else if (difficulty <= 7) {
    divisor = randInt(rng, 3, 9);
    quotient = randInt(rng, 3, difficulty === 6 ? 9 : 14);
  } else {
    divisor = randInt(rng, 6, 15);
    quotient = randInt(rng, 8, 22);
  }

  const dividend = divisor * quotient;
  return {
    id: nextId(),
    topic: 'division',
    difficulty,
    prompt: `${dividend} ÷ ${divisor} = ?`,
    choices: buildNumericChoices(rng, quotient, { minVal: 1 }),
    correctAnswer: String(quotient),
    hint: `Pikirkan kebalikannya: ${divisor} × berapa supaya hasilnya ${dividend}?`,
    speechText: `Berapa hasil ${dividend} dibagi ${divisor}?`,
  };
}

function genFraction(rng: RandomFn, difficulty: number): MathQuestion {
  if (difficulty <= 6) {
    const denoms = [2, 3, 4, 5, 6];
    const denominator = pick(rng, denoms);
    const numerator = randInt(rng, 1, denominator - 1);
    const correct = `${numerator}/${denominator}`;

    const candidateSet = new Set<string>([correct]);
    const candidates: string[] = [];
    for (let n = 1; n < denominator; n += 1) {
      candidates.push(`${n}/${denominator}`);
    }
    candidates.push(
      `${numerator}/${denominator + 1}`,
      `${numerator}/${denominator + 2}`,
      '1/2',
      '1/3',
      '1/4',
      '2/3',
      '3/4',
      '2/5'
    );

    for (const c of shuffle(rng, candidates)) {
      if (candidateSet.size >= 4) break;
      candidateSet.add(c);
    }

    return {
      id: nextId(),
      topic: 'fraction',
      difficulty,
      prompt: 'Berapa pecahan bagian yang berwarna?',
      subPrompt: 'Pembilang = bagian berwarna, Penyebut = total semua kotak',
      visualAid: { kind: 'fraction_bar', numerator, denominator },
      choices: shuffle(rng, Array.from(candidateSet)),
      correctAnswer: correct,
      hint: `Ada ${numerator} bagian berwarna dari total ${denominator} bagian sama besar.`,
      speechText: `Berapa pecahan bagian yang berwarna dari gambar tersebut?`,
    };
  }

  // Level 7-8: addition/subtraction of same-denominator fractions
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

function genMixed(rng: RandomFn, difficulty: number): MathQuestion {
  if (difficulty === 8) {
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
      hint: `Kerjakan ${b} × ${c} = ${b * c} terlebih dahulu, lalu tambahkan ${a}.`,
      speechText: `Berapa hasil ${a} ditambah ${b} dikali ${c}? Ingat kerjakan perkalian lebih dulu.`,
    };
  }

  if (difficulty === 9) {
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
      hint: `Hitung (${partA} + ${partB}) = ${total}, lalu bagi dengan ${divisor}.`,
      speechText: `Berapa hasil dalam kurung ${partA} ditambah ${partB}, lalu dibagi ${divisor}?`,
    };
  }

  if (difficulty === 10) {
    // Simple negative integer operation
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
      subPrompt: 'Hasil bisa berupa bilangan negatif',
      choices: buildNumericChoices(rng, ans, { allowNegative: true }),
      correctAnswer: String(ans),
      hint: `Selisih ${b} dan ${a} adalah ${b - a}, dan karena ${b} lebih besar maka hasilnya negatif.`,
      speechText: `Berapa hasil ${a} dikurangi ${b}?`,
    };
  }

  if (difficulty === 11) {
    const a = randInt(rng, 10, 24);
    const b = randInt(rng, 3, 9);
    const c = randInt(rng, 2, 6);
    const ans = (a - b) * c;
    return {
      id: nextId(),
      topic: 'mixed',
      difficulty,
      prompt: `(${a} − ${b}) × ${c} = ?`,
      choices: buildNumericChoices(rng, ans, { step: c, minVal: 1 }),
      correctAnswer: String(ans),
      hint: `Hitung dalam kurung: ${a} − ${b} = ${a - b}, lalu kalikan ${c}.`,
      speechText: `Berapa hasil dalam kurung ${a} dikurangi ${b}, lalu dikali ${c}?`,
    };
  }

  // Level 12: square + operation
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
    hint: `${base}² = ${base} × ${base} = ${sq}. Lalu hitung ${sq} ${op} ${extra}.`,
    speechText: `Berapa hasil ${base} kuadrat ${isAdd ? 'ditambah' : 'dikurangi'} ${extra}?`,
  };
}

function genPercentDecimal(rng: RandomFn, difficulty: number): MathQuestion {
  if (difficulty <= 9) {
    // Decimal addition/subtraction (1 decimal place)
    const aTenths = randInt(rng, 12, 68);
    const bTenths = randInt(rng, 5, 35);
    const isAdd = rng() < 0.6;
    const ansTenths = isAdd ? aTenths + bTenths : Math.max(2, aTenths - bTenths);
    const leftVal = isAdd ? aTenths / 10 : (ansTenths + bTenths) / 10;
    const rightVal = bTenths / 10;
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
      hint: `Hitung angka di belakang koma terlebih dahulu, lalu angka di depan koma.`,
      speechText: `Berapa hasil ${formatDecimalId(leftVal)} ${isAdd ? 'ditambah' : 'dikurangi'} ${formatDecimalId(rightVal)}?`,
    };
  }

  // Level 10-12: clean integer percentages
  const percentPool = difficulty === 10 ? [10, 20, 25, 50] : [10, 15, 20, 25, 50, 75];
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
    hint: `${percent}% = ${percent}/100. Hitung (${percent} × ${base}) ÷ 100.`,
    speechText: `Berapa ${percent} persen dari ${base}?`,
  };
}

function genWordProblem(rng: RandomFn, difficulty: number): MathQuestion {
  if (difficulty <= 8) {
    const crates = randInt(rng, 3, 8);
    const perCrate = randInt(rng, 4, 9);
    const bonus = randInt(rng, 2, 10);
    const ans = crates * perCrate + bonus;
    return {
      id: nextId(),
      topic: 'word_problem',
      difficulty,
      prompt: `Ada ${crates} peti roket, tiap peti berisi ${perCrate} peluru, ditambah ${bonus} peluru cadangan. Berapa total peluru?`,
      choices: buildNumericChoices(rng, ans, { minVal: 5 }),
      correctAnswer: String(ans),
      hint: `Kalikan dulu ${crates} × ${perCrate} = ${crates * perCrate}, lalu tambahkan ${bonus}.`,
      speechText: `Ada ${crates} peti roket, setiap peti berisi ${perCrate} peluru, ditambah ${bonus} peluru cadangan. Berapa total peluru?`,
    };
  }

  if (difficulty <= 10) {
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

  // Level 11-12: KPK (LCM) contextual beacon problem
  const pairs: ReadonlyArray<[number, number, number]> = [
    [3, 4, 12],
    [4, 6, 12],
    [3, 5, 15],
    [4, 5, 20],
    [6, 8, 24],
    [5, 6, 30],
  ];
  const [a, b, lcm] = pick(rng, pairs);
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
