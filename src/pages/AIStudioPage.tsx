import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  BarChart3,
  BookOpenText,
  CheckCircle2,
  Cpu,
  Edit3,
  Layers,
  Network,
  NotebookPen,
  Presentation,
  Sparkles,
  Square,
  Target,
  Trash2,
} from 'lucide-react';
import { AuthGate } from '../components/AuthGate';
import {
  AiGeneratedBadge,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  SubjectBadge,
} from '../components/States';
import { StudioDraftWorkbench } from '../components/StudioDraftWorkbench';
import { useOptionalAuth } from '../context/AuthContext';
import {
  useStudy,
  type StudioDraft,
  type StudioFormat,
  type StudioProviderChoice,
} from '../context/StudyContext';
import type { DifficultyLevel, SubjectArea } from '../types';

interface FormatOptionMeta {
  id: StudioFormat;
  label: string;
  desc: string;
  routingHint: string;
  targetRoute: string;
  icon: React.ComponentType<{ className?: string }>;
}

const FORMAT_OPTIONS: FormatOptionMeta[] = [
  {
    id: 'quiz',
    label: 'Practice Question Drill',
    desc: 'MCQs with 4 options, correct answer, KaTeX explanations, difficulty, and chapter.',
    routingHint: 'Source-heavy (Gemini)',
    targetRoute: '/practice',
    icon: Target,
  },
  {
    id: 'flashcards',
    label: 'Active Recall Flashcards',
    desc: 'Front/back recall cards with optional hints and formula blocks.',
    routingHint: 'Fast structured (Groq)',
    targetRoute: '/flashcards',
    icon: Layers,
  },
  {
    id: 'slide_deck',
    label: 'Revision Slide Deck',
    desc: 'Concise slide titles, key bullet points, and formulas for quick review.',
    routingHint: 'Source-heavy (Gemini)',
    targetRoute: '/revision-slides',
    icon: Presentation,
  },
  {
    id: 'study_note',
    label: 'Study Site / Chapter Notes',
    desc: 'Clean study webpage with definitions, formulas, and common mistakes.',
    routingHint: 'Source-heavy (Gemini)',
    targetRoute: '/notes',
    icon: NotebookPen,
  },
  {
    id: 'infographic',
    label: 'SVG Relationship Infographic',
    desc: 'Concise facts and relationships rendered via reusable React/CSS/SVG templates.',
    routingHint: 'Source-heavy (Gemini)',
    targetRoute: '/infographics',
    icon: Network,
  },
  {
    id: 'concept_story',
    label: 'Concept Story / Comic',
    desc: 'Short educational panel scripts with captions, visual icons, and mnemonics.',
    routingHint: 'Source-heavy (Gemini)',
    targetRoute: '/concept-stories',
    icon: BookOpenText,
  },
  {
    id: 'study_report',
    label: 'Study-Summary Report',
    desc: 'Key topics, prerequisites, and ranked revision priorities from the source.',
    routingHint: 'Source-heavy (Gemini)',
    targetRoute: '/reports',
    icon: BarChart3,
  },
];

export function AIStudioPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const auth = useOptionalAuth();
  const {
    sources,
    questions,
    quizzes,
    flashcards,
    studyNotes,
    slideDecks,
    infographics,
    conceptStories,
    studyReports,
    preferences,
    backendConnected,
    backendInfo,
    serverSourceIds,
    generateStudioDraft,
    generateOfflineDraft,
    saveStudioDraft,
    deleteSavedArtifact,
  } = useStudy();

  const requestedSourceId = searchParams.get('sourceId') ?? '';
  const requestedFormat = searchParams.get('format') as StudioFormat | null;
  const initialSource =
    sources.find((s) => s.id === requestedSourceId) ??
    sources.find((s) => s.selected) ??
    sources[0];

  const [selectedSourceId, setSelectedSourceId] = useState<string>(
    initialSource?.id ?? ''
  );
  const [selectedFormat, setSelectedFormat] = useState<StudioFormat>(
    requestedFormat && FORMAT_OPTIONS.some((f) => f.id === requestedFormat)
      ? requestedFormat
      : 'study_note'
  );
  const [exam, setExam] = useState(preferences.targetExam);
  const [subject, setSubject] = useState<SubjectArea>(
    initialSource?.subject ?? 'Physics'
  );
  const [chapter, setChapter] = useState(
    initialSource?.topics[0] ?? 'Core Chapter'
  );
  const [language, setLanguage] = useState('English');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Standard');
  const [itemCount, setItemCount] = useState(3);
  const [providerChoice, setProviderChoice] =
    useState<StudioProviderChoice>('auto');
  const [allowFallback, setAllowFallback] = useState(true);

  const [status, setStatus] = useState<'idle' | 'loading' | 'draft' | 'saved' | 'error'>(
    'idle'
  );
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [duplicateSkippedNote, setDuplicateSkippedNote] = useState('');
  const [draft, setDraft] = useState<StudioDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState<{
    message: string;
    format: StudioFormat;
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const lastFingerprintRef = useRef<string>('');

  const effectiveSource =
    sources.find((s) => s.id === selectedSourceId) ?? sources[0];
  const currentOption =
    FORMAT_OPTIONS.find((f) => f.id === selectedFormat) ?? FORMAT_OPTIONS[0];
  const needsSignInForServerAI = Boolean(
    (auth?.isSupabaseConfigured || backendInfo?.persistenceMode === 'supabase') &&
      !auth?.user
  );

  useEffect(() => {
    if (status !== 'loading') return;
    const timer = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  const handleSourceChange = (nextId: string) => {
    setSelectedSourceId(nextId);
    setDuplicateSkippedNote('');
    const nextSrc = sources.find((s) => s.id === nextId);
    if (nextSrc) {
      setSubject(nextSrc.subject);
      setChapter(nextSrc.topics[0] ?? nextSrc.title);
    }
  };

  const handleCancelGeneration = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    lastFingerprintRef.current = '';
    setStatus('error');
    setErrorMsg('Generation cancelled by user. You can adjust parameters and retry.');
  };

  const handleGenerate = async (forceRegenerate = false) => {
    if (!effectiveSource) return;

    const normalizedChapter =
      chapter.trim() || effectiveSource.topics[0] || effectiveSource.title;
    const requestFingerprint = [
      effectiveSource.id,
      selectedFormat,
      exam.trim() || preferences.targetExam,
      subject,
      normalizedChapter,
      language,
      difficulty,
      itemCount,
      providerChoice,
      String(allowFallback),
    ].join('|');

    if (
      !forceRegenerate &&
      status === 'draft' &&
      draft &&
      lastFingerprintRef.current === requestFingerprint
    ) {
      setDuplicateSkippedNote(
        'Current draft already matches this exact configuration—skipped duplicate AI call. Edit below or click Regenerate to request a new version.'
      );
      return;
    }

    setDuplicateSkippedNote('');
    setElapsedSec(0);
    setErrorMsg('');
    setSavedBanner(null);

    const isServerSource =
      backendConnected && serverSourceIds.includes(effectiveSource.id);

    if (isServerSource) {
      if (needsSignInForServerAI) {
        setErrorMsg(
          'Sign in with your Supabase account to run server AI generation on persisted sources.'
        );
        setStatus('error');
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;
      setStatus('loading');
      try {
        const nextDraft = await generateStudioDraft(
          {
            sourceId: effectiveSource.id,
            format: selectedFormat,
            exam: exam.trim() || preferences.targetExam,
            subject,
            chapter: chapter.trim() || effectiveSource.topics[0] || effectiveSource.title,
            topic: chapter.trim() || effectiveSource.topics[0] || effectiveSource.title,
            language,
            difficulty,
            itemCount,
            questionCount: itemCount,
            provider: providerChoice,
            allowFallback,
          },
          { signal: controller.signal }
        );
        setDraft(nextDraft);
        setStatus('draft');
        lastFingerprintRef.current = requestFingerprint;
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Studio generation failed on server.'
        );
        setStatus('error');
      } finally {
        abortRef.current = null;
      }
      return;
    }

    // Local-only source or offline mode
    if (providerChoice === 'gemini' || providerChoice === 'groq') {
      setErrorMsg(
        backendConnected
          ? `Selected source "${effectiveSource.title}" is a local preview without server-extracted chunks. Upload a PDF/TXT/MD source for live ${providerChoice} generation, or choose Mock Provider.`
          : `Backend API server is not running or server API key for "${providerChoice}" is not configured. Start the Express backend or select Offline Mock mode.`
      );
      setStatus('error');
      return;
    }

    const offlineDraft = generateOfflineDraft({
      source: effectiveSource,
      format: selectedFormat,
      exam: exam.trim() || preferences.targetExam,
      subject,
      chapter: chapter.trim() || effectiveSource.topics[0] || effectiveSource.title,
      topic: chapter.trim() || effectiveSource.topics[0] || effectiveSource.title,
      language,
      difficulty,
      itemCount,
    });
    setDraft(offlineDraft);
    setStatus('draft');
    lastFingerprintRef.current = requestFingerprint;
  };

  const handleSaveDraft = async () => {
    if (!draft) return;
    setSaving(true);
    setErrorMsg('');
    try {
      const saved = await saveStudioDraft(draft);
      const opt = FORMAT_OPTIONS.find((f) => f.id === saved.format);
      setSavedBanner({
        message: `Saved "${String(draft.payload.title ?? draft.topic)}" (${draft.providerUsed}) to ${opt?.label ?? saved.format}. AI-generated—verify before studying.`,
        format: saved.format,
      });
      setDraft(null);
      setStatus('saved');
      lastFingerprintRef.current = '';
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to save generated content.'
      );
      setStatus('error');
    } finally {
      setSaving(false);
    }
  };

  const savedLibraryItems = useMemo(() => {
    const items: Array<{
      id: string;
      format: StudioFormat;
      title: string;
      subject: SubjectArea;
      provider?: string;
      route: string;
      onLoadEdit: () => void;
    }> = [];

    for (const q of quizzes.filter((x) => !x.isDemo)) {
      const quizQuestions = q.questionIds
        .map((id) => questions.find((item) => item.id === id))
        .filter((item): item is NonNullable<typeof item> => Boolean(item));
      items.push({
        id: q.id,
        format: 'quiz',
        title: q.title,
        subject: q.subject,
        provider: q.provider,
        route: '/practice',
        onLoadEdit: () => {
          setSelectedFormat('quiz');
          setDraft({
            editingSavedId: q.id,
            sourceId: q.sourceId ?? null,
            format: 'quiz',
            exam,
            subject: q.subject,
            chapter: q.chapter ?? q.topic,
            topic: q.topic,
            language,
            difficulty: q.difficulty,
            providerUsed: q.provider ?? 'mock',
            modelId: q.modelId ?? 'saved',
            fallbackUsed: false,
            attempts: 1,
            groundingStatus: q.groundingStatus ?? 'grounded',
            insufficientReason: q.insufficientReason ?? '',
            chunkRefs: q.chunkRefs ?? [],
            payload: {
              title: q.title,
              chapter: q.chapter ?? q.topic,
              topic: q.topic,
              description: q.description,
              estimatedMinutes: q.estimatedMinutes,
              groundingStatus: q.groundingStatus ?? 'grounded',
              insufficientReason: q.insufficientReason ?? '',
              chunkRefs: q.chunkRefs ?? [],
              questions: quizQuestions,
            },
          });
          setStatus('draft');
        },
      });
    }

    const seenFlashcardPacks = new Set<string>();
    for (const fc of flashcards.filter((x) => !x.isDemo)) {
      const packId = fc.contentId ?? fc.id;
      if (seenFlashcardPacks.has(packId)) continue;
      seenFlashcardPacks.add(packId);
      const packCards = flashcards.filter((c) => (c.contentId ?? c.id) === packId);
      items.push({
        id: packId,
        format: 'flashcards',
        title: `Flashcards: ${fc.topic} (${packCards.length})`,
        subject: fc.subject,
        provider: fc.provider,
        route: '/flashcards',
        onLoadEdit: () => {
          setSelectedFormat('flashcards');
          setDraft({
            editingSavedId: packId,
            sourceId: fc.sourceId,
            format: 'flashcards',
            exam,
            subject: fc.subject,
            chapter: fc.topic,
            topic: fc.topic,
            language,
            difficulty,
            providerUsed: fc.provider ?? 'mock',
            modelId: 'saved',
            fallbackUsed: false,
            attempts: 1,
            groundingStatus: 'grounded',
            insufficientReason: '',
            chunkRefs: fc.chunkRefs ?? [],
            payload: {
              title: `Flashcards: ${fc.topic}`,
              chapter: fc.topic,
              topic: fc.topic,
              groundingStatus: 'grounded',
              insufficientReason: '',
              chunkRefs: fc.chunkRefs ?? [],
              cards: packCards.map((c) => ({
                topic: c.topic,
                front: c.front,
                back: c.back,
                hint: c.hint ?? '',
                formulaLatex: c.formulaLatex ?? '',
                sourceChunkIndex: c.sourceChunkIndex ?? 0,
              })),
            },
          });
          setStatus('draft');
        },
      });
    }

    for (const n of studyNotes.filter((x) => !x.isDemo)) {
      items.push({
        id: n.id,
        format: 'study_note',
        title: n.title,
        subject: n.subject,
        provider: n.provider,
        route: '/notes',
        onLoadEdit: () => {
          setSelectedFormat('study_note');
          setDraft({
            editingSavedId: n.id,
            sourceId: n.sourceId ?? null,
            format: 'study_note',
            exam,
            subject: n.subject,
            chapter: n.chapter ?? n.topic,
            topic: n.topic,
            language,
            difficulty,
            providerUsed: n.provider ?? 'mock',
            modelId: 'saved',
            fallbackUsed: false,
            attempts: 1,
            groundingStatus: n.groundingStatus ?? 'grounded',
            insufficientReason: n.insufficientReason ?? '',
            chunkRefs: n.chunkRefs ?? [],
            payload: {
              title: n.title,
              chapter: n.chapter ?? n.topic,
              topic: n.topic,
              summary: n.summary,
              readTimeMinutes: n.readTimeMinutes,
              groundingStatus: n.groundingStatus ?? 'grounded',
              insufficientReason: n.insufficientReason ?? '',
              chunkRefs: n.chunkRefs ?? [],
              definitions: n.definitions ?? [{ term: n.topic, definition: n.summary }],
              keyFormulas: n.keyFormulas,
              commonMistakes: n.commonMistakes ?? [
                { mistake: 'Verify boundary conditions', correction: 'Check domain bounds' },
              ],
              sections: n.sections,
            },
          });
          setStatus('draft');
        },
      });
    }

    for (const d of slideDecks.filter((x) => !x.isDemo)) {
      items.push({
        id: d.id,
        format: 'slide_deck',
        title: d.title,
        subject: d.subject,
        provider: d.provider,
        route: '/revision-slides',
        onLoadEdit: () => {
          setSelectedFormat('slide_deck');
          setDraft({
            editingSavedId: d.id,
            sourceId: d.sourceId ?? null,
            format: 'slide_deck',
            exam,
            subject: d.subject,
            chapter: d.chapter ?? d.topic,
            topic: d.topic,
            language,
            difficulty,
            providerUsed: d.provider ?? 'mock',
            modelId: 'saved',
            fallbackUsed: false,
            attempts: 1,
            groundingStatus: d.groundingStatus ?? 'grounded',
            insufficientReason: d.insufficientReason ?? '',
            chunkRefs: d.chunkRefs ?? [],
            payload: {
              title: d.title,
              chapter: d.chapter ?? d.topic,
              topic: d.topic,
              subtitle: d.subtitle,
              estimatedMinutes: d.estimatedMinutes,
              groundingStatus: d.groundingStatus ?? 'grounded',
              insufficientReason: d.insufficientReason ?? '',
              chunkRefs: d.chunkRefs ?? [],
              slides: d.slides,
            },
          });
          setStatus('draft');
        },
      });
    }

    for (const info of infographics.filter((x) => !x.isDemo)) {
      items.push({
        id: info.id,
        format: 'infographic',
        title: info.title,
        subject: info.subject,
        provider: info.provider,
        route: '/infographics',
        onLoadEdit: () => {
          setSelectedFormat('infographic');
          setDraft({
            editingSavedId: info.id,
            sourceId: info.sourceId ?? null,
            format: 'infographic',
            exam,
            subject: info.subject,
            chapter: info.chapter ?? info.topic,
            topic: info.topic,
            language,
            difficulty,
            providerUsed: info.provider ?? 'mock',
            modelId: 'saved',
            fallbackUsed: false,
            attempts: 1,
            groundingStatus: info.groundingStatus ?? 'grounded',
            insufficientReason: info.insufficientReason ?? '',
            chunkRefs: info.chunkRefs ?? [],
            payload: {
              title: info.title,
              chapter: info.chapter ?? info.topic,
              topic: info.topic,
              subtitle: info.subtitle,
              layoutType: info.layoutType,
              callout: info.callout,
              leftColumnTitle: info.leftColumnTitle ?? 'Approach A',
              rightColumnTitle: info.rightColumnTitle ?? 'Approach B',
              groundingStatus: info.groundingStatus ?? 'grounded',
              insufficientReason: info.insufficientReason ?? '',
              chunkRefs: info.chunkRefs ?? [],
              nodes: info.nodes,
              relationships: info.relationships ?? [],
              comparisonRows: info.comparisonRows ?? [],
            },
          });
          setStatus('draft');
        },
      });
    }

    for (const st of conceptStories.filter((x) => !x.isDemo)) {
      items.push({
        id: st.id,
        format: 'concept_story',
        title: st.title,
        subject: st.subject,
        provider: st.provider,
        route: '/concept-stories',
        onLoadEdit: () => {
          setSelectedFormat('concept_story');
          setDraft({
            editingSavedId: st.id,
            sourceId: st.sourceId ?? null,
            format: 'concept_story',
            exam,
            subject: st.subject,
            chapter: st.chapter ?? st.topic,
            topic: st.topic,
            language,
            difficulty,
            providerUsed: st.provider ?? 'mock',
            modelId: 'saved',
            fallbackUsed: false,
            attempts: 1,
            groundingStatus: st.groundingStatus ?? 'grounded',
            insufficientReason: st.insufficientReason ?? '',
            chunkRefs: st.chunkRefs ?? [],
            payload: {
              title: st.title,
              chapter: st.chapter ?? st.topic,
              topic: st.topic,
              hook: st.hook,
              readMinutes: st.readMinutes,
              groundingStatus: st.groundingStatus ?? 'grounded',
              insufficientReason: st.insufficientReason ?? '',
              chunkRefs: st.chunkRefs ?? [],
              chapters: st.chapters,
            },
          });
          setStatus('draft');
        },
      });
    }

    for (const rep of studyReports.filter((x) => !x.isDemo)) {
      items.push({
        id: rep.id,
        format: 'study_report',
        title: rep.title,
        subject: rep.subject,
        provider: rep.provider,
        route: '/reports',
        onLoadEdit: () => {
          setSelectedFormat('study_report');
          setDraft({
            editingSavedId: rep.id,
            sourceId: rep.sourceId ?? null,
            format: 'study_report',
            exam: rep.exam,
            subject: rep.subject,
            chapter: rep.chapter,
            topic: rep.topic,
            language,
            difficulty,
            providerUsed: rep.provider ?? 'mock',
            modelId: 'saved',
            fallbackUsed: false,
            attempts: 1,
            groundingStatus: rep.groundingStatus ?? 'grounded',
            insufficientReason: rep.insufficientReason ?? '',
            chunkRefs: rep.chunkRefs ?? [],
            payload: {
              title: rep.title,
              exam: rep.exam,
              chapter: rep.chapter,
              topic: rep.topic,
              summary: rep.summary,
              groundingStatus: rep.groundingStatus ?? 'grounded',
              insufficientReason: rep.insufficientReason ?? '',
              chunkRefs: rep.chunkRefs ?? [],
              keyTopics: rep.keyTopics,
              prerequisites: rep.prerequisites,
              revisionPriorities: rep.revisionPriorities,
            },
          });
          setStatus('draft');
        },
      });
    }

    return items;
  }, [
    questions,
    quizzes,
    flashcards,
    studyNotes,
    slideDecks,
    infographics,
    conceptStories,
    studyReports,
    exam,
    language,
    difficulty,
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Grounded Study Synthesis"
        title="ExamMastery Study Studio"
        description="Configure exam, subject, chapter, language, difficulty, and item count to generate source-grounded study packs—then preview, edit, regenerate, save, or delete before studying."
        actions={
          <Link
            to="/sources"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-sm font-semibold text-[#141B29] hover:bg-[#F3EFE6]"
          >
            <span>Manage Sources ({sources.length} available)</span>
          </Link>
        }
      />

      {needsSignInForServerAI && (
        <AuthGate
          compact
          title="Sign in to run server AI generation"
          description="Supabase authentication is enabled. Sign in to generate grounded study artifacts from your uploaded sources."
        />
      )}

      {/* Server Provider & Cost-Limit Bar */}
      <section className="study-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#525C6E]">
            <Cpu className="h-4 w-4 text-[#2B59C3]" aria-hidden="true" />
            <span>AI Provider Routing & Token Budget</span>
          </div>
          <p className="mt-0.5 text-xs text-[#525C6E]">
            {backendConnected
              ? 'Connected to Express backend. Max 6 chunks / 12,000 input chars & 2,048 output tokens per run.'
              : 'Offline browser mode active. Choose Mock for deterministic local output or start the Express server.'}
          </p>
          {backendConnected && backendInfo?.ai?.providers && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(['gemini', 'groq', 'mock'] as const).map((key) => {
                const info = backendInfo.ai.providers[key];
                const ready = Boolean(info?.configured);
                return (
                  <span
                    key={key}
                    className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                      ready
                        ? 'border-[#13795B]/30 bg-[#13795B]/10 text-[#13795B]'
                        : 'border-[#E4DFD3] bg-[#FAF8F4] text-[#525C6E]'
                    }`}
                  >
                    {key}: {ready ? info.defaultModel : 'no key'}
                  </span>
                );
              })}
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select AI provider"
            value={providerChoice}
            onChange={(e) => {
              setProviderChoice(e.target.value as StudioProviderChoice);
              if (status === 'error') setStatus('idle');
            }}
            className="max-w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-xs font-bold text-[#141B29]"
          >
            <option value="auto">Auto (Gemini Source-Heavy / Groq Fast)</option>
            <option value="mock">Mock Provider (Offline / No Credits)</option>
            <option value="gemini">Gemini (Manual)</option>
            <option value="groq">Groq (Manual)</option>
          </select>

          <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] px-3 py-2 text-xs font-semibold text-[#141B29]">
            <input
              type="checkbox"
              checked={allowFallback}
              onChange={(e) => setAllowFallback(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#D95D39]"
            />
            <span>Fallback on transient error</span>
          </label>
        </div>
      </section>

      {providerChoice !== 'mock' && (
        <div
          role="note"
          className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-950"
        >
          <span className="font-bold">API usage notice:</span> Live Gemini/Groq generation sends up to
          6 relevant source chunks (12,000 chars max, 2,048 output tokens max) and counts against your
          server API quota. Use <span className="font-mono font-semibold">Mock Provider</span> for
          free offline testing.
        </div>
      )}

      {sources.length === 0 ? (
        <EmptyState
          title="No study sources available"
          description="Upload a PDF, TXT, or Markdown source before generating study materials."
          actionLabel="Go to Sources"
          onAction={() => navigate('/sources')}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* 7 Generator Formats */}
          <div className="space-y-3 lg:col-span-2">
            <h2 className="text-sm font-bold uppercase tracking-wide text-[#525C6E]">
              1. Choose Generator Format (7 Output Types)
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {FORMAT_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = selectedFormat === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedFormat(opt.id)}
                    className={`rounded-2xl border p-4 text-left transition ${
                      active
                        ? 'border-[#D95D39] bg-[#D95D39]/[0.06] ring-1 ring-[#D95D39]'
                        : 'border-[#E4DFD3] bg-white hover:bg-[#FAF8F4]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon
                        className={`h-5 w-5 ${
                          active ? 'text-[#D95D39]' : 'text-[#141B29]'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-bold text-[#141B29]">
                        {opt.label}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#525C6E]">
                      {opt.desc}
                    </p>
                    <div className="mt-2 font-mono text-[10px] font-semibold text-[#2B59C3]">
                      {opt.routingHint}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Configuration Form */}
          <div className="study-card flex flex-col justify-between p-5">
            <div className="space-y-3.5">
              <h2 className="text-sm font-bold uppercase tracking-wide text-[#525C6E]">
                2. Source & Generation Config
              </h2>

              <label className="block text-xs font-semibold text-[#525C6E]">
                Source Material (Uploaded or Demo)
                <select
                  aria-label="Target study source"
                  value={effectiveSource?.id ?? ''}
                  onChange={(e) => handleSourceChange(e.target.value)}
                  className="mt-1 w-full max-w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-xs font-semibold text-[#141B29]"
                >
                  {sources.map((src) => (
                    <option key={src.id} value={src.id}>
                      {src.isDemo ? '[Demo] ' : '[Uploaded] '}
                      {src.title}
                    </option>
                  ))}
                </select>
              </label>

              {effectiveSource && (
                <div className="rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <SubjectBadge subject={effectiveSource.subject} />
                    <span className="font-mono text-[11px] text-[#525C6E]">
                      {effectiveSource.chunkCount
                        ? `${effectiveSource.chunkCount} chunks`
                        : effectiveSource.kind}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[#525C6E] line-clamp-2">
                    {effectiveSource.summary}
                  </p>
                </div>
              )}

              <div className="grid gap-2.5 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-[#525C6E]">
                  Exam
                  <input
                    type="text"
                    aria-label="Exam target"
                    value={exam}
                    onChange={(e) => setExam(e.target.value)}
                    placeholder="JEE / NEET / AP"
                    className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-xs text-[#141B29]"
                  />
                </label>

                <label className="block text-xs font-semibold text-[#525C6E]">
                  Subject
                  <select
                    aria-label="Studio subject"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value as SubjectArea)}
                    className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-xs text-[#141B29]"
                  >
                    <option value="Physics">Physics</option>
                    <option value="Mathematics">Mathematics</option>
                    <option value="Chemistry">Chemistry</option>
                    <option value="Biology">Biology</option>
                  </select>
                </label>
              </div>

              <label className="block text-xs font-semibold text-[#525C6E]">
                Chapter / Topic Focus
                <input
                  type="text"
                  aria-label="Chapter or topic"
                  value={chapter}
                  onChange={(e) => setChapter(e.target.value)}
                  placeholder="e.g. Electrostatics & Gauss Law"
                  className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-xs text-[#141B29]"
                />
              </label>

              <div className="grid gap-2.5 sm:grid-cols-3">
                <label className="block text-xs font-semibold text-[#525C6E]">
                  Language
                  <select
                    aria-label="Output language"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-2.5 py-2 text-xs text-[#141B29]"
                  >
                    <option value="English">English</option>
                    <option value="Hindi">Hindi</option>
                    <option value="Spanish">Spanish</option>
                    <option value="French">French</option>
                    <option value="German">German</option>
                  </select>
                </label>

                <label className="block text-xs font-semibold text-[#525C6E]">
                  Difficulty
                  <select
                    aria-label="Difficulty level"
                    value={difficulty}
                    onChange={(e) =>
                      setDifficulty(e.target.value as DifficultyLevel)
                    }
                    className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-2.5 py-2 text-xs text-[#141B29]"
                  >
                    <option value="Foundation">Foundation</option>
                    <option value="Standard">Standard</option>
                    <option value="Challenge">Challenge</option>
                  </select>
                </label>

                <label className="block text-xs font-semibold text-[#525C6E]">
                  Items (1–6)
                  <input
                    type="number"
                    min={1}
                    max={6}
                    aria-label="Number of items"
                    value={itemCount}
                    onChange={(e) =>
                      setItemCount(
                        Math.min(6, Math.max(1, Number(e.target.value) || 3))
                      )
                    }
                    className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-2.5 py-2 text-xs text-[#141B29]"
                  />
                </label>
              </div>
            </div>

            <div className="mt-5 space-y-2">
              {status === 'loading' ? (
                <button
                  type="button"
                  onClick={handleCancelGeneration}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-rose-800"
                >
                  <Square className="h-4 w-4" aria-hidden="true" />
                  <span>Cancel Generation ({elapsedSec}s)</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleGenerate(false)}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#D95D39] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#B84422]"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>Generate {currentOption.label.split('/')[0].trim()}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {duplicateSkippedNote && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-[#2B59C3]/30 bg-[#2B59C3]/8 px-4 py-2.5 text-xs font-medium text-[#141B29]"
        >
          {duplicateSkippedNote}
        </div>
      )}

      {status === 'loading' && (
        <LoadingState
          title={`Generating ${currentOption.label} (${elapsedSec}s)…`}
          description="Step 1: Grounding bounded source chunks · Step 2: Validating JSON schema · Step 3: Sanitizing KaTeX & text. Click Cancel above to abort."
        />
      )}

      {status === 'error' && (
        <div className="space-y-2">
          <ErrorState
            title="Generation failed"
            description={errorMsg}
            retryLabel="Switch to Mock Provider"
            onRetry={() => {
              setProviderChoice('mock');
              setStatus('idle');
              setErrorMsg('');
            }}
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void handleGenerate(true)}
              className="rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-xs font-bold text-[#141B29] hover:bg-[#FAF8F4]"
            >
              Retry with Current Provider
            </button>
          </div>
        </div>
      )}

      {status === 'draft' && draft && (
        <StudioDraftWorkbench
          draft={draft}
          saving={saving}
          onChange={setDraft}
          onRegenerate={() => void handleGenerate(true)}
          onSave={handleSaveDraft}
          onDiscard={() => {
            lastFingerprintRef.current = '';
            setDuplicateSkippedNote('');
            setDraft(null);
            setStatus('idle');
          }}
        />
      )}

      {status === 'saved' && savedBanner && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#13795B]/30 bg-[#13795B]/8 p-4"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 text-[#13795B]" aria-hidden="true" />
            <span className="text-sm font-semibold text-[#141B29]">
              {savedBanner.message}
            </span>
          </div>
          <Link
            to={
              FORMAT_OPTIONS.find((f) => f.id === savedBanner.format)?.targetRoute ??
              '/'
            }
            className="rounded-xl bg-[#13795B] px-4 py-2 text-xs font-bold text-white hover:bg-[#0F6149]"
          >
            Open {FORMAT_OPTIONS.find((f) => f.id === savedBanner.format)?.label} →
          </Link>
        </div>
      )}

      {/* Saved AI-Generated Studio Library */}
      {savedLibraryItems.length > 0 && (
        <section className="study-card space-y-4 p-5" aria-label="Saved generated studio library">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#141B29]">
                Saved AI Studio Library ({savedLibraryItems.length})
              </h2>
              <p className="text-xs text-[#525C6E]">
                Connected directly to feature workspaces. Preview, edit, or delete saved items anytime.
              </p>
            </div>
            <AiGeneratedBadge />
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {savedLibraryItems.map((item) => (
              <div
                key={`${item.format}-${item.id}`}
                className="flex flex-col justify-between gap-3 rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] p-4"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <SubjectBadge subject={item.subject} />
                    <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-[#2B59C3] border border-[#E4DFD3]">
                      {item.format}
                    </span>
                    {item.provider && (
                      <span className="font-mono text-[10px] text-[#525C6E]">
                        {item.provider}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-[#141B29]">
                    {item.title}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4DFD3] pt-2.5">
                  <Link
                    to={item.route}
                    className="text-xs font-bold text-[#13795B] hover:underline"
                  >
                    Open in Workspace →
                  </Link>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={item.onLoadEdit}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E4DFD3] bg-white px-2.5 py-1 text-[11px] font-bold text-[#141B29]"
                    >
                      <Edit3 className="h-3 w-3" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSavedArtifact(item.id, item.format)}
                      aria-label={`Delete ${item.title}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
