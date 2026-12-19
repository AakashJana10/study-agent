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
} from '../data/demoData';
import { envConfig } from '../config/env';
import { apiRequest } from '../lib/apiClient';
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
  SubjectArea,
  TestAttempt,
} from '../types';

export interface UserPreferences {
  targetExam: string;
  dailyGoalQuestions: number;
  negativeMarkingEnabled: boolean;
  showDemoBanner: boolean;
}

export type StudioFormat =
  | 'quiz'
  | 'flashcards'
  | 'study_note'
  | 'slide_deck'
  | 'infographic'
  | 'concept_story';

export type StudioProviderChoice = 'auto' | 'gemini' | 'groq' | 'mock';

export interface StudioGenerationResult {
  format: StudioFormat;
  meta: {
    providerUsed: string;
    modelId: string;
    fallbackUsed: boolean;
    attempts: number;
    chunkRefs: ChunkRef[];
  };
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
  attempts: TestAttempt[];
  mistakes: Mistake[];
  revisionSchedules: RevisionSchedule[];
  preferences: UserPreferences;
}

interface StudyContextValue extends StudyState {
  backendConnected: boolean;
  toggleSourceSelection: (sourceId: string) => void;
  addSource: (source: Omit<Source, 'id' | 'addedAt' | 'isDemo'>) => Source;
  uploadSourceFile: (input: {
    file: File;
    subject: SubjectArea;
    title?: string;
    topics?: string;
  }) => Promise<{ source: Source; chunks: SourceChunk[] }>;
  fetchSourceChunks: (sourceId: string) => Promise<SourceChunk[]>;
  generateWithStudio: (input: {
    sourceId: string;
    format: StudioFormat;
    subject?: SubjectArea;
    topic?: string;
    difficulty?: DifficultyLevel;
    questionCount?: number;
    provider?: StudioProviderChoice;
    allowFallback?: boolean;
  }) => Promise<StudioGenerationResult>;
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
  updateMistakeStatus: (mistakeId: string, status: MistakeStatus) => void;
  updateMistakeLossReason: (mistakeId: string, lossReason: LossReason, diagnosisNote?: string) => void;
  updateFlashcardConfidence: (cardId: string, confidence: FlashcardConfidence) => void;
  recordAttempt: (attempt: Omit<TestAttempt, 'id' | 'isDemo'>) => TestAttempt;
  completeRevisionSchedule: (scheduleId: string) => Promise<void>;
  addStudyNote: (note: Omit<StudyNote, 'id' | 'updatedAt' | 'isDemo'>) => StudyNote;
  addFlashcard: (card: Omit<Flashcard, 'id' | 'isDemo'>) => Flashcard;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  resetDemoData: () => void;
}

const STORAGE_KEY = 'exammastery_state_v1';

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
    attempts: demoAttempts,
    mistakes: demoMistakes,
    revisionSchedules: [
      {
        id: 'sched-demo-1',
        mistakeId: 'mist-1',
        targetType: 'mistake',
        targetRefId: 'mist-1',
        intervalDays: 1,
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
        intervalDays: 2,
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

function loadPersistedState(): StudyState {
  const fallback = buildInitialState();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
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
  const [state, setState] = useState<StudyState>(loadPersistedState);
  const [backendConnected, setBackendConnected] = useState(false);
  const auth = useOptionalAuth();
  const accessToken = auth?.accessToken ?? null;

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues gracefully
    }
  }, [state]);

  // Probe backend health silently in browser runtime (skipped in Vitest unit tests)
  useEffect(() => {
    if (typeof window === 'undefined' || import.meta.env.MODE === 'test') return;
    let active = true;
    apiRequest<{ status: string }>('/api/health')
      .then((res) => {
        if (active && res.status === 'ok') {
          setBackendConnected(true);
        }
      })
      .catch(() => {
        if (active) setBackendConnected(false);
      });
    return () => {
      active = false;
    };
  }, [accessToken]);

  const integrateGeneratedArtifact = useCallback(
    (
      format: StudioFormat,
      item: Record<string, unknown>,
      sourceId: string,
      subjectFallback: SubjectArea
    ) => {
      const itemSubject = (item.subject as SubjectArea) || subjectFallback;
      const chunkRefs = Array.isArray(item.chunkRefs)
        ? (item.chunkRefs as ChunkRef[])
        : [];
      const provider =
        typeof item.provider === 'string' ? item.provider : 'mock';

      if (format === 'quiz') {
        const rawQuestions = Array.isArray(item.questions)
          ? (item.questions as Question[])
          : [];
        const quiz: Quiz = {
          id: String(item.id || `quiz-${Date.now()}`),
          title: String(item.title || 'Generated Quiz'),
          subject: itemSubject,
          topic: String(item.topic || 'Source Quiz'),
          description: String(item.description || ''),
          difficulty: (item.difficulty as DifficultyLevel) || 'Standard',
          questionIds: rawQuestions.map((q) => q.id),
          estimatedMinutes: Number(item.estimatedMinutes ?? 5),
          provider,
          modelId: typeof item.modelId === 'string' ? item.modelId : undefined,
          chunkRefs,
          isDemo: false,
        };
        setState((prev) => ({
          ...prev,
          questions: [...rawQuestions, ...prev.questions],
          quizzes: [quiz, ...prev.quizzes],
        }));
        return;
      }

      const payload = (item.payload ?? item) as Record<string, unknown>;
      const title = String(item.title || payload.title || 'Generated Study Item');
      const topic = String(item.topic || payload.topic || 'Study Synthesis');

      if (format === 'flashcards') {
        const cardsRaw = Array.isArray(payload.cards)
          ? (payload.cards as Array<Record<string, unknown>>)
          : [];
        const newCards: Flashcard[] = cardsRaw.map((c, idx) => ({
          id: `fc-${Date.now()}-${idx}`,
          sourceId,
          subject: itemSubject,
          topic: String(c.topic || topic),
          front: String(c.front || ''),
          back: String(c.back || ''),
          hint: c.hint ? String(c.hint) : undefined,
          formulaLatex: c.formulaLatex ? String(c.formulaLatex) : undefined,
          confidence: 'new',
          nextReviewLabel: 'New Card',
          sourceChunkIndex:
            typeof c.sourceChunkIndex === 'number' ? c.sourceChunkIndex : undefined,
          isDemo: false,
        }));
        setState((prev) => ({
          ...prev,
          flashcards: [...newCards, ...prev.flashcards],
        }));
      } else if (format === 'study_note') {
        const sectionsRaw = Array.isArray(payload.sections)
          ? (payload.sections as Array<Record<string, unknown>>)
          : [];
        const keyFormulas = Array.isArray(payload.keyFormulas)
          ? (payload.keyFormulas as { label: string; latex: string }[])
          : [];
        const note: StudyNote = {
          id: String(item.id || `note-${Date.now()}`),
          title,
          subject: itemSubject,
          topic,
          summary: String(payload.summary || ''),
          readTimeMinutes: Number(payload.readTimeMinutes ?? 4),
          updatedAt: new Date().toISOString().slice(0, 10),
          keyFormulas,
          sections: sectionsRaw.map((s, idx) => ({
            id: `sec-${Date.now()}-${idx}`,
            title: String(s.title || `Section ${idx + 1}`),
            body: String(s.body || ''),
            formulaLatex: s.formulaLatex ? String(s.formulaLatex) : undefined,
            trapWarning: s.trapWarning ? String(s.trapWarning) : undefined,
            sourceChunkIndex:
              typeof s.sourceChunkIndex === 'number'
                ? s.sourceChunkIndex
                : undefined,
          })),
          chunkRefs,
          provider,
          isDemo: false,
        };
        setState((prev) => ({
          ...prev,
          studyNotes: [note, ...prev.studyNotes],
        }));
      } else if (format === 'slide_deck') {
        const slidesRaw = Array.isArray(payload.slides)
          ? (payload.slides as Array<Record<string, unknown>>)
          : [];
        const deck: SlideDeck = {
          id: String(item.id || `deck-${Date.now()}`),
          title,
          subject: itemSubject,
          topic,
          subtitle: String(payload.subtitle || ''),
          estimatedMinutes: Number(payload.estimatedMinutes ?? 4),
          slides: slidesRaw.map((s, idx) => ({
            id: `slide-${Date.now()}-${idx}`,
            heading: String(s.heading || `Slide ${idx + 1}`),
            keyTakeaway: String(s.keyTakeaway || ''),
            bulletPoints: Array.isArray(s.bulletPoints)
              ? s.bulletPoints.map(String)
              : [],
            formulaLatex: s.formulaLatex ? String(s.formulaLatex) : undefined,
            mistakeWatchout: String(s.mistakeWatchout || ''),
            sourceChunkIndex:
              typeof s.sourceChunkIndex === 'number'
                ? s.sourceChunkIndex
                : undefined,
          })),
          chunkRefs,
          provider,
          isDemo: false,
        };
        setState((prev) => ({
          ...prev,
          slideDecks: [deck, ...prev.slideDecks],
        }));
      } else if (format === 'infographic') {
        const nodesRaw = Array.isArray(payload.nodes)
          ? (payload.nodes as Array<Record<string, unknown>>)
          : [];
        const board: Infographic = {
          id: String(item.id || `info-${Date.now()}`),
          title,
          subject: itemSubject,
          topic,
          subtitle: String(payload.subtitle || ''),
          layoutType:
            (payload.layoutType as Infographic['layoutType']) || 'comparison',
          callout: String(payload.callout || ''),
          leftColumnTitle: payload.leftColumnTitle
            ? String(payload.leftColumnTitle)
            : undefined,
          rightColumnTitle: payload.rightColumnTitle
            ? String(payload.rightColumnTitle)
            : undefined,
          nodes: nodesRaw.map((n, idx) => ({
            id: `node-${Date.now()}-${idx}`,
            title: String(n.title || ''),
            metric: n.metric ? String(n.metric) : undefined,
            detail: String(n.detail || ''),
            formulaLatex: n.formulaLatex ? String(n.formulaLatex) : undefined,
            tone: (n.tone as Infographic['nodes'][0]['tone']) || 'cobalt',
          })),
          comparisonRows: Array.isArray(payload.comparisonRows)
            ? (payload.comparisonRows as Infographic['comparisonRows'])
            : undefined,
          chunkRefs,
          provider,
          isDemo: false,
        };
        setState((prev) => ({
          ...prev,
          infographics: [board, ...prev.infographics],
        }));
      } else if (format === 'concept_story') {
        const chaptersRaw = Array.isArray(payload.chapters)
          ? (payload.chapters as Array<Record<string, unknown>>)
          : [];
        const story: ConceptStory = {
          id: String(item.id || `story-${Date.now()}`),
          title,
          subject: itemSubject,
          topic,
          hook: String(payload.hook || ''),
          readMinutes: Number(payload.readMinutes ?? 3),
          chapters: chaptersRaw.map((c, idx) => ({
            id: `ch-${Date.now()}-${idx}`,
            stage:
              (c.stage as ConceptStory['chapters'][0]['stage']) || 'Intuition',
            title: String(c.title || ''),
            narrative: String(c.narrative || ''),
            mathHighlight: c.mathHighlight ? String(c.mathHighlight) : undefined,
            trapCheck: String(c.trapCheck || ''),
          })),
          chunkRefs,
          provider,
          isDemo: false,
        };
        setState((prev) => ({
          ...prev,
          conceptStories: [story, ...prev.conceptStories],
        }));
      }
    },
    []
  );

  const value = useMemo<StudyContextValue>(() => {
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
      toggleSourceSelection: (sourceId) => {
        setState((prev) => ({
          ...prev,
          sources: prev.sources.map((s) =>
            s.id === sourceId ? { ...s, selected: !s.selected } : s
          ),
        }));
        if (backendConnected) {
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

        setState((prev) => ({
          ...prev,
          sources: [mapped, ...prev.sources],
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
      diagnoseMistakeWithAI: async (input) => {
        return apiRequest('/api/ai/diagnose-mistake', {
          method: 'POST',
          body: input,
          accessToken,
        });
      },
      logMistake: (mistakeInput) => {
        const created: Mistake = {
          ...mistakeInput,
          id: `mist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          loggedAt: new Date().toISOString().slice(0, 10),
          reviewCount: 0,
          isDemo: false,
        };
        const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
        const schedule: RevisionSchedule = {
          id: `sched-${Date.now()}`,
          mistakeId: created.id,
          targetType: 'mistake',
          targetRefId: created.id,
          intervalDays: 1,
          easeFactor: 2.5,
          dueAt: tomorrow,
          lastReviewedAt: null,
          completed: false,
        };
        setState((prev) => ({
          ...prev,
          mistakes: [created, ...prev.mistakes],
          revisionSchedules: [schedule, ...prev.revisionSchedules],
        }));

        if (backendConnected) {
          apiRequest('/api/mistakes', {
            method: 'POST',
            body: mistakeInput,
            accessToken,
          }).catch(() => {});
        }
        return created;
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
        if (backendConnected) {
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
        if (backendConnected) {
          apiRequest(`/api/mistakes/${encodeURIComponent(mistakeId)}`, {
            method: 'PATCH',
            body: { lossReason, diagnosisNote },
            accessToken,
          }).catch(() => {});
        }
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
        const created: TestAttempt = {
          ...attemptInput,
          id: `att-${Date.now()}`,
          isDemo: false,
        };
        setState((prev) => ({
          ...prev,
          attempts: [created, ...prev.attempts],
        }));
        if (backendConnected) {
          apiRequest('/api/attempts', {
            method: 'POST',
            body: attemptInput,
            accessToken,
          }).catch(() => {});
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
        if (backendConnected) {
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
          isDemo: true,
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
          isDemo: true,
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
          window.localStorage.removeItem(STORAGE_KEY);
        } catch {
          // Ignore
        }
      },
    };
  }, [state, backendConnected, accessToken, integrateGeneratedArtifact]);

  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>;
}

export function useStudy(): StudyContextValue {
  const ctx = useContext(StudyContext);
  if (!ctx) {
    throw new Error('useStudy must be used within a StudyProvider');
  }
  return ctx;
}
