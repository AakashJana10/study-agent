import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Edit3,
  Eye,
  RefreshCw,
  Save,
  Trash2,
} from 'lucide-react';
import { mapGeneratedContentRecord, mapQuizRecord, type StudioDraft } from '../lib/studioMappers';
import { ConceptStoryPanelCard } from './ConceptStoryPanelCard';
import { InfographicRenderer } from './InfographicRenderer';
import { MathBlock, MathText } from './MathText';
import { AiGeneratedBadge, ChunkRefList, SubjectBadge } from './States';
import { StudyNoteRenderer } from './StudyNoteRenderer';
import { StudyReportRenderer } from './StudyReportRenderer';

interface StudioDraftWorkbenchProps {
  draft: StudioDraft;
  saving: boolean;
  onChange: (next: StudioDraft) => void;
  onRegenerate: () => void;
  onSave: () => Promise<void>;
  onDiscard: () => void;
}

export function StudioDraftWorkbench({
  draft,
  saving,
  onChange,
  onRegenerate,
  onSave,
  onDiscard,
}: StudioDraftWorkbenchProps) {
  const [mode, setMode] = useState<'preview' | 'edit'>('preview');

  const updatePayload = (patch: Record<string, unknown>) => {
    onChange({
      ...draft,
      payload: { ...draft.payload, ...patch },
    });
  };

  const renderPreview = () => {
    if (draft.format === 'quiz') {
      const { quiz, questions } = mapQuizRecord(
        {
          ...draft.payload,
          id: draft.editingSavedId || 'preview-quiz',
          subject: draft.subject,
          difficulty: draft.difficulty,
          provider: draft.providerUsed,
          modelId: draft.modelId,
          chunkRefs: draft.chunkRefs,
          isDemo: false,
        },
        draft.subject
      );
      return (
        <div className="space-y-4">
          <div className="border-b border-[#EFEAE0] pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <SubjectBadge subject={quiz.subject} />
              {quiz.chapter && (
                <span className="rounded-md bg-[#F3EFE6] px-2 py-0.5 text-xs font-semibold text-[#2D3648]">
                  {quiz.chapter}
                </span>
              )}
              <AiGeneratedBadge />
            </div>
            <h3 className="mt-2 text-lg font-extrabold text-[#141B29]">{quiz.title}</h3>
            <p className="mt-1 text-xs text-[#525C6E]">{quiz.description}</p>
          </div>
          {questions.map((q, idx) => (
            <div
              key={q.id || idx}
              className="rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] p-4 space-y-2.5 text-xs"
            >
              <div className="flex items-center justify-between font-mono text-[11px] font-bold text-[#525C6E]">
                <span>
                  Q{idx + 1} · {q.difficulty} · {q.chapter || quiz.chapter}
                </span>
                <span>Correct: {q.correctOptionId.toUpperCase()}</span>
              </div>
              <div className="text-sm font-semibold text-[#141B29]">
                <MathText text={q.prompt} />
              </div>
              <ul className="grid gap-1.5 sm:grid-cols-2">
                {q.options.map((o) => (
                  <li
                    key={o.id}
                    className={`rounded-lg border px-3 py-2 ${
                      o.id === q.correctOptionId
                        ? 'border-[#13795B]/40 bg-[#13795B]/10 font-semibold text-[#13795B]'
                        : 'border-[#E4DFD3] bg-white text-[#2D3648]'
                    }`}
                  >
                    <strong>{o.label}:</strong> <MathText text={o.text} />
                  </li>
                ))}
              </ul>
              <p className="text-[#525C6E]">
                <strong className="text-[#141B29]">Explanation:</strong>{' '}
                <MathText text={q.explanation} />
              </p>
            </div>
          ))}
        </div>
      );
    }

    const mapped = mapGeneratedContentRecord(
      draft.format,
      {
        id: draft.editingSavedId || 'preview-item',
        sourceId: draft.sourceId,
        subject: draft.subject,
        topic: draft.topic,
        title: String(draft.payload.title ?? draft.topic),
        provider: draft.providerUsed,
        chunkRefs: draft.chunkRefs,
        payload: draft.payload,
        isDemo: false,
      },
      draft.sourceId ?? '',
      draft.subject
    );

    if (mapped.studyNotes?.[0]) {
      return <StudyNoteRenderer note={mapped.studyNotes[0]} />;
    }
    if (mapped.infographics?.[0]) {
      return <InfographicRenderer board={mapped.infographics[0]} />;
    }
    if (mapped.studyReports?.[0]) {
      return <StudyReportRenderer report={mapped.studyReports[0]} />;
    }
    if (mapped.conceptStories?.[0]) {
      const story = mapped.conceptStories[0];
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <SubjectBadge subject={story.subject} />
            <AiGeneratedBadge />
          </div>
          <h3 className="text-lg font-extrabold text-[#141B29]">{story.title}</h3>
          <p className="text-xs italic text-[#525C6E]">
            <MathText text={story.hook} />
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            {story.chapters.map((ch, idx) => (
              <ConceptStoryPanelCard key={ch.id} chapter={ch} panelNumber={idx + 1} />
            ))}
          </div>
        </div>
      );
    }
    if (mapped.flashcards) {
      return (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <SubjectBadge subject={draft.subject} />
            <AiGeneratedBadge />
            <span className="font-mono text-xs text-[#525C6E]">
              {mapped.flashcards.length} card(s)
            </span>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {mapped.flashcards.map((fc, idx) => (
              <div
                key={fc.id || idx}
                className="rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] p-4 space-y-2 text-xs"
              >
                <div className="font-mono text-[11px] font-bold text-[#2B59C3]">
                  Card #{idx + 1} · {fc.topic}
                </div>
                <div className="font-bold text-[#141B29]">
                  <MathText text={fc.front} />
                </div>
                <div className="border-t border-[#E4DFD3] pt-2 text-[#2D3648]">
                  <strong>Back:</strong> <MathText text={fc.back} />
                </div>
                {fc.hint && (
                  <div className="text-amber-800">
                    <strong>Hint:</strong> <MathText text={fc.hint} />
                  </div>
                )}
                {fc.formulaLatex && <MathBlock latex={fc.formulaLatex} />}
              </div>
            ))}
          </div>
        </div>
      );
    }
    if (mapped.slideDecks?.[0]) {
      const deck = mapped.slideDecks[0];
      return (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <SubjectBadge subject={deck.subject} />
            <AiGeneratedBadge />
          </div>
          <h3 className="text-lg font-extrabold text-[#141B29]">{deck.title}</h3>
          <div className="grid gap-3 md:grid-cols-2">
            {deck.slides.map((s, idx) => (
              <div
                key={s.id || idx}
                className="rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] p-4 space-y-2 text-xs"
              >
                <div className="font-bold text-[#141B29]">{s.heading}</div>
                <p className="font-semibold text-[#2B59C3]">
                  <MathText text={s.keyTakeaway} />
                </p>
                <ul className="list-disc pl-4 space-y-1 text-[#2D3648]">
                  {s.bulletPoints.map((bp, i) => (
                    <li key={i}>
                      <MathText text={bp} />
                    </li>
                  ))}
                </ul>
                {s.formulaLatex && <MathBlock latex={s.formulaLatex} />}
              </div>
            ))}
          </div>
        </div>
      );
    }
    return null;
  };

  const renderEditor = () => {
    const title = String(draft.payload.title ?? '');
    const chapter = String(draft.payload.chapter ?? draft.chapter ?? '');

    return (
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-[#525C6E]">
            Title
            <input
              type="text"
              aria-label="Edit draft title"
              value={title}
              onChange={(e) => updatePayload({ title: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm text-[#141B29]"
            />
          </label>
          <label className="block text-xs font-semibold text-[#525C6E]">
            Chapter
            <input
              type="text"
              aria-label="Edit draft chapter"
              value={chapter}
              onChange={(e) => {
                onChange({
                  ...draft,
                  chapter: e.target.value,
                  payload: { ...draft.payload, chapter: e.target.value },
                });
              }}
              className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm text-[#141B29]"
            />
          </label>
        </div>

        {typeof draft.payload.summary === 'string' && (
          <label className="block text-xs font-semibold text-[#525C6E]">
            Summary
            <textarea
              rows={2}
              aria-label="Edit draft summary"
              value={draft.payload.summary}
              onChange={(e) => updatePayload({ summary: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm text-[#141B29]"
            />
          </label>
        )}

        {draft.format === 'quiz' && Array.isArray(draft.payload.questions) && (
          <div className="space-y-3">
            {(draft.payload.questions as Array<Record<string, unknown>>).map((q, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] p-3.5 space-y-2 text-xs"
              >
                <div className="font-bold text-[#141B29]">Question {idx + 1}</div>
                <textarea
                  rows={2}
                  aria-label={`Edit question ${idx + 1} prompt`}
                  value={String(q.prompt ?? '')}
                  onChange={(e) => {
                    const next = [...(draft.payload.questions as Array<Record<string, unknown>>)];
                    next[idx] = { ...q, prompt: e.target.value };
                    updatePayload({ questions: next });
                  }}
                  className="w-full rounded-lg border border-[#E4DFD3] bg-white px-2.5 py-1.5 text-xs"
                />
                <textarea
                  rows={2}
                  aria-label={`Edit question ${idx + 1} explanation`}
                  value={String(q.explanation ?? '')}
                  onChange={(e) => {
                    const next = [...(draft.payload.questions as Array<Record<string, unknown>>)];
                    next[idx] = { ...q, explanation: e.target.value };
                    updatePayload({ questions: next });
                  }}
                  className="w-full rounded-lg border border-[#E4DFD3] bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            ))}
          </div>
        )}

        {draft.format === 'flashcards' && Array.isArray(draft.payload.cards) && (
          <div className="space-y-3">
            {(draft.payload.cards as Array<Record<string, unknown>>).map((c, idx) => (
              <div
                key={idx}
                className="grid gap-2 rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] p-3.5 text-xs sm:grid-cols-2"
              >
                <input
                  type="text"
                  aria-label={`Edit card ${idx + 1} front`}
                  value={String(c.front ?? '')}
                  onChange={(e) => {
                    const next = [...(draft.payload.cards as Array<Record<string, unknown>>)];
                    next[idx] = { ...c, front: e.target.value };
                    updatePayload({ cards: next });
                  }}
                  className="rounded-lg border border-[#E4DFD3] bg-white px-2.5 py-1.5"
                />
                <input
                  type="text"
                  aria-label={`Edit card ${idx + 1} back`}
                  value={String(c.back ?? '')}
                  onChange={(e) => {
                    const next = [...(draft.payload.cards as Array<Record<string, unknown>>)];
                    next[idx] = { ...c, back: e.target.value };
                    updatePayload({ cards: next });
                  }}
                  className="rounded-lg border border-[#E4DFD3] bg-white px-2.5 py-1.5"
                />
              </div>
            ))}
          </div>
        )}

        {draft.format === 'study_note' && Array.isArray(draft.payload.sections) && (
          <div className="space-y-3">
            {(draft.payload.sections as Array<Record<string, unknown>>).map((s, idx) => (
              <div
                key={idx}
                className="space-y-2 rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] p-3.5 text-xs"
              >
                <input
                  type="text"
                  aria-label={`Edit section ${idx + 1} title`}
                  value={String(s.title ?? '')}
                  onChange={(e) => {
                    const next = [...(draft.payload.sections as Array<Record<string, unknown>>)];
                    next[idx] = { ...s, title: e.target.value };
                    updatePayload({ sections: next });
                  }}
                  className="w-full rounded-lg border border-[#E4DFD3] bg-white px-2.5 py-1.5 font-semibold"
                />
                <textarea
                  rows={2}
                  aria-label={`Edit section ${idx + 1} body`}
                  value={String(s.body ?? '')}
                  onChange={(e) => {
                    const next = [...(draft.payload.sections as Array<Record<string, unknown>>)];
                    next[idx] = { ...s, body: e.target.value };
                    updatePayload({ sections: next });
                  }}
                  className="w-full rounded-lg border border-[#E4DFD3] bg-white px-2.5 py-1.5"
                />
              </div>
            ))}
          </div>
        )}

        {draft.format === 'slide_deck' && Array.isArray(draft.payload.slides) && (
          <div className="space-y-3">
            {(draft.payload.slides as Array<Record<string, unknown>>).map((s, idx) => (
              <div
                key={idx}
                className="space-y-2 rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] p-3.5 text-xs"
              >
                <input
                  type="text"
                  aria-label={`Edit slide ${idx + 1} heading`}
                  value={String(s.heading ?? '')}
                  onChange={(e) => {
                    const next = [...(draft.payload.slides as Array<Record<string, unknown>>)];
                    next[idx] = { ...s, heading: e.target.value };
                    updatePayload({ slides: next });
                  }}
                  className="w-full rounded-lg border border-[#E4DFD3] bg-white px-2.5 py-1.5 font-semibold"
                />
                <input
                  type="text"
                  aria-label={`Edit slide ${idx + 1} takeaway`}
                  value={String(s.keyTakeaway ?? '')}
                  onChange={(e) => {
                    const next = [...(draft.payload.slides as Array<Record<string, unknown>>)];
                    next[idx] = { ...s, keyTakeaway: e.target.value };
                    updatePayload({ slides: next });
                  }}
                  className="w-full rounded-lg border border-[#E4DFD3] bg-white px-2.5 py-1.5"
                />
              </div>
            ))}
          </div>
        )}

        {draft.format === 'infographic' && (
          <label className="block text-xs font-semibold text-[#525C6E]">
            Callout Rule
            <input
              type="text"
              aria-label="Edit infographic callout"
              value={String(draft.payload.callout ?? '')}
              onChange={(e) => updatePayload({ callout: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm text-[#141B29]"
            />
          </label>
        )}

        {draft.format === 'concept_story' && Array.isArray(draft.payload.chapters) && (
          <div className="space-y-3">
            {(draft.payload.chapters as Array<Record<string, unknown>>).map((c, idx) => (
              <div
                key={idx}
                className="space-y-2 rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] p-3.5 text-xs"
              >
                <input
                  type="text"
                  aria-label={`Edit panel ${idx + 1} caption`}
                  value={String(c.caption ?? '')}
                  onChange={(e) => {
                    const next = [...(draft.payload.chapters as Array<Record<string, unknown>>)];
                    next[idx] = { ...c, caption: e.target.value };
                    updatePayload({ chapters: next });
                  }}
                  className="w-full rounded-lg border border-[#E4DFD3] bg-white px-2.5 py-1.5"
                />
                <input
                  type="text"
                  aria-label={`Edit panel ${idx + 1} mnemonic`}
                  value={String(c.mnemonic ?? '')}
                  onChange={(e) => {
                    const next = [...(draft.payload.chapters as Array<Record<string, unknown>>)];
                    next[idx] = { ...c, mnemonic: e.target.value };
                    updatePayload({ chapters: next });
                  }}
                  className="w-full rounded-lg border border-[#E4DFD3] bg-white px-2.5 py-1.5"
                />
              </div>
            ))}
          </div>
        )}

        {draft.format === 'study_report' && Array.isArray(draft.payload.revisionPriorities) && (
          <div className="space-y-2">
            {(draft.payload.revisionPriorities as Array<Record<string, unknown>>).map((rp, idx) => (
              <div
                key={idx}
                className="grid gap-2 rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] p-3 text-xs sm:grid-cols-2"
              >
                <input
                  type="text"
                  aria-label={`Edit priority ${idx + 1} topic`}
                  value={String(rp.topic ?? '')}
                  onChange={(e) => {
                    const next = [...(draft.payload.revisionPriorities as Array<Record<string, unknown>>)];
                    next[idx] = { ...rp, topic: e.target.value };
                    updatePayload({ revisionPriorities: next });
                  }}
                  className="rounded-lg border border-[#E4DFD3] bg-white px-2.5 py-1.5"
                />
                <input
                  type="text"
                  aria-label={`Edit priority ${idx + 1} reason`}
                  value={String(rp.reason ?? '')}
                  onChange={(e) => {
                    const next = [...(draft.payload.revisionPriorities as Array<Record<string, unknown>>)];
                    next[idx] = { ...rp, reason: e.target.value };
                    updatePayload({ revisionPriorities: next });
                  }}
                  className="rounded-lg border border-[#E4DFD3] bg-white px-2.5 py-1.5"
                />
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <section
      aria-label="Studio draft workbench"
      className="study-card space-y-5 border-2 border-[#2B59C3]/35 p-5 sm:p-6"
    >
      {/* Workbench Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEAE0] pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <AiGeneratedBadge />
            <span className="rounded-md bg-[#F3EFE6] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#141B29]">
              {draft.providerUsed} ({draft.modelId})
            </span>
            {draft.editingSavedId && (
              <span className="rounded-md bg-[#13795B]/10 px-2 py-0.5 text-[11px] font-bold text-[#13795B]">
                Editing Saved Item
              </span>
            )}
          </div>
          <h2 className="text-base font-extrabold text-[#141B29]">
            Preview, Edit & Save Draft
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMode('preview')}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold ${
              mode === 'preview'
                ? 'border-[#141B29] bg-[#141B29] text-white'
                : 'border-[#E4DFD3] bg-white text-[#141B29]'
            }`}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Preview</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('edit')}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold ${
              mode === 'edit'
                ? 'border-[#141B29] bg-[#141B29] text-white'
                : 'border-[#E4DFD3] bg-white text-[#141B29]'
            }`}
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Edit Draft</span>
          </button>
        </div>
      </div>

      {/* Insufficient Source Material Warning */}
      {draft.groundingStatus === 'insufficient_source' && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
            aria-hidden="true"
          />
          <div>
            <strong className="font-bold">Insufficient information in selected source:</strong>{' '}
            {draft.insufficientReason ||
              'The selected source does not contain enough grounded facts for this chapter/topic. Upload fuller notes rather than inventing facts.'}
          </div>
        </div>
      )}

      {/* Content Preview or Editor */}
      <div>{mode === 'preview' ? renderPreview() : renderEditor()}</div>

      {/* Source Chunk Citations */}
      {draft.chunkRefs.length > 0 && (
        <div className="border-t border-[#EFEAE0] pt-3">
          <div className="text-[11px] font-bold uppercase tracking-wide text-[#525C6E]">
            Preserved Source Chunk References
          </div>
          <ChunkRefList chunkRefs={draft.chunkRefs} provider={draft.providerUsed} />
        </div>
      )}

      {/* Action Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFEAE0] pt-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onRegenerate}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-xs font-bold text-[#141B29] hover:bg-[#FAF8F4]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Regenerate</span>
          </button>
          <button
            type="button"
            onClick={onDiscard}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Discard Draft</span>
          </button>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={onSave}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#13795B] px-5 py-2 text-xs font-bold text-white hover:bg-[#0F6149] disabled:opacity-50"
        >
          {saving ? (
            <Check className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Save className="h-4 w-4" aria-hidden="true" />
          )}
          <span>
            {saving
              ? 'Saving…'
              : draft.editingSavedId
              ? 'Save Changes to Workspace'
              : 'Save to Workspace'}
          </span>
        </button>
      </div>
    </section>
  );
}
