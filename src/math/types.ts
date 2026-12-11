export type GradePreset = 'tk' | 'sd12' | 'sd34' | 'sd56';

export type MathTopic =
  | 'counting'
  | 'compare'
  | 'addition'
  | 'subtraction'
  | 'multiplication'
  | 'division'
  | 'fraction'
  | 'mixed'
  | 'percent_decimal'
  | 'word_problem';

export type VisualItemKind = 'star' | 'rocket' | 'apple' | 'planet';

export type VisualAid =
  | {
      kind: 'count_items';
      item: VisualItemKind;
      count: number;
    }
  | {
      kind: 'combine_items';
      item: VisualItemKind;
      left: number;
      right: number;
      operator: '+' | '-';
    }
  | {
      kind: 'compare_groups';
      item: VisualItemKind;
      left: number;
      right: number;
    }
  | {
      kind: 'fraction_bar';
      numerator: number;
      denominator: number;
    }
  | {
      kind: 'groups_grid';
      rows: number;
      cols: number;
      item: VisualItemKind;
    };

export interface MathQuestion {
  id: string;
  topic: MathTopic;
  difficulty: number; // 1..12
  prompt: string;
  subPrompt?: string;
  visualAid?: VisualAid;
  choices: string[];
  correctAnswer: string;
  hint: string;
  speechText: string;
  isSpacedReview?: boolean;
}

export interface SpacedReviewItem {
  topic: MathTopic;
  dueAt: number; // epoch ms
  stage: number; // 0 = intra-session, 1 = +24h, 2 = +72h, 3 = +168h
}

export interface TopicStat {
  attempts: number;
  correct: number;
}

export interface AnswerRecord {
  topic: MathTopic;
  difficulty: number;
  correct: boolean;
  responseTimeMs: number;
  timestamp: number;
}

export interface AdaptiveState {
  skillLevel: number; // Continuous 1.0..12.0
  minLevel: number; // 1..12
  maxLevel: number; // 1..12
  streak: number;
  wrongStreak: number;
  recentAnswers: AnswerRecord[];
  reviewQueue: MathTopic[];
  spacedReviews: SpacedReviewItem[];
  topicStats: Record<MathTopic, TopicStat>;
}

export const ALL_MATH_TOPICS: MathTopic[] = [
  'counting',
  'compare',
  'addition',
  'subtraction',
  'multiplication',
  'division',
  'fraction',
  'mixed',
  'percent_decimal',
  'word_problem',
];

export const TOPIC_LABELS_ID: Record<MathTopic, string> = {
  counting: 'Membilang',
  compare: 'Perbandingan',
  addition: 'Penjumlahan',
  subtraction: 'Pengurangan',
  multiplication: 'Perkalian',
  division: 'Pembagian',
  fraction: 'Pecahan',
  mixed: 'Operasi Campuran',
  percent_decimal: 'Desimal & Persen',
  word_problem: 'Soal Cerita',
};

export interface GradePresetInfo {
  id: GradePreset;
  label: string;
  shortLabel: string;
  ageRange: string;
  curriculumSummary: string;
  initialLevel: number;
  recommendedMin: number;
  recommendedMax: number;
}

export const GRADE_PRESETS: Record<GradePreset, GradePresetInfo> = {
  tk: {
    id: 'tk',
    label: 'TK / PAUD (4–6 Tahun)',
    shortLabel: 'TK',
    ageRange: '4–6 tahun · Lv 1–2',
    curriculumSummary:
      'Membilang benda 1–10, membandingkan banyak/sedikit, penjumlahan & pengurangan bergambar sampai 10',
    initialLevel: 1.0,
    recommendedMin: 1,
    recommendedMax: 2,
  },
  sd12: {
    id: 'sd12',
    label: 'SD Kelas 1–2 (6–8 Tahun)',
    shortLabel: 'SD 1–2',
    ageRange: '6–8 tahun · Lv 3–5',
    curriculumSummary:
      'Penjumlahan & pengurangan 1–100, pasangan angka 10, tanda < = >, perkalian awal (×2, ×3, ×4, ×5, ×10), pembagian dasar & soal cerita',
    initialLevel: 3.0,
    recommendedMin: 3,
    recommendedMax: 5,
  },
  sd34: {
    id: 'sd34',
    label: 'SD Kelas 3–4 (9–10 Tahun)',
    shortLabel: 'SD 3–4',
    ageRange: '9–10 tahun · Lv 6–8',
    curriculumSummary:
      'Perkalian & pembagian sampai 12×12, bilangan ratusan–ribuan, pecahan visual, pecahan senilai, pecahan penyebut sama & operasi campuran awal',
    initialLevel: 6.0,
    recommendedMin: 6,
    recommendedMax: 8,
  },
  sd56: {
    id: 'sd56',
    label: 'SD Kelas 5–6 (11–12 Tahun)',
    shortLabel: 'SD 5–6',
    ageRange: '11–12 tahun · Lv 9–12',
    curriculumSummary:
      'Pecahan beda penyebut & perkalian pecahan, desimal & persen, operasi campuran, aljabar 1 langkah, bilangan negatif, pangkat dua, KPK, FPB & rata-rata',
    initialLevel: 9.0,
    recommendedMin: 9,
    recommendedMax: 12,
  },
};
