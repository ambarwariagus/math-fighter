import type { GradePreset } from '../math/types';

export interface ScreenTimeConfig {
  dailyLimitMinutes: number;
  eyeBreakIntervalMinutes: number;
  eyeBreakDurationSeconds: number;
  bedtimeEnabled: boolean;
  bedtimeStartHour: number;
  bedtimeStartMinute: number;
  bedtimeEndHour: number;
  bedtimeEndMinute: number;
}

export const DEFAULT_SCREEN_TIME_BY_GRADE: Record<GradePreset, ScreenTimeConfig> = {
  tk: {
    dailyLimitMinutes: 25,
    eyeBreakIntervalMinutes: 15,
    eyeBreakDurationSeconds: 20,
    bedtimeEnabled: true,
    bedtimeStartHour: 19,
    bedtimeStartMinute: 30,
    bedtimeEndHour: 6,
    bedtimeEndMinute: 0,
  },
  sd12: {
    dailyLimitMinutes: 35,
    eyeBreakIntervalMinutes: 20,
    eyeBreakDurationSeconds: 20,
    bedtimeEnabled: true,
    bedtimeStartHour: 20,
    bedtimeStartMinute: 0,
    bedtimeEndHour: 6,
    bedtimeEndMinute: 0,
  },
  sd34: {
    dailyLimitMinutes: 45,
    eyeBreakIntervalMinutes: 20,
    eyeBreakDurationSeconds: 20,
    bedtimeEnabled: true,
    bedtimeStartHour: 20,
    bedtimeStartMinute: 30,
    bedtimeEndHour: 6,
    bedtimeEndMinute: 0,
  },
  sd56: {
    dailyLimitMinutes: 50,
    eyeBreakIntervalMinutes: 20,
    eyeBreakDurationSeconds: 20,
    bedtimeEnabled: true,
    bedtimeStartHour: 21,
    bedtimeStartMinute: 0,
    bedtimeEndHour: 6,
    bedtimeEndMinute: 0,
  },
};

export interface GuidelineItem {
  org: string;
  title: string;
  summary: string;
}

export const SCREEN_TIME_RESEARCH_NOTES: GuidelineItem[] = [
  {
    org: 'WHO & IDAI (Usia TK / 4–5 Tahun)',
    title: 'Maksimal 60 Menit Total Layar Harian',
    summary:
      'Total waktu layar harian sebaiknya tidak melebihi 1 jam (lebih sedikit lebih baik), bersifat edukatif, dan didampingi orang tua. Default game ini diatur 25 menit agar masih tersisa porsi sehat harian.',
  },
  {
    org: 'IDAI & AAP (Usia SD / 6–12 Tahun)',
    title: 'Maksimal 1,5–2 Jam Rekreasi & Keseimbangan Tidur',
    summary:
      'Waktu layar hiburan dibatasi maksimal 1,5–2 jam di luar tugas sekolah, tanpa mengorbankan aktivitas fisik, interaksi sosial, dan waktu tidur (tanpa layar minimal 1 jam sebelum tidur).',
  },
  {
    org: 'Kesehatan Mata — Aturan 20-20-20',
    title: 'Jeda Mata Rutin Cegah Mata Lelah & Miopia',
    summary:
      'Setiap 15–20 menit menatap layar, anak dianjurkan melihat benda berjarak minimal 6 meter (20 kaki) selama 20 detik sambil berkedip untuk merelaksasi otot mata.',
  },
];
