import type {
  AttemptQuestionResult,
  ConfidenceTag,
  InProgressMockAttempt,
  LossReason,
  Mistake,
  MistakeStatus,
  Question,
  RevisionSchedule,
  SubjectArea,
  TestAttempt,
} from '../types';

export type CanonicalLossReason =
  | 'Concept Gap'
  | 'Calculation Error'
  | 'Misread Question'
  | 'Time Shortage'
  | 'Guess';

export const STUDENT_LOSS_REASONS: CanonicalLossReason[] = [
  'Concept Gap',
  'Calculation Error',
  'Misread Question',
  'Time Shortage',
  'Guess',
];

export const DEFAULT_REVISION_PATTERN_DAYS = [1, 3, 7];

export function normalizeLossReason(reason: LossReason): CanonicalLossReason {
  switch (reason) {
    case 'Concept Gap':
    case 'Conceptual Gap':
    case 'Formula Recall':
      return 'Concept Gap';
    case 'Calculation Error':
    case 'Calculation Slip':
      return 'Calculation Error';
    case 'Misread Question':
    case 'Misread Prompt':
      return 'Misread Question';
    case 'Time Shortage':
    case 'Time Pressure':
      return 'Time Shortage';
    case 'Guess':
      return 'Guess';
  }
}

export function scoreQuestionResponse(input: {
  question: Question;
  selectedOptionId: string | null;
  negativeMarkingEnabled: boolean;
  timeSpentSeconds: number;
  confidence?: ConfidenceTag;
}): AttemptQuestionResult {
  const { question, selectedOptionId, negativeMarkingEnabled, timeSpentSeconds, confidence } =
    input;
  const isCorrect =
    selectedOptionId !== null && selectedOptionId === question.correctOptionId;
  const marksAwarded =
    selectedOptionId === null
      ? 0
      : isCorrect
      ? question.marks
      : negativeMarkingEnabled
      ? -question.negativeMarks
      : 0;

  let lossReason: LossReason | undefined;
  if (!isCorrect) {
    if (selectedOptionId === null) {
      lossReason = 'Time Shortage';
    } else if (confidence === 'Guessing') {
      lossReason = 'Guess';
    } else {
      lossReason = normalizeLossReason(question.typicalLossReason);
    }
  }

  return {
    questionId: question.id,
    selectedOptionId,
    isCorrect,
    timeSpentSeconds: Math.max(0, Math.round(timeSpentSeconds)),
    marksAwarded,
    confidence,
    lossReason,
  };
}

export function buildAttemptFromMockSession(input: {
  title: string;
  mode: 'practice' | 'mock';
  questions: Question[];
  answers: Record<string, string>;
  timeSpentByQuestion: Record<string, number>;
  confidenceByQuestion?: Record<string, ConfidenceTag>;
  negativeMarkingEnabled: boolean;
  startedAt: string;
  completedAt: string;
  elapsedSeconds: number;
}): Omit<TestAttempt, 'id' | 'isDemo'> {
  const questionResults = input.questions.map((q) =>
    scoreQuestionResponse({
      question: q,
      selectedOptionId: input.answers[q.id] ?? null,
      negativeMarkingEnabled: input.negativeMarkingEnabled,
      timeSpentSeconds: input.timeSpentByQuestion[q.id] ?? 0,
      confidence: input.confidenceByQuestion?.[q.id],
    })
  );

  const totalMarks = input.questions.reduce((sum, q) => sum + q.marks, 0);
  const scoredMarks = questionResults.reduce((sum, r) => sum + r.marksAwarded, 0);
  const correctCount = questionResults.filter((r) => r.isCorrect).length;
  const unansweredCount = questionResults.filter(
    (r) => r.selectedOptionId === null
  ).length;
  const incorrectCount =
    input.questions.length - correctCount - unansweredCount;

  const subjects = new Set(input.questions.map((q) => q.subject));
  const subject: SubjectArea | 'Mixed' =
    subjects.size === 1 ? Array.from(subjects)[0] : 'Mixed';

  return {
    title: input.title,
    mode: input.mode,
    subject,
    startedAt: input.startedAt,
    completedAt: input.completedAt,
    durationSeconds: Math.max(1, Math.round(input.elapsedSeconds)),
    totalMarks,
    scoredMarks,
    correctCount,
    incorrectCount,
    unansweredCount,
    questionResults,
  };
}

export interface ChapterPerformanceStat {
  chapter: string;
  subject: SubjectArea;
  total: number;
  correct: number;
  incorrect: number;
  unattempted: number;
  scoredMarks: number;
  maxMarks: number;
  accuracyPct: number;
  avgSeconds: number;
}

export interface AttemptAnalytics {
  totalQuestions: number;
  attemptedCount: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  totalMarks: number;
  scoredMarks: number;
  scorePct: number;
  accuracyPct: number;
  avgTimePerQuestion: number;
  chapterStats: ChapterPerformanceStat[];
}

export function computeAttemptAnalytics(
  attempt: TestAttempt,
  questions: Question[]
): AttemptAnalytics {
  const qMap = new Map(questions.map((q) => [q.id, q]));
  const chapterBuckets = new Map<string, ChapterPerformanceStat & { totalSeconds: number }>();

  let totalSeconds = 0;
  for (const res of attempt.questionResults) {
    const q = qMap.get(res.questionId);
    totalSeconds += res.timeSpentSeconds;
    const chapter = q?.chapter || q?.topic || 'General';
    const subject: SubjectArea = q?.subject || 'Physics';
    const bucketKey = `${subject}::${chapter}`;

    const existing = chapterBuckets.get(bucketKey) ?? {
      chapter,
      subject,
      total: 0,
      correct: 0,
      incorrect: 0,
      unattempted: 0,
      scoredMarks: 0,
      maxMarks: 0,
      accuracyPct: 0,
      avgSeconds: 0,
      totalSeconds: 0,
    };

    existing.total += 1;
    existing.maxMarks += q?.marks ?? 4;
    existing.scoredMarks += res.marksAwarded;
    existing.totalSeconds += res.timeSpentSeconds;

    if (res.selectedOptionId === null) {
      existing.unattempted += 1;
    } else if (res.isCorrect) {
      existing.correct += 1;
    } else {
      existing.incorrect += 1;
    }

    chapterBuckets.set(bucketKey, existing);
  }

  const chapterStats: ChapterPerformanceStat[] = Array.from(
    chapterBuckets.values()
  ).map(({ totalSeconds: chSec, ...rest }) => {
    const attempted = rest.correct + rest.incorrect;
    return {
      ...rest,
      accuracyPct: attempted > 0 ? Math.round((rest.correct / attempted) * 100) : 0,
      avgSeconds: rest.total > 0 ? Math.round(chSec / rest.total) : 0,
    };
  });

  const attemptedCount = attempt.correctCount + attempt.incorrectCount;
  const totalQuestions = attempt.questionResults.length || attemptedCount + attempt.unansweredCount;

  return {
    totalQuestions,
    attemptedCount,
    correctCount: attempt.correctCount,
    incorrectCount: attempt.incorrectCount,
    unattemptedCount: attempt.unansweredCount,
    totalMarks: attempt.totalMarks,
    scoredMarks: attempt.scoredMarks,
    scorePct:
      attempt.totalMarks > 0
        ? Math.round((attempt.scoredMarks / attempt.totalMarks) * 100)
        : 0,
    accuracyPct:
      attemptedCount > 0
        ? Math.round((attempt.correctCount / attemptedCount) * 100)
        : 0,
    avgTimePerQuestion:
      totalQuestions > 0 ? Math.round(totalSeconds / totalQuestions) : 0,
    chapterStats,
  };
}

// --- In-Progress Mock Attempt Recovery ---

const MOCK_RECOVERY_PREFIX = 'exammastery_mock_inprogress_v1';

export function mockRecoveryKey(userId?: string | null): string {
  return `${MOCK_RECOVERY_PREFIX}:${userId || 'demo'}`;
}

export function computeRemainingSeconds(
  endsAtEpochMs: number,
  nowMs: number = Date.now()
): number {
  return Math.max(0, Math.ceil((endsAtEpochMs - nowMs) / 1000));
}

export function saveInProgressMockAttempt(
  attempt: InProgressMockAttempt,
  userId?: string | null
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(mockRecoveryKey(userId), JSON.stringify(attempt));
  } catch {
    // Ignore quota issues gracefully
  }
}

export function loadInProgressMockAttempt(
  userId?: string | null
): InProgressMockAttempt | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(mockRecoveryKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as InProgressMockAttempt;
    if (!parsed || !Array.isArray(parsed.questionIds) || parsed.questionIds.length === 0) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearInProgressMockAttempt(userId?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(mockRecoveryKey(userId));
  } catch {
    // Ignore
  }
}

// --- Spaced-Repetition Scheduling (1, 3, 7 Days; Mastered after 2 Consecutive Correct) ---

export function createInitialRevisionSchedule(
  mistakeId: string,
  nowMs: number = Date.now(),
  patternDays: number[] = DEFAULT_REVISION_PATTERN_DAYS
): Omit<RevisionSchedule, 'id'> {
  const cleanPattern =
    patternDays.length > 0 ? patternDays.map((d) => Math.max(1, Math.round(d))) : [1, 3, 7];
  const firstInterval = cleanPattern[0];
  return {
    mistakeId,
    targetType: 'mistake',
    targetRefId: mistakeId,
    intervalDays: firstInterval,
    schedulePatternDays: cleanPattern,
    stageIndex: 0,
    consecutiveCorrect: 0,
    revisionHistory: [],
    easeFactor: 2.5,
    dueAt: new Date(nowMs + firstInterval * 24 * 60 * 60 * 1000).toISOString(),
    lastReviewedAt: null,
    completed: false,
  };
}

export function applyRevisionOutcome(
  schedule: RevisionSchedule,
  isCorrect: boolean,
  nowMs: number = Date.now()
): {
  nextSchedule: RevisionSchedule;
  nextMistakeStatus: MistakeStatus;
  mastered: boolean;
} {
  const pattern =
    schedule.schedulePatternDays && schedule.schedulePatternDays.length > 0
      ? schedule.schedulePatternDays
      : DEFAULT_REVISION_PATTERN_DAYS;
  const currentStage = schedule.stageIndex ?? 0;
  const prevConsecutive = schedule.consecutiveCorrect ?? 0;
  const reviewedAt = new Date(nowMs).toISOString();

  if (isCorrect) {
    const consecutiveCorrect = prevConsecutive + 1;
    const mastered = consecutiveCorrect >= 2;
    const nextStage = Math.min(pattern.length - 1, currentStage + 1);
    const nextInterval = pattern[nextStage];
    const nextDue = new Date(nowMs + nextInterval * 24 * 60 * 60 * 1000).toISOString();

    return {
      mastered,
      nextMistakeStatus: mastered ? 'Resolved' : 'Improving',
      nextSchedule: {
        ...schedule,
        schedulePatternDays: pattern,
        stageIndex: nextStage,
        intervalDays: nextInterval,
        consecutiveCorrect,
        lastReviewedAt: reviewedAt,
        dueAt: nextDue,
        completed: mastered,
        revisionHistory: [
          ...(schedule.revisionHistory ?? []),
          { reviewedAt, isCorrect: true, intervalDays: nextInterval },
        ],
      },
    };
  }

  // Incorrect revision attempt resets consecutive streak and restarts at day 1
  const resetInterval = pattern[0];
  return {
    mastered: false,
    nextMistakeStatus: 'Needs Review',
    nextSchedule: {
      ...schedule,
      schedulePatternDays: pattern,
      stageIndex: 0,
      intervalDays: resetInterval,
      consecutiveCorrect: 0,
      lastReviewedAt: reviewedAt,
      dueAt: new Date(nowMs + resetInterval * 24 * 60 * 60 * 1000).toISOString(),
      completed: false,
      revisionHistory: [
        ...(schedule.revisionHistory ?? []),
        { reviewedAt, isCorrect: false, intervalDays: resetInterval },
      ],
    },
  };
}

export function modifyRevisionSchedule(
  schedule: RevisionSchedule,
  options: {
    patternDays?: number[];
    dueAt?: string;
    reset?: boolean;
  },
  nowMs: number = Date.now()
): RevisionSchedule {
  const nextPattern =
    options.patternDays && options.patternDays.length > 0
      ? options.patternDays.map((d) => Math.max(1, Math.min(90, Math.round(d))))
      : schedule.schedulePatternDays ?? DEFAULT_REVISION_PATTERN_DAYS;

  if (options.reset) {
    const firstInterval = nextPattern[0];
    return {
      ...schedule,
      schedulePatternDays: nextPattern,
      stageIndex: 0,
      intervalDays: firstInterval,
      consecutiveCorrect: 0,
      lastReviewedAt: null,
      dueAt:
        options.dueAt ??
        new Date(nowMs + firstInterval * 24 * 60 * 60 * 1000).toISOString(),
      completed: false,
    };
  }

  const stage = Math.min(nextPattern.length - 1, schedule.stageIndex ?? 0);
  const nextInterval = nextPattern[stage];
  return {
    ...schedule,
    schedulePatternDays: nextPattern,
    stageIndex: stage,
    intervalDays: nextInterval,
    dueAt:
      options.dueAt ??
      new Date(nowMs + nextInterval * 24 * 60 * 60 * 1000).toISOString(),
  };
}

// --- Dashboard Streak & Weak Chapter Diagnostics ---

export function computeStudyStreakDays(
  attempts: TestAttempt[],
  mistakes: Mistake[],
  schedules: RevisionSchedule[],
  todayMs: number = Date.now()
): number {
  const activeDates = new Set<string>();
  for (const a of attempts) {
    if (a.completedAt) activeDates.add(a.completedAt.slice(0, 10));
  }
  for (const m of mistakes) {
    if (m.loggedAt) activeDates.add(m.loggedAt.slice(0, 10));
  }
  for (const s of schedules) {
    if (s.lastReviewedAt) activeDates.add(s.lastReviewedAt.slice(0, 10));
    for (const h of s.revisionHistory ?? []) {
      activeDates.add(h.reviewedAt.slice(0, 10));
    }
  }

  if (activeDates.size === 0) return 0;

  const dayMs = 24 * 60 * 60 * 1000;
  const todayKey = new Date(todayMs).toISOString().slice(0, 10);
  const yesterdayKey = new Date(todayMs - dayMs).toISOString().slice(0, 10);

  let cursorMs = activeDates.has(todayKey)
    ? todayMs
    : activeDates.has(yesterdayKey)
    ? todayMs - dayMs
    : -1;

  if (cursorMs < 0) return 0;

  let streak = 0;
  while (true) {
    const key = new Date(cursorMs).toISOString().slice(0, 10);
    if (!activeDates.has(key)) break;
    streak += 1;
    cursorMs -= dayMs;
  }
  return streak;
}

export interface WeakChapterItem {
  chapter: string;
  subject: SubjectArea;
  attempted: number;
  correct: number;
  accuracyPct: number;
  openMistakes: number;
  lostMarks: number;
  priorityScore: number;
}

export function computeWeakChapters(
  attempts: TestAttempt[],
  mistakes: Mistake[],
  questions: Question[]
): WeakChapterItem[] {
  const qMap = new Map(questions.map((q) => [q.id, q]));
  const map = new Map<string, WeakChapterItem>();

  const ensure = (subject: SubjectArea, chapter: string): WeakChapterItem => {
    const key = `${subject}::${chapter}`;
    let item = map.get(key);
    if (!item) {
      item = {
        chapter,
        subject,
        attempted: 0,
        correct: 0,
        accuracyPct: 0,
        openMistakes: 0,
        lostMarks: 0,
        priorityScore: 0,
      };
      map.set(key, item);
    }
    return item;
  };

  for (const att of attempts) {
    for (const res of att.questionResults) {
      const q = qMap.get(res.questionId);
      if (!q) continue;
      const item = ensure(q.subject, q.chapter || q.topic);
      if (res.selectedOptionId !== null) {
        item.attempted += 1;
        if (res.isCorrect) item.correct += 1;
      }
      if (!res.isCorrect) {
        item.lostMarks += Math.max(0, q.marks - res.marksAwarded);
      }
    }
  }

  for (const m of mistakes) {
    if (m.status !== 'Resolved') {
      const item = ensure(m.subject, m.chapter || m.topic);
      item.openMistakes += 1;
    }
  }

  return Array.from(map.values())
    .map((item) => {
      const accuracyPct =
        item.attempted > 0 ? Math.round((item.correct / item.attempted) * 100) : 0;
      const priorityScore =
        item.openMistakes * 25 + item.lostMarks * 4 + (item.attempted > 0 ? 100 - accuracyPct : 0);
      return { ...item, accuracyPct, priorityScore };
    })
    .sort((a, b) => b.priorityScore - a.priorityScore);
}
