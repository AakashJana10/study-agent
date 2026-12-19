import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BookOpenText,
  CheckCircle2,
  Cpu,
  Layers,
  Network,
  NotebookPen,
  Presentation,
  Sparkles,
  Target,
} from 'lucide-react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  SubjectBadge,
} from '../components/States';
import {
  useStudy,
  type StudioFormat,
  type StudioGenerationResult,
  type StudioProviderChoice,
} from '../context/StudyContext';

export function AIStudioPage() {
  const navigate = useNavigate();
  const {
    sources,
    backendConnected,
    generateWithStudio,
    addStudyNote,
    addFlashcard,
  } = useStudy();
  const activeSources = sources.filter((s) => s.selected);

  const [selectedSourceId, setSelectedSourceId] = useState<string>(
    activeSources[0]?.id ?? ''
  );
  const [providerChoice, setProviderChoice] =
    useState<StudioProviderChoice>('auto');
  const [allowFallback, setAllowFallback] = useState(true);
  const [selectedFormat, setSelectedFormat] =
    useState<StudioFormat>('study_note');
  const [focusTopic, setFocusTopic] = useState('High-Trap Sign & Formula Checks');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>(
    'idle'
  );
  const [errorMsg, setErrorMsg] = useState('');
  const [generatedMessage, setGeneratedMessage] = useState('');
  const [lastMeta, setLastMeta] = useState<StudioGenerationResult['meta'] | null>(
    null
  );

  const formatOptions: {
    id: StudioFormat;
    label: string;
    desc: string;
    routingHint: string;
    targetRoute: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: 'study_note',
      label: 'Study Site / Formula Note',
      desc: 'Create a structured cheat-sheet with KaTeX blocks and trap warnings.',
      routingHint: 'Source-heavy (Gemini)',
      targetRoute: '/notes',
      icon: NotebookPen,
    },
    {
      id: 'flashcards',
      label: 'Active Recall Flashcards',
      desc: 'Distill common mark-loss rules into front/back recall cards.',
      routingHint: 'Fast structured (Groq)',
      targetRoute: '/flashcards',
      icon: Layers,
    },
    {
      id: 'quiz',
      label: 'Practice Question Drill',
      desc: 'Generate instant-checking MCQs with traps and chunk citations.',
      routingHint: 'Source-heavy (Gemini)',
      targetRoute: '/practice',
      icon: Target,
    },
    {
      id: 'slide_deck',
      label: 'Revision Slide Deck',
      desc: 'Concise swipeable visual cards for last-mile formula scanning.',
      routingHint: 'Source-heavy (Gemini)',
      targetRoute: '/revision-slides',
      icon: Presentation,
    },
    {
      id: 'infographic',
      label: 'Comparison Infographic',
      desc: 'Contrast easily confused rules and mark-loss patterns visually.',
      routingHint: 'Source-heavy (Gemini)',
      targetRoute: '/infographics',
      icon: Network,
    },
    {
      id: 'concept_story',
      label: 'Concept Story',
      desc: 'Step-by-step intuition narrative exposing hidden exam twists.',
      routingHint: 'Source-heavy (Gemini)',
      targetRoute: '/concept-stories',
      icon: BookOpenText,
    },
  ];

  const effectiveSource =
    activeSources.find((s) => s.id === selectedSourceId) ?? activeSources[0];
  const currentOption = formatOptions.find((f) => f.id === selectedFormat)!;

  const handleGenerate = async () => {
    if (!effectiveSource) return;
    setErrorMsg('');
    setLastMeta(null);

    if (backendConnected) {
      setStatus('loading');
      try {
        const result = await generateWithStudio({
          sourceId: effectiveSource.id,
          format: selectedFormat,
          subject: effectiveSource.subject,
          topic: focusTopic.trim() || effectiveSource.topics[0] || effectiveSource.title,
          difficulty: 'Standard',
          questionCount: 3,
          provider: providerChoice,
          allowFallback,
        });
        setLastMeta(result.meta);
        setGeneratedMessage(
          `Generated ${currentOption.label} via ${result.meta.providerUsed} (${result.meta.modelId})${
            result.meta.fallbackUsed ? ' using fallback' : ''
          }.`
        );
        setStatus('success');
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Studio generation failed on server.'
        );
        setStatus('error');
      }
      return;
    }

    // Standalone browser preview fallback when Express server is not running
    if (providerChoice === 'gemini' || providerChoice === 'groq') {
      setErrorMsg(
        `Backend API server is not running or server API key for "${providerChoice}" is not configured. Start the Express backend or select Offline Mock mode.`
      );
      setStatus('error');
      return;
    }

    setStatus('loading');
    window.setTimeout(() => {
      if (selectedFormat === 'study_note') {
        addStudyNote({
          title: `Generated Demo Note: ${focusTopic}`,
          subject: effectiveSource.subject,
          topic: effectiveSource.topics[0] ?? 'Core Synthesis',
          summary: `Built offline from "${effectiveSource.title}".`,
          readTimeMinutes: 3,
          keyFormulas: [
            {
              label: 'Verification Check',
              latex: '\\text{Check Units} \\;\\&\\; \\text{Boundary Conditions}',
            },
          ],
          sections: [
            {
              id: `gen-sec-${Date.now()}`,
              title: `1. ${focusTopic}`,
              body: `Synthesized offline from "${effectiveSource.title}". Check sign conventions, denominator conditions, and symmetric bounds before locking your option.`,
              formulaLatex: '\\Delta_{\\text{distinct}} = b^2 - 4ac > 0',
              trapWarning:
                'Always re-read the final question clause for qualifiers like "distinct", "maximum", or "given that".',
            },
          ],
        });
        setGeneratedMessage(
          'Created a demonstration Study Note offline inside Notes / Study Sites.'
        );
      } else if (selectedFormat === 'flashcards') {
        addFlashcard({
          sourceId: effectiveSource.id,
          subject: effectiveSource.subject,
          topic: effectiveSource.topics[0] ?? 'Generated Recall',
          front: `Demo Studio Card (${focusTopic}): What must you verify before finalizing your answer in ${effectiveSource.subject}?`,
          back: 'Check factor of 2 / 1/2 constants, strict vs inclusive inequalities, and whether the prompt asks for x or x².',
          hint: 'Take 3 seconds for a boundary & unit audit.',
          formulaLatex: '\\text{Setup} \\to \\text{Units} \\to \\text{Boundary Check}',
          confidence: 'new',
          nextReviewLabel: 'New Card',
        });
        setGeneratedMessage(
          'Added an active-recall card offline to your Flashcards deck.'
        );
      } else {
        setGeneratedMessage(
          `Prepared ${currentOption.label} offline from "${effectiveSource.title}".`
        );
      }
      setStatus('success');
    }, 200);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Written & Visual Generation"
        title="ExamMastery Study Studio"
        description="Transform uploaded PDF/TXT/Markdown sources or demo sheets into structured practice quizzes, flashcards, slides, study sites, infographics, and concept stories. Keys stay strictly on the server."
        actions={
          <Link
            to="/sources"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-sm font-semibold text-[#141B29] hover:bg-[#F3EFE6]"
          >
            <span>Manage Sources ({activeSources.length} active)</span>
          </Link>
        }
      />

      {/* Server Provider & Routing Bar */}
      <section className="study-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#525C6E]">
            <Cpu className="h-4 w-4 text-[#2B59C3]" aria-hidden="true" />
            <span>AI Provider Selection</span>
          </div>
          <p className="mt-0.5 text-xs text-[#525C6E]">
            {backendConnected
              ? 'Connected to Express backend. Auto routes source-heavy outputs to Gemini and fast structured tasks to Groq.'
              : 'Offline browser mode active. Choose Mock for deterministic local output or start the Express server.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select AI provider"
            value={providerChoice}
            onChange={(e) => {
              setProviderChoice(e.target.value as StudioProviderChoice);
              if (status === 'error') setStatus('idle');
            }}
            className="rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-xs font-bold text-[#141B29]"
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

      {activeSources.length === 0 ? (
        <EmptyState
          title="No active sources selected"
          description="Select or upload at least one PDF, TXT, or Markdown source before generating study materials."
          actionLabel="Go to Sources"
          onAction={() => navigate('/sources')}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Format Picker */}
          <div className="space-y-3 lg:col-span-2">
            <h2 className="text-sm font-bold uppercase tracking-wide text-[#525C6E]">
              1. Choose Text or Visual Format
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {formatOptions.map((opt) => {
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
                    <div className="flex items-center justify-between gap-2">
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

          {/* Source & Trigger Panel */}
          <div className="study-card flex flex-col justify-between p-5">
            <div className="space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wide text-[#525C6E]">
                2. Primary Source ({activeSources.length} active)
              </h2>

              <label className="block text-xs font-semibold text-[#525C6E]">
                Target Source
                <select
                  aria-label="Target study source"
                  value={effectiveSource?.id ?? ''}
                  onChange={(e) => setSelectedSourceId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-xs font-semibold text-[#141B29]"
                >
                  {activeSources.map((src) => (
                    <option key={src.id} value={src.id}>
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
                  <p className="mt-1.5 text-[#525C6E] line-clamp-3">
                    {effectiveSource.summary}
                  </p>
                </div>
              )}

              <label className="block text-xs font-semibold text-[#525C6E]">
                Focus angle
                <input
                  type="text"
                  value={focusTopic}
                  onChange={(e) => setFocusTopic(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm text-[#141B29]"
                />
              </label>
            </div>

            <button
              type="button"
              disabled={status === 'loading'}
              onClick={handleGenerate}
              className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#D95D39] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#B84422] disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Generate {currentOption.label.split('/')[0].trim()}</span>
            </button>
          </div>
        </div>
      )}

      {status === 'loading' && (
        <LoadingState
          title="Generating structured JSON study output…"
          description="Isolating source chunks as untrusted study material, validating Zod schema, and sanitizing output."
        />
      )}

      {status === 'error' && (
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
      )}

      {status === 'success' && (
        <div
          role="status"
          aria-live="polite"
          className="space-y-3 rounded-2xl border border-[#13795B]/30 bg-[#13795B]/8 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-[#13795B]" aria-hidden="true" />
              <span className="text-sm font-semibold text-[#141B29]">
                {generatedMessage}
              </span>
            </div>
            <Link
              to={currentOption.targetRoute}
              className="rounded-xl bg-[#13795B] px-4 py-2 text-xs font-bold text-white hover:bg-[#0F6149]"
            >
              Open {currentOption.label} →
            </Link>
          </div>

          {lastMeta?.chunkRefs && lastMeta.chunkRefs.length > 0 && (
            <div className="border-t border-[#13795B]/20 pt-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wide text-[#13795B]">
                Preserved Source Chunk References
              </div>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {lastMeta.chunkRefs.map((ref, i) => (
                  <span
                    key={i}
                    className="rounded-lg border border-[#E4DFD3] bg-white px-2.5 py-1 text-[11px] text-[#2D3648]"
                  >
                    <strong className="font-mono">
                      Chunk #{ref.chunkIndex}
                      {ref.pageNumber ? ` (p.${ref.pageNumber})` : ''}:
                    </strong>{' '}
                    {ref.excerpt.slice(0, 75)}…
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
