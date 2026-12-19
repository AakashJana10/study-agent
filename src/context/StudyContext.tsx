import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  demoAttempts,
  demoConceptStories,
  demoFlashcards,
  demoInfographics,
  demoMistakes,
  demoQuestions,
  demoQuizzes,
  demoSlideDecks,
  demoSources,
  demoStudyNotes,
  demoStudyReports,
} from '../data/demoData';
import { envConfig } from '../config/env';
import {
  applyRevisionOutcome,
  createInitialRevisionSchedule,
  DEFAULT_REVISION_PATTERN_DAYS,
  modifyRevisionSchedule,
} from '../lib/assessmentEngine';
import { apiRequest } from '../lib/apiClient';
import { buildOfflineStudioDraft } from '../lib/offlineStudioDraft';
import {
  mapGeneratedContentRecord,
  mapQuizRecord,
  type StudioDraft,
  type StudioFormat,
  type StudioProviderChoice,
} from '../lib/studioMappers';
import { useOptionalAuth } from './AuthContext';
import type {
  ChunkRef,
  ConceptStory,
  DifficultyLevel,
  Flashcard,
  FlashcardConfidence,
  Infographic,
  LossReason,
  Mistake,
  MistakeStatus,
  Question,
  Quiz,
  RevisionSchedule,
  SlideDeck,
  Source,
  SourceChunk,
  StudyNote,
  StudyReport,
  SubjectArea,
  TestAttempt,
} from '../types';

export type { StudioDraft, StudioFormat, StudioProviderChoice };

export interface UserPreferences {
  targetExam: string;
  dailyGoalQuestions: number;
  negativeMarkingEnabled: boolean;
  showDemoBanner: boolean;
}

export interface StudioGenerationResult {
  format: StudioFormat;
  meta: {
    providerUsed: string;
    modelId: string;
    fallbackUsed: boolean;
    attempts: number;
    chunkRefs: ChunkRef[];
    groundingStatus?: 'grounded' | 'insufficient_source';
    insufficientReason?: string;
  };
}

export interface BackendHealthInfo {
  status: string;
  persistenceMode: 'demo' | 'supabase';
  ai: {
    sourceProvider: string;
    fastProvider: string;
    enableFallback: boolean;
    providers: Record<string, { configured: boolean; defaultModel: string }>;
  };
  limits?: {
    maxUploadBytes: number;
    maxExtractedTextChars: number;
    chunkSizeChars: number;
  };
}

interface WorkspaceApiResponse {
  sources: Array<{
    id: string;
    title: string;
    kind: Source['kind'];
    subject: SubjectArea;
    topics: string[];
    pageCount: number | null;
    chunkCount: number;
    extractedTextLength: number;
    fileSizeBytes: number | null;
    createdAt: string;
    selected: boolean;
    summary: string;
    isDemo?: boolean;
  }>;
  generatedContent: Array<Record<string, unknown>>;
  quizzes: Array<Record<string, unknown>>;
  attempts: Array<Record<string, unknown>>;
  mistakes: Array<Record<string, unknown>>;
  revisionSchedules: Array<RevisionSchedule>;
}

interface StudyState {
  sources: Source[];
  questions: Question[];
  quizzes: Quiz[];
  flashcards: Flashcard[];
  slideDecks: SlideDeck[];
  studyNotes: StudyNote[];
  infographics: Infographic[];
  conceptStories: ConceptStory[];
  studyReports: StudyReport[];
  attempts: TestAttempt[];
  mistakes: Mistake[];
  revisionSchedules: RevisionSchedule[];
  bookmarkedQuestionIds: string[];
  preferences: UserPreferences;
}

interface StudioGenerateInput {
  sourceId: string;
  format: StudioFormat;
  exam?: string;
  subject?: SubjectArea;
  chapter?: string;
  topic?: string;
  language?: string;
  difficulty?: DifficultyLevel;
  itemCount?: number;
  questionCount?: number;
  provider?: StudioProviderChoice;
  allowFallback?: boolean;
}

interface StudyContextValue extends StudyState {
  backendConnected: boolean;
  backendInfo: BackendHealthInfo | null;
  serverSourceIds: string[];
  syncingWorkspace: boolean;
  refreshWorkspace: () => Promise<void>;
  toggleSourceSelection: (sourceId: string) => void;
  addSource: (source: Omit<Source, 'id' | 'addedAt' | 'isDemo'>) => Source;
  deleteSource: (sourceId: string) => Promise<void>;
  uploadSourceFile: (input: {
    file: File;
    subject: SubjectArea;
    title?: string;
    topics?: string;
  }) => Promise<{ source: Source; chunks: SourceChunk[] }>;
  fetchSourceChunks: (sourceId: string) => Promise<SourceChunk[]>;
  generateStudioDraft: (
    input: StudioGenerateInput,
    options?: { signal?: AbortSignal }
  ) => Promise<StudioDraft>;
  saveStudioDraft: (draft: StudioDraft) => Promise<{ savedId: string; format: StudioFormat }>;
  deleteSavedArtifact: (id: string, format: StudioFormat) => Promise<void>;
  generateWithStudio: (input: StudioGenerateInput) => Promise<StudioGenerationResult>;
  generateOfflineDraft: (input: {
    source: Source;
    format: StudioFormat;
    exam: string;
    subject: SubjectArea;
    chapter: string;
    topic: string;
    language: string;
    difficulty: DifficultyLevel;
    itemCount: number;
  }) => StudioDraft;
  diagnoseMistakeWithAI: (input: {
    subject: SubjectArea;
    topic: string;
    questionPrompt: string;
    yourAnswer: string;
    correctAnswer: string;
    provider?: StudioProviderChoice;
  }) => Promise<{
    diagnosis: { lossReason: LossReason; diagnosisNote: string; fixRule: string };
    meta: { providerUsed: string; modelId: string; fallbackUsed: boolean };
  }>;
  logMistake: (mistake: Omit<Mistake, 'id' | 'loggedAt' | 'reviewCount' | 'isDemo'>) => Mistake;
  updateMistake: (
    mistakeId: string,
    patch: Partial<Pick<Mistake, 'status' | 'lossReason' | 'diagnosisNote'>>
  ) => void;
  updateMistakeStatus: (mistakeId: string, status: MistakeStatus) => void;
  updateMistakeLossReason: (mistakeId: string, lossReason: LossReason, diagnosisNote?: string) => void;
  toggleBookmarkQuestion: (questionId: string) => void;
  recordRevisionResult: (scheduleId: string, isCorrect: boolean) => Promise<{ mastered: boolean }>;
  updateRevisionScheduleConfig: (
    scheduleId: string,
    options: { patternDays?: number[]; dueAt?: string; reset?: boolean }
  ) => void;
  generatePerformanceSummary: (stats: {
    totalAttempts: number;
    accuracyPct: number;
    openMistakes: number;
    resolvedMistakes: number;
    topWeakChapter?: string;
    topLossReason?: string;
  }) => Promise<{
    result: { summary: string; coachingTip: string };
    meta: { providerUsed: string; modelId: string };
  }>;
  updateFlashcardConfidence: (cardId: string, confidence: FlashcardConfidence) => void;
  recordAttempt: (attempt: Omit<TestAttempt, 'id' | 'isDemo'>) => TestAttempt;
  completeRevisionSchedule: (scheduleId: string) => Promise<void>;
  addStudyNote: (note: Omit<StudyNote, 'id' | 'updatedAt' | 'isDemo'>) => StudyNote;
  addFlashcard: (card: Omit<Flashcard, 'id' | 'isDemo'>) => Flashcard;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  resetDemoData: () => void;
}

const STORAGE_KEY_PREFIX = 'exammastery_state_v1';

function storageKeyForUser(userId: string | null | undefined): string {
  return `${STORAGE_KEY_PREFIX}:${userId || 'demo'}`;
}

function dedupeById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

function buildInitialState(): StudyState {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  return {
    sources: demoSources,
    questions: demoQuestions,
    quizzes: demoQuizzes,
    flashcards: demoFlashcards,
    slideDecks: demoSlideDecks,
    studyNotes: demoStudyNotes,
    infographics: demoInfographics,
    conceptStories: demoConceptStories,
    studyReports: demoStudyReports,
    attempts: demoAttempts,
    mistakes: demoMistakes,
    bookmarkedQuestionIds: [],
    revisionSchedules: [
      {
        id: 'sched-demo-1',
        mistakeId: 'mist-1',
        targetType: 'mistake',
        targetRefId: 'mist-1',
        intervalDays: 1,
        schedulePatternDays: [...DEFAULT_REVISION_PATTERN_DAYS],
        stageIndex: 0,
        consecutiveCorrect: 0,
        revisionHistory: [],
        easeFactor: 2.5,
        dueAt: tomorrow,
        lastReviewedAt: null,
        completed: false,
      },
      {
        id: 'sched-demo-2',
        mistakeId: 'mist-3',
        targetType: 'mistake',
        targetRefId: 'mist-3',
        intervalDays: 3,
        schedulePatternDays: [...DEFAULT_REVISION_PATTERN_DAYS],
        stageIndex: 1,
        consecutiveCorrect: 0,
        revisionHistory: [],
        easeFactor: 2.5,
        dueAt: tomorrow,
        lastReviewedAt: null,
        completed: false,
      },
    ],
    preferences: {
      targetExam: envConfig.defaultExamTarget,
      dailyGoalQuestions: 15,
      negativeMarkingEnabled: true,
      showDemoBanner: envConfig.enableDemoBanner,
    },
  };
}

function loadPersistedState(userId?: string | null): StudyState {
  const fallback = buildInitialState();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw =
      window.localStorage.getItem(storageKeyForUser(userId)) ??
      (!userId ? window.localStorage.getItem(STORAGE_KEY_PREFIX) : null);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StudyState>;
    return {
      ...fallback,
      ...parsed,
      preferences: {
        ...fallback.preferences,
        ...(parsed.preferences ?? {}),
      },
    };
  } catch {
    return fallback;
  }
}

const StudyContext = createContext<StudyContextValue | null>(null);

export function StudyProvider({ children }: { children: React.ReactNode }) {
  const auth = useOptionalAuth();
  const userId = auth?.user?.id ?? null;
  return (
    <StudyProviderWithKey key={userId ?? 'anon'}>
      {children}
    </StudyProviderWithKey>
  );
}

function StudyProviderWithKey({ children }: { children: React.ReactNode }) {
  const auth = useOptionalAuth();
  const userId = auth?.user?.id ?? null;
  const accessToken = auth?.accessToken ?? null;
  const authLoading = auth?.loading ?? false;

  const [state, setState] = useState<StudyState>(() => loadPersistedState(userId));
  const [backendConnected, setBackendConnected] = useState(false);
  const [backendInfo, setBackendInfo] = useState<BackendHealthInfo | null>(null);
  const [serverSourceIds, setServerSourceIds] = useState<string[]>([]);
  const [syncingWorkspace, setSyncingWorkspace] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKeyForUser(userId), JSON.stringify(state));
    } catch {
      // Ignore storage quota issues gracefully
    }
  }, [state, userId]);

  const applyWorkspacePayload = useCallback((workspace: WorkspaceApiResponse) => {
    const mappedSources: Source[] = (workspace.sources ?? []).map((s) => ({
      id: s.id,
      title: s.title,
      kind: s.kind,
      subject: s.subject,
      topics: s.topics ?? [],
      pageCount: s.pageCount,
      chunkCount: s.chunkCount,
      extractedTextLength: s.extractedTextLength,
      fileSizeBytes: s.fileSizeBytes,
      addedAt: String(s.createdAt).slice(0, 10),
      selected: Boolean(s.selected),
      summary: s.summary,
      isDemo: Boolean(s.isDemo),
    }));

    setServerSourceIds(mappedSources.map((s) => s.id));

    const genFlashcards: Flashcard[] = [];
    const genNotes: StudyNote[] = [];
    const genDecks: SlideDeck[] = [];
    const genInfos: Infographic[] = [];
    const genStories: ConceptStory[] = [];
    const genReports: StudyReport[] = [];

    for (const item of workspace.generatedContent ?? []) {
      const contentType = item.contentType as Exclude<StudioFormat, 'quiz'>;
      const mapped = mapGeneratedContentRecord(contentType, item, '', 'Physics');
      if (mapped.flashcards) genFlashcards.push(...mapped.flashcards);
      if (mapped.studyNotes) genNotes.push(...mapped.studyNotes);
      if (mapped.slideDecks) genDecks.push(...mapped.slideDecks);
      if (mapped.infographics) genInfos.push(...mapped.infographics);
      if (mapped.conceptStories) genStories.push(...mapped.conceptStories);
      if (mapped.studyReports) genReports.push(...mapped.studyReports);
    }

    const genQuizzes: Quiz[] = [];
    const genQuestions: Question[] = [];
    for (const qItem of workspace.quizzes ?? []) {
      const mapped = mapQuizRecord(qItem, 'Physics');
      genQuizzes.push(mapped.quiz);
      genQuestions.push(...mapped.questions);
    }

    const serverAttempts: TestAttempt[] = (workspace.attempts ?? []).map((a) => ({
      id: String(a.id),
      title: String(a.title),
      mode: (a.mode as TestAttempt['mode']) || 'practice',
      subject: (a.subject as TestAttempt['subject']) || 'Mixed',
      startedAt: String(a.startedAt),
      completedAt: String(a.completedAt),
      durationSeconds: Number(a.durationSeconds ?? 0),
      totalMarks: Number(a.totalMarks ?? 0),
      scoredMarks: Number(a.scoredMarks ?? 0),
      correctCount: Number(a.correctCount ?? 0),
      incorrectCount: Number(a.incorrectCount ?? 0),
      unansweredCount: Number(a.unansweredCount ?? 0),
      questionResults: Array.isArray(a.questionResults)
        ? (a.questionResults as TestAttempt['questionResults'])
        : [],
      isDemo: Boolean(a.isDemo),
    }));

    const serverMistakes: Mistake[] = (workspace.mistakes ?? []).map((m) => ({
      id: String(m.id),
      questionId: String(m.questionId),
      attemptId: m.attemptId ? String(m.attemptId) : undefined,
      subject: m.subject as SubjectArea,
      topic: String(m.topic),
      questionPrompt: String(m.questionPrompt),
      yourAnswer: String(m.yourAnswer),
      correctAnswer: String(m.correctAnswer),
      lossReason: m.lossReason as LossReason,
      diagnosisNote: String(m.diagnosisNote),
      fixRule: String(m.fixRule),
      status: m.status as MistakeStatus,
      reviewCount: Number(m.reviewCount ?? 0),
      loggedAt: String(m.loggedAt).slice(0, 10),
      isDemo: Boolean(m.isDemo),
    }));

    const serverSchedules = workspace.revisionSchedules ?? [];

    setState((prev) => ({
      ...prev,
      sources: dedupeById([...mappedSources, ...demoSources]),
      questions: dedupeById([...genQuestions, ...demoQuestions]),
      quizzes: dedupeById([...genQuizzes, ...demoQuizzes]),
      flashcards: dedupeById([...genFlashcards, ...demoFlashcards]),
      slideDecks: dedupeById([...genDecks, ...demoSlideDecks]),
      studyNotes: dedupeById([...genNotes, ...demoStudyNotes]),
      infographics: dedupeById([...genInfos, ...demoInfographics]),
      conceptStories: dedupeById([...genStories, ...demoConceptStories]),
      studyReports: dedupeById([...genReports, ...demoStudyReports]),
      attempts: dedupeById([...serverAttempts, ...demoAttempts]),
      mistakes: dedupeById([...serverMistakes, ...demoMistakes]),
      revisionSchedules: dedupeById([...serverSchedules, ...prev.revisionSchedules]),
    }));
  }, []);

  const refreshWorkspace = useCallback(async () => {
    setSyncingWorkspace(true);
    try {
      const workspace = await apiRequest<WorkspaceApiResponse>('/api/workspace', {
        accessToken,
      });
      applyWorkspacePayload(workspace);
    } finally {
      setSyncingWorkspace(false);
    }
  }, [accessToken, applyWorkspacePayload]);

  useEffect(() => {
    const enableInTest = Boolean(
      (globalThis as { __EXAMMASTERY_ENABLE_API_IN_TEST__?: boolean })
        .__EXAMMASTERY_ENABLE_API_IN_TEST__
    );
    if (
      typeof window === 'undefined' ||
      (import.meta.env.MODE === 'test' && !enableInTest) ||
      authLoading
    ) {
      return;
    }

    let active = true;
    apiRequest<BackendHealthInfo>('/api/health')
      .then(async (res) => {
        if (!active) return;
        if (res.status === 'ok') {
          setBackendConnected(true);
          setBackendInfo(res);
          const canFetchWorkspace =
            res.persistenceMode === 'demo' || Boolean(accessToken);
          if (canFetchWorkspace) {
            try {
              setSyncingWorkspace(true);
              const workspace = await apiRequest<WorkspaceApiResponse>(
                '/api/workspace',
                { accessToken }
              );
              if (active) {
                applyWorkspacePayload(workspace);
              }
            } catch {
              // Keep local state if workspace hydration fails
            } finally {
              if (active) setSyncingWorkspace(false);
            }
          }
        }
      })
      .catch(() => {
        if (active) {
          setBackendConnected(false);
          setBackendInfo(null);
        }
      });

    return () => {
      active = false;
    };
  }, [accessToken, authLoading, applyWorkspacePayload]);

  const integrateGeneratedArtifact = useCallback(
    (
      format: StudioFormat,
      item: Record<string, unknown>,
      sourceId: string,
      subjectFallback: SubjectArea,
      replacingId?: string
    ) => {
      if (format === 'quiz') {
        const { quiz, questions } = mapQuizRecord(item, subjectFallback);
        setState((prev) => ({
          ...prev,
          questions: dedupeById([
            ...questions,
            ...prev.questions.filter(
              (q) => !replacingId || !prev.quizzes.find((z) => z.id === replacingId)?.questionIds.includes(q.id)
            ),
          ]),
          quizzes: dedupeById([
            quiz,
            ...prev.quizzes.filter((q) => q.id !== replacingId),
          ]),
        }));
        return quiz.id;
      }

      const mapped = mapGeneratedContentRecord(format, item, sourceId, subjectFallback);
      setState((prev) => ({
        ...prev,
        flashcards: mapped.flashcards
          ? dedupeById([
              ...mapped.flashcards,
              ...prev.flashcards.filter((c) => c.contentId !== replacingId && c.id !== replacingId),
            ])
          : prev.flashcards,
        studyNotes: mapped.studyNotes
          ? dedupeById([
              ...mapped.studyNotes,
              ...prev.studyNotes.filter((n) => n.id !== replacingId),
            ])
          : prev.studyNotes,
        slideDecks: mapped.slideDecks
          ? dedupeById([
              ...mapped.slideDecks,
              ...prev.slideDecks.filter((d) => d.id !== replacingId),
            ])
          : prev.slideDecks,
        infographics: mapped.infographics
          ? dedupeById([
              ...mapped.infographics,
              ...prev.infographics.filter((b) => b.id !== replacingId),
            ])
          : prev.infographics,
        conceptStories: mapped.conceptStories
          ? dedupeById([
              ...mapped.conceptStories,
              ...prev.conceptStories.filter((s) => s.id !== replacingId),
            ])
          : prev.conceptStories,
        studyReports: mapped.studyReports
          ? dedupeById([
              ...mapped.studyReports,
              ...prev.studyReports.filter((r) => r.id !== replacingId),
            ])
          : prev.studyReports,
      }));
      return String(item.id || mapped.studyNotes?.[0]?.id || mapped.slideDecks?.[0]?.id || mapped.infographics?.[0]?.id || mapped.conceptStories?.[0]?.id || mapped.studyReports?.[0]?.id || mapped.flashcards?.[0]?.contentId || `gen-${Date.now()}`);
    },
    []
  );

  const value = useMemo<StudyContextValue>(() => {
    const canSyncToBackend =
      backendConnected &&
      (backendInfo?.persistenceMode !== 'supabase' || Boolean(accessToken));

    const nextReviewFor = (confidence: FlashcardConfidence): string => {
      switch (confidence) {
        case 'new':
          return 'New Card';
        case 'shaky':
          return 'Due Today';
        case 'got-it':
          return 'In 3 days';
        case 'mastered':
          return 'In 7 days';
      }
    };

    return {
      ...state,
      backendConnected,
      backendInfo,
      serverSourceIds,
      syncingWorkspace,
      refreshWorkspace,
      toggleSourceSelection: (sourceId) => {
        setState((prev) => ({
          ...prev,
          sources: prev.sources.map((s) =>
            s.id === sourceId ? { ...s, selected: !s.selected } : s
          ),
        }));
        if (canSyncToBackend && serverSourceIds.includes(sourceId)) {
          apiRequest(`/api/sources/${encodeURIComponent(sourceId)}/toggle`, {
            method: 'PATCH',
            accessToken,
          }).catch(() => {});
        }
      },
      addSource: (sourceInput) => {
        const created: Source = {
          ...sourceInput,
          id: `src-user-${Date.now()}`,
          addedAt: new Date().toISOString().slice(0, 10),
          isDemo: false,
        };
        setState((prev) => ({
          ...prev,
          sources: [created, ...prev.sources],
        }));
        return created;
      },
      deleteSource: async (sourceId) => {
        if (canSyncToBackend && serverSourceIds.includes(sourceId)) {
          await apiRequest(`/api/sources/${encodeURIComponent(sourceId)}`, {
            method: 'DELETE',
            accessToken,
          });
        }
        setServerSourceIds((prev) => prev.filter((id) => id !== sourceId));
        setState((prev) => ({
          ...prev,
          sources: prev.sources.filter((s) => s.id !== sourceId),
        }));
      },
      uploadSourceFile: async ({ file, subject, title, topics }) => {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('subject', subject);
        if (title) formData.append('title', title);
        if (topics) formData.append('topics', topics);

        const res = await apiRequest<{
          source: {
            id: string;
            title: string;
            kind: Source['kind'];
            subject: SubjectArea;
            topics: string[];
            pageCount: number | null;
            chunkCount: number;
            extractedTextLength: number;
            fileSizeBytes: number | null;
            createdAt: string;
            selected: boolean;
            summary: string;
          };
          chunks: SourceChunk[];
        }>('/api/sources/upload', {
          method: 'POST',
          formData,
          accessToken,
        });

        const mapped: Source = {
          id: res.source.id,
          title: res.source.title,
          kind: res.source.kind,
          subject: res.source.subject,
          topics: res.source.topics,
          pageCount: res.source.pageCount,
          chunkCount: res.source.chunkCount,
          extractedTextLength: res.source.extractedTextLength,
          fileSizeBytes: res.source.fileSizeBytes,
          addedAt: res.source.createdAt.slice(0, 10),
          selected: res.source.selected,
          summary: res.source.summary,
          isDemo: false,
        };

        setServerSourceIds((prev) =>
          prev.includes(mapped.id) ? prev : [mapped.id, ...prev]
        );
        setState((prev) => ({
          ...prev,
          sources: dedupeById([mapped, ...prev.sources]),
        }));

        return { source: mapped, chunks: res.chunks };
      },
      fetchSourceChunks: async (sourceId) => {
        const res = await apiRequest<{ chunks: SourceChunk[] }>(
          `/api/sources/${encodeURIComponent(sourceId)}`,
          { accessToken }
        );
        return res.chunks ?? [];
      },
      generateStudioDraft: async (input, options) => {
        const res = await apiRequest<{
          format: StudioFormat;
          draft?: Record<string, unknown>;
          item?: Record<string, unknown>;
          meta: StudioGenerationResult['meta'];
        }>('/api/ai/generate', {
          method: 'POST',
          body: { ...input, save: false },
          accessToken,
          signal: options?.signal,
        });

        const rawDraft = (res.draft ?? res.item ?? {}) as Record<string, unknown>;
        const src = state.sources.find((s) => s.id === input.sourceId);
        const subject = input.subject ?? src?.subject ?? 'Physics';
        const payload =
          res.format === 'quiz'
            ? rawDraft
            : ((rawDraft.payload ?? rawDraft) as Record<string, unknown>);

        const groundingStatus =
          res.meta.groundingStatus ??
          (payload.groundingStatus === 'insufficient_source'
            ? 'insufficient_source'
            : 'grounded');
        const insufficientReason =
          res.meta.insufficientReason ??
          (typeof payload.insufficientReason === 'string'
            ? payload.insufficientReason
            : '');

        return {
          sourceId: input.sourceId,
          format: res.format,
          exam: input.exam || state.preferences.targetExam,
          subject,
          chapter:
            input.chapter ||
            (typeof payload.chapter === 'string' ? payload.chapter : '') ||
            input.topic ||
            src?.topics[0] ||
            'Chapter Focus',
          topic:
            input.topic ||
            (typeof payload.topic === 'string' ? payload.topic : '') ||
            src?.topics[0] ||
            'Study Focus',
          language: input.language || 'English',
          difficulty: input.difficulty || 'Standard',
          providerUsed: res.meta.providerUsed,
          modelId: res.meta.modelId,
          fallbackUsed: res.meta.fallbackUsed,
          attempts: res.meta.attempts,
          groundingStatus,
          insufficientReason,
          chunkRefs: res.meta.chunkRefs ?? [],
          payload,
        };
      },
      saveStudioDraft: async (draft) => {
        const isServerBackedSave =
          canSyncToBackend &&
          (draft.editingSavedId
            ? !draft.editingSavedId.includes('offline')
            : Boolean(draft.sourceId && serverSourceIds.includes(draft.sourceId)));

        if (draft.editingSavedId && isServerBackedSave) {
          if (draft.format === 'quiz') {
            const res = await apiRequest<{ quiz: Record<string, unknown> }>(
              `/api/quizzes/${encodeURIComponent(draft.editingSavedId)}`,
              {
                method: 'PATCH',
                body: {
                  title: String(draft.payload.title ?? 'Generated Quiz'),
                  topic: String(draft.payload.topic ?? draft.topic),
                  description: String(draft.payload.description ?? ''),
                  questions: draft.payload.questions,
                },
                accessToken,
              }
            );
            const savedId = integrateGeneratedArtifact(
              'quiz',
              res.quiz,
              draft.sourceId ?? '',
              draft.subject,
              draft.editingSavedId
            );
            return { savedId, format: 'quiz' };
          }

          const res = await apiRequest<{ item: Record<string, unknown> }>(
            `/api/generated-content/${encodeURIComponent(draft.editingSavedId)}`,
            {
              method: 'PATCH',
              body: {
                title: String(draft.payload.title ?? draft.topic),
                topic: String(draft.payload.topic ?? draft.topic),
                payload: draft.payload,
              },
              accessToken,
            }
          );
          const savedId = integrateGeneratedArtifact(
            draft.format,
            res.item,
            draft.sourceId ?? '',
            draft.subject,
            draft.editingSavedId
          );
          return { savedId, format: draft.format };
        }

        if (!draft.editingSavedId && isServerBackedSave) {
          const res = await apiRequest<{
            format: StudioFormat;
            item: Record<string, unknown>;
          }>('/api/ai/save', {
            method: 'POST',
            body: {
              sourceId: draft.sourceId,
              format: draft.format,
              subject: draft.subject,
              difficulty: draft.difficulty,
              provider:
                draft.providerUsed === 'gemini' ||
                draft.providerUsed === 'groq' ||
                draft.providerUsed === 'mock'
                  ? draft.providerUsed
                  : 'mock',
              modelId: draft.modelId || 'exammastery-mock-v1',
              payload: draft.payload,
            },
            accessToken,
          });
          const savedId = integrateGeneratedArtifact(
            res.format,
            res.item,
            draft.sourceId ?? '',
            draft.subject
          );
          return { savedId, format: res.format };
        }

        // Local browser persistence (offline mode or updating local item)
        const id = draft.editingSavedId || `local-${draft.format}-${Date.now()}`;
        const localItem =
          draft.format === 'quiz'
            ? {
                ...draft.payload,
                id,
                sourceId: draft.sourceId,
                subject: draft.subject,
                difficulty: draft.difficulty,
                provider: draft.providerUsed,
                modelId: draft.modelId,
                chunkRefs: draft.chunkRefs,
                isDemo: false,
              }
            : {
                id,
                sourceId: draft.sourceId,
                contentType: draft.format,
                subject: draft.subject,
                topic: String(draft.payload.topic ?? draft.topic),
                title: String(draft.payload.title ?? draft.topic),
                provider: draft.providerUsed,
                modelId: draft.modelId,
                chunkRefs: draft.chunkRefs,
                payload: draft.payload,
                createdAt: new Date().toISOString(),
                isDemo: false,
              };
        const savedId = integrateGeneratedArtifact(
          draft.format,
          localItem,
          draft.sourceId ?? '',
          draft.subject,
          draft.editingSavedId
        );
        return { savedId, format: draft.format };
      },
      deleteSavedArtifact: async (id, format) => {
        if (canSyncToBackend && !id.startsWith('local-') && !id.includes('offline')) {
          const endpoint =
            format === 'quiz'
              ? `/api/quizzes/${encodeURIComponent(id)}`
              : `/api/generated-content/${encodeURIComponent(id)}`;
          await apiRequest(endpoint, { method: 'DELETE', accessToken }).catch(() => {});
        }
        setState((prev) => {
          if (format === 'quiz') {
            const target = prev.quizzes.find((q) => q.id === id);
            const qIds = new Set(target?.questionIds ?? []);
            return {
              ...prev,
              quizzes: prev.quizzes.filter((q) => q.id !== id),
              questions: prev.questions.filter((q) => !qIds.has(q.id)),
            };
          }
          if (format === 'flashcards') {
            return {
              ...prev,
              flashcards: prev.flashcards.filter(
                (c) => c.contentId !== id && c.id !== id
              ),
            };
          }
          if (format === 'study_note') {
            return {
              ...prev,
              studyNotes: prev.studyNotes.filter((n) => n.id !== id),
            };
          }
          if (format === 'slide_deck') {
            return {
              ...prev,
              slideDecks: prev.slideDecks.filter((d) => d.id !== id),
            };
          }
          if (format === 'infographic') {
            return {
              ...prev,
              infographics: prev.infographics.filter((i) => i.id !== id),
            };
          }
          if (format === 'study_report') {
            return {
              ...prev,
              studyReports: prev.studyReports.filter((r) => r.id !== id),
            };
          }
          return {
            ...prev,
            conceptStories: prev.conceptStories.filter((s) => s.id !== id),
          };
        });
      },
      generateWithStudio: async (input) => {
        const res = await apiRequest<{
          format: StudioFormat;
          item: Record<string, unknown>;
          meta: StudioGenerationResult['meta'];
        }>('/api/ai/generate', {
          method: 'POST',
          body: input,
          accessToken,
        });

        const src = state.sources.find((s) => s.id === input.sourceId);
        integrateGeneratedArtifact(
          res.format,
          res.item,
          input.sourceId,
          input.subject ?? src?.subject ?? 'Physics'
        );

        return {
          format: res.format,
          meta: res.meta,
        };
      },
      generateOfflineDraft: buildOfflineStudioDraft,
      diagnoseMistakeWithAI: async (input) => {
        return apiRequest('/api/ai/diagnose-mistake', {
          method: 'POST',
          body: input,
          accessToken,
        });
      },
      logMistake: (mistakeInput) => {
        const tempId = `mist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const created: Mistake = {
          ...mistakeInput,
          id: tempId,
          loggedAt: new Date().toISOString().slice(0, 10),
          reviewCount: 0,
          consecutiveCorrect: 0,
          isDemo: false,
        };
        const tempSchedId = `sched-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
        const schedule: RevisionSchedule = {
          id: tempSchedId,
          ...createInitialRevisionSchedule(created.id, Date.now(), DEFAULT_REVISION_PATTERN_DAYS),
        };
        setState((prev) => ({
          ...prev,
          mistakes: [created, ...prev.mistakes],
          revisionSchedules: [schedule, ...prev.revisionSchedules],
        }));

        if (canSyncToBackend) {
          apiRequest<{ mistake: Mistake }>('/api/mistakes', {
            method: 'POST',
            body: mistakeInput,
            accessToken,
          })
            .then(async (res) => {
              const serverMistake = res.mistake;
              setState((prev) => ({
                ...prev,
                mistakes: prev.mistakes.map((m) =>
                  m.id === tempId
                    ? { ...serverMistake, loggedAt: String(serverMistake.loggedAt).slice(0, 10) }
                    : m
                ),
              }));
              try {
                const schedRes = await apiRequest<{ schedules: RevisionSchedule[] }>(
                  '/api/revision-schedules',
                  { accessToken }
                );
                setState((prev) => ({
                  ...prev,
                  revisionSchedules: dedupeById([
                    ...(schedRes.schedules ?? []),
                    ...prev.revisionSchedules.filter((s) => s.id !== tempSchedId),
                  ]),
                }));
              } catch {
                // Keep optimistic schedule if schedule refresh fails
              }
            })
            .catch(() => {});
        }
        return created;
      },
      updateMistake: (mistakeId, patch) => {
        setState((prev) => ({
          ...prev,
          mistakes: prev.mistakes.map((m) =>
            m.id === mistakeId
              ? {
                  ...m,
                  ...(patch.status ? { status: patch.status, reviewCount: m.reviewCount + 1 } : {}),
                  ...(patch.lossReason ? { lossReason: patch.lossReason } : {}),
                  ...(patch.diagnosisNote !== undefined
                    ? { diagnosisNote: patch.diagnosisNote }
                    : {}),
                }
              : m
          ),
        }));
        if (canSyncToBackend) {
          apiRequest(`/api/mistakes/${encodeURIComponent(mistakeId)}`, {
            method: 'PATCH',
            body: patch,
            accessToken,
          }).catch(() => {});
        }
      },
      updateMistakeStatus: (mistakeId, status) => {
        setState((prev) => ({
          ...prev,
          mistakes: prev.mistakes.map((m) =>
            m.id === mistakeId
              ? { ...m, status, reviewCount: m.reviewCount + 1 }
              : m
          ),
        }));
        if (canSyncToBackend) {
          apiRequest(`/api/mistakes/${encodeURIComponent(mistakeId)}`, {
            method: 'PATCH',
            body: { status },
            accessToken,
          }).catch(() => {});
        }
      },
      updateMistakeLossReason: (mistakeId, lossReason, diagnosisNote) => {
        setState((prev) => ({
          ...prev,
          mistakes: prev.mistakes.map((m) =>
            m.id === mistakeId
              ? {
                  ...m,
                  lossReason,
                  diagnosisNote: diagnosisNote ?? m.diagnosisNote,
                }
              : m
          ),
        }));
        if (canSyncToBackend) {
          apiRequest(`/api/mistakes/${encodeURIComponent(mistakeId)}`, {
            method: 'PATCH',
            body: { lossReason, diagnosisNote },
            accessToken,
          }).catch(() => {});
        }
      },
      toggleBookmarkQuestion: (questionId) => {
        setState((prev) => {
          const exists = prev.bookmarkedQuestionIds.includes(questionId);
          return {
            ...prev,
            bookmarkedQuestionIds: exists
              ? prev.bookmarkedQuestionIds.filter((id) => id !== questionId)
              : [questionId, ...prev.bookmarkedQuestionIds],
          };
        });
      },
      recordRevisionResult: async (scheduleId, isCorrect) => {
        const currentSched = state.revisionSchedules.find((s) => s.id === scheduleId);
        if (!currentSched) return { mastered: false };
        const { nextSchedule, nextMistakeStatus, mastered } = applyRevisionOutcome(
          currentSched,
          isCorrect,
          Date.now()
        );
        setState((prev) => ({
          ...prev,
          revisionSchedules: prev.revisionSchedules.map((s) =>
            s.id === scheduleId ? nextSchedule : s
          ),
          mistakes: prev.mistakes.map((m) =>
            m.id === currentSched.mistakeId
              ? {
                  ...m,
                  status: nextMistakeStatus,
                  reviewCount: m.reviewCount + 1,
                  consecutiveCorrect: nextSchedule.consecutiveCorrect ?? 0,
                }
              : m
          ),
        }));
        if (canSyncToBackend) {
          if (currentSched.mistakeId) {
            apiRequest(`/api/mistakes/${encodeURIComponent(currentSched.mistakeId)}`, {
              method: 'PATCH',
              body: { status: nextMistakeStatus },
              accessToken,
            }).catch(() => {});
          }
          if (isCorrect) {
            await apiRequest(
              `/api/revision-schedules/${encodeURIComponent(scheduleId)}/complete`,
              { method: 'POST', accessToken }
            ).catch(() => {});
          }
        }
        return { mastered };
      },
      updateRevisionScheduleConfig: (scheduleId, options) => {
        setState((prev) => {
          const target = prev.revisionSchedules.find((s) => s.id === scheduleId);
          if (!target) return prev;
          const updated = modifyRevisionSchedule(target, options, Date.now());
          return {
            ...prev,
            revisionSchedules: prev.revisionSchedules.map((s) =>
              s.id === scheduleId ? updated : s
            ),
            mistakes:
              options.reset && target.mistakeId
                ? prev.mistakes.map((m) =>
                    m.id === target.mistakeId
                      ? { ...m, status: 'Needs Review', consecutiveCorrect: 0 }
                      : m
                  )
                : prev.mistakes,
          };
        });
      },
      generatePerformanceSummary: async (stats) => {
        return apiRequest('/api/ai/performance-summary', {
          method: 'POST',
          body: stats,
          accessToken,
        });
      },
      updateFlashcardConfidence: (cardId, confidence) =>
        setState((prev) => ({
          ...prev,
          flashcards: prev.flashcards.map((fc) =>
            fc.id === cardId
              ? {
                  ...fc,
                  confidence,
                  nextReviewLabel: nextReviewFor(confidence),
                }
              : fc
          ),
        })),
      recordAttempt: (attemptInput) => {
        const tempId = `att-${Date.now()}`;
        const created: TestAttempt = {
          ...attemptInput,
          id: tempId,
          isDemo: false,
        };
        setState((prev) => ({
          ...prev,
          attempts: [created, ...prev.attempts],
        }));
        if (canSyncToBackend) {
          apiRequest<{ attempt: TestAttempt }>('/api/attempts', {
            method: 'POST',
            body: attemptInput,
            accessToken,
          })
            .then((res) => {
              setState((prev) => ({
                ...prev,
                attempts: prev.attempts.map((a) =>
                  a.id === tempId ? res.attempt : a
                ),
              }));
            })
            .catch(() => {});
        }
        return created;
      },
      completeRevisionSchedule: async (scheduleId) => {
        const now = new Date();
        setState((prev) => ({
          ...prev,
          revisionSchedules: prev.revisionSchedules.map((s) => {
            if (s.id !== scheduleId) return s;
            const nextInterval = Math.min(30, s.intervalDays * 2);
            return {
              ...s,
              intervalDays: nextInterval,
              lastReviewedAt: now.toISOString(),
              dueAt: new Date(
                now.getTime() + nextInterval * 24 * 60 * 60 * 1000
              ).toISOString(),
              completed: nextInterval >= 16,
            };
          }),
        }));
        if (canSyncToBackend) {
          await apiRequest(
            `/api/revision-schedules/${encodeURIComponent(scheduleId)}/complete`,
            { method: 'POST', accessToken }
          ).catch(() => {});
        }
      },
      addStudyNote: (noteInput) => {
        const created: StudyNote = {
          ...noteInput,
          id: `note-${Date.now()}`,
          updatedAt: new Date().toISOString().slice(0, 10),
          isDemo: false,
        };
        setState((prev) => ({
          ...prev,
          studyNotes: [created, ...prev.studyNotes],
        }));
        return created;
      },
      addFlashcard: (cardInput) => {
        const created: Flashcard = {
          ...cardInput,
          id: `fc-${Date.now()}`,
          isDemo: false,
        };
        setState((prev) => ({
          ...prev,
          flashcards: [created, ...prev.flashcards],
        }));
        return created;
      },
      updatePreferences: (patch) =>
        setState((prev) => ({
          ...prev,
          preferences: {
            ...prev.preferences,
            ...patch,
          },
        })),
      resetDemoData: () => {
        const fresh = buildInitialState();
        setState(fresh);
        try {
          window.localStorage.removeItem(storageKeyForUser(userId));
        } catch {
          // Ignore
        }
      },
    };
  }, [
    state,
    backendConnected,
    backendInfo,
    serverSourceIds,
    syncingWorkspace,
    refreshWorkspace,
    accessToken,
    integrateGeneratedArtifact,
    userId,
  ]);

  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>;
}

export function useStudy(): StudyContextValue {
  const ctx = useContext(StudyContext);
  if (!ctx) {
    throw new Error('useStudy must be used within a StudyProvider');
  }
  return ctx;
}
