import { generateQuestion, getTopicsForDifficulty, type RandomFn } from './curriculum';
import {
  ALL_MATH_TOPICS,
  GRADE_PRESETS,
  type AdaptiveState,
  type GradePreset,
  type MathQuestion,
  type MathTopic,
  type SpacedReviewItem,
  type TopicStat,
} from './types';

const MAX_RECENT = 12;
const MAX_REVIEW_QUEUE = 6;
const HOUR_MS = 60 * 60 * 1000;
// Research-backed spaced repetition stages: 24h -> 3 days -> 7 days -> graduated
const SPACED_INTERVAL_HOURS = [0, 24, 72, 168] as const;

export function createEmptyTopicStats(): Record<MathTopic, TopicStat> {
  const stats = {} as Record<MathTopic, TopicStat>;
  for (const topic of ALL_MATH_TOPICS) {
    stats[topic] = { attempts: 0, correct: 0 };
  }
  return stats;
}

export function createAdaptiveState(preset: GradePreset): AdaptiveState {
  const info = GRADE_PRESETS[preset];
  return {
    skillLevel: info.initialLevel,
    minLevel: info.recommendedMin,
    maxLevel: info.recommendedMax,
    streak: 0,
    wrongStreak: 0,
    recentAnswers: [],
    reviewQueue: [],
    spacedReviews: [],
    topicStats: createEmptyTopicStats(),
  };
}

export function applyGradePresetBounds(
  state: AdaptiveState,
  preset: GradePreset
): AdaptiveState {
  const info = GRADE_PRESETS[preset];
  return {
    ...state,
    minLevel: info.recommendedMin,
    maxLevel: info.recommendedMax,
    skillLevel: clampSkillLevel(state.skillLevel, info.recommendedMin, info.recommendedMax),
  };
}

export function clampSkillLevel(level: number, minLevel: number, maxLevel: number): number {
  const safeMin = Math.max(1, Math.min(12, minLevel));
  const safeMax = Math.max(safeMin, Math.min(12, maxLevel));
  return Math.round(Math.max(safeMin, Math.min(safeMax, level)) * 100) / 100;
}

export function setDifficultyBounds(
  state: AdaptiveState,
  minLevel: number,
  maxLevel: number
): AdaptiveState {
  const safeMin = Math.max(1, Math.min(12, Math.round(minLevel)));
  const safeMax = Math.max(safeMin, Math.min(12, Math.round(maxLevel)));
  return {
    ...state,
    minLevel: safeMin,
    maxLevel: safeMax,
    skillLevel: clampSkillLevel(state.skillLevel, safeMin, safeMax),
  };
}

export function nextAdaptiveQuestion(
  state: AdaptiveState,
  rng: RandomFn = Math.random,
  now = Date.now()
): MathQuestion {
  const targetDifficulty = Math.max(
    state.minLevel,
    Math.min(state.maxLevel, Math.round(state.skillLevel))
  );
  const validTopics = getTopicsForDifficulty(targetDifficulty);

  const lastAnswer = state.recentAnswers[state.recentAnswers.length - 1];
  const lastSameSessionTopic =
    lastAnswer && now - lastAnswer.timestamp < HOUR_MS ? lastAnswer.topic : undefined;
  const canPickTopic = (topic: MathTopic): boolean =>
    validTopics.includes(topic) && (validTopics.length <= 1 || topic !== lastSameSessionTopic);

  // 1. Prioritize overdue inter-session spaced reviews (24h / 3d / 7d) matching current grade level
  const spacedList = state.spacedReviews ?? [];
  const dueInterSession = spacedList.find(
    (item) => item.stage >= 1 && item.dueAt <= now && canPickTopic(item.topic)
  );
  if (dueInterSession && rng() < 0.78) {
    return {
      ...generateQuestion(targetDifficulty, dueInterSession.topic, rng),
      isSpacedReview: true,
    };
  }

  // 2. Surface intra-session spaced review ONLY after at least 1 other topic (true interleaved spacing)
  const dueIntraSession = spacedList.find(
    (item) => item.stage === 0 && item.dueAt <= now && canPickTopic(item.topic)
  );
  if (dueIntraSession && rng() < 0.45) {
    return {
      ...generateQuestion(targetDifficulty, dueIntraSession.topic, rng),
      isSpacedReview: true,
    };
  }

  // Legacy reviewQueue fallback only when no spacedReviews entries exist
  let chosenTopic: MathTopic | undefined;
  let isReview = false;
  if (spacedList.length === 0 && state.reviewQueue.length > 0 && rng() < 0.45) {
    const candidate = state.reviewQueue.find((t) => canPickTopic(t));
    if (candidate) {
      chosenTopic = candidate;
      isReview = true;
    }
  }

  // 3. Fresh topic selection: avoid consecutive repeats and balance coverage across the level
  if (!chosenTopic && validTopics.length > 1) {
    const lastTopic = lastAnswer?.topic;
    const nonRepeating = lastTopic ? validTopics.filter((t) => t !== lastTopic) : validTopics;
    const recentWindow = state.recentAnswers
      .slice(-(validTopics.length - 1))
      .map((r) => r.topic);
    const fresher = nonRepeating.filter((t) => !recentWindow.includes(t));
    const pool = fresher.length > 0 ? fresher : nonRepeating;
    chosenTopic = pool[Math.floor(rng() * pool.length)];
  }

  return {
    ...generateQuestion(targetDifficulty, chosenTopic, rng),
    isSpacedReview: isReview || undefined,
  };
}

export function recordAnswer(
  state: AdaptiveState,
  question: MathQuestion,
  correct: boolean,
  responseTimeMs: number,
  now = Date.now()
): AdaptiveState {
  const prevStat = state.topicStats[question.topic] ?? { attempts: 0, correct: 0 };
  const nextTopicStats: Record<MathTopic, TopicStat> = {
    ...state.topicStats,
    [question.topic]: {
      attempts: prevStat.attempts + 1,
      correct: prevStat.correct + (correct ? 1 : 0),
    },
  };

  const recentAnswers = [
    ...state.recentAnswers,
    {
      topic: question.topic,
      difficulty: question.difficulty,
      correct,
      responseTimeMs,
      timestamp: now,
    },
  ].slice(-MAX_RECENT);

  let streak = state.streak;
  let wrongStreak = state.wrongStreak;
  let delta = 0;
  let reviewQueue = [...state.reviewQueue];
  let spacedReviews: SpacedReviewItem[] = [...(state.spacedReviews ?? [])];

  if (correct) {
    streak += 1;
    wrongStreak = 0;
    const isConfidentPace = responseTimeMs <= 14000;
    if (streak >= 4 && isConfidentPace) {
      delta = 0.16;
    } else if (streak >= 2) {
      delta = 0.12;
    } else {
      delta = 0.08;
    }
    // Remove one matching intra-session review entry on success
    const idx = reviewQueue.indexOf(question.topic);
    if (idx !== -1) {
      reviewQueue.splice(idx, 1);
    }

    // Advance spaced review stage (0 -> +24h -> +72h -> +168h -> graduate)
    const srIdx = spacedReviews.findIndex((item) => item.topic === question.topic);
    if (srIdx !== -1) {
      const existing = spacedReviews[srIdx];
      if (existing.dueAt <= now) {
        const nextStage = existing.stage + 1;
        if (nextStage >= SPACED_INTERVAL_HOURS.length) {
          spacedReviews.splice(srIdx, 1);
        } else {
          spacedReviews[srIdx] = {
            topic: existing.topic,
            stage: nextStage,
            dueAt: now + SPACED_INTERVAL_HOURS[nextStage] * HOUR_MS,
          };
        }
      }
    }
  } else {
    streak = 0;
    wrongStreak += 1;
    // Gentle drop on first mistake, slightly stronger drop on consecutive mistakes
    delta = wrongStreak >= 2 ? -0.2 : -0.08;
    if (!reviewQueue.includes(question.topic)) {
      reviewQueue.push(question.topic);
      reviewQueue = reviewQueue.slice(-MAX_REVIEW_QUEUE);
    }

    // Schedule immediate intra-session reinforcement (stage 0)
    const srIdx = spacedReviews.findIndex((item) => item.topic === question.topic);
    const resetItem: SpacedReviewItem = {
      topic: question.topic,
      stage: 0,
      dueAt: now,
    };
    if (srIdx !== -1) {
      spacedReviews[srIdx] = resetItem;
    } else {
      spacedReviews.push(resetItem);
      spacedReviews = spacedReviews.slice(-MAX_REVIEW_QUEUE);
    }
  }

  const nextLevel = clampSkillLevel(state.skillLevel + delta, state.minLevel, state.maxLevel);

  return {
    ...state,
    skillLevel: nextLevel,
    streak,
    wrongStreak,
    recentAnswers,
    reviewQueue,
    spacedReviews,
    topicStats: nextTopicStats,
  };
}

export function getAccuracyPercentage(state: AdaptiveState): number {
  let attempts = 0;
  let correct = 0;
  for (const topic of ALL_MATH_TOPICS) {
    const stat = state.topicStats[topic];
    if (stat) {
      attempts += stat.attempts;
      correct += stat.correct;
    }
  }
  if (attempts === 0) return 0;
  return Math.round((correct / attempts) * 100);
}

export function getLevelPhaseLabel(skillLevel: number): string {
  const lvl = Math.max(1, Math.min(12, Math.round(skillLevel)));
  const labels: Record<number, string> = {
    1: 'TK Awal (Lv 1)',
    2: 'TK Lanjut (Lv 2)',
    3: 'SD Kls 1 (Lv 3)',
    4: 'SD Kls 1–2 (Lv 4)',
    5: 'SD Kls 2 (Lv 5)',
    6: 'SD Kls 3 (Lv 6)',
    7: 'SD Kls 3–4 (Lv 7)',
    8: 'SD Kls 4 (Lv 8)',
    9: 'SD Kls 5 (Lv 9)',
    10: 'SD Kls 5–6 (Lv 10)',
    11: 'SD Kls 6 (Lv 11)',
    12: 'SD Kls 6+ (Lv 12)',
  };
  return labels[lvl] ?? `Level ${lvl}`;
}
