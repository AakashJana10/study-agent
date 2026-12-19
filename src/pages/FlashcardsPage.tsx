import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Lightbulb,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { MathBlock, MathText } from '../components/MathText';
import {
  AiGeneratedBadge,
  ChunkRefList,
  DemoBadge,
  EmptyState,
  PageHeader,
  SubjectBadge,
} from '../components/States';
import { useStudy } from '../context/StudyContext';
import type { FlashcardConfidence, SubjectArea } from '../types';

export function FlashcardsPage() {
  const { flashcards, updateFlashcardConfidence, deleteSavedArtifact } = useStudy();
  const [subjectFilter, setSubjectFilter] = useState<SubjectArea | 'All'>('All');
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const deck = useMemo(
    () =>
      flashcards.filter(
        (fc) => subjectFilter === 'All' || fc.subject === subjectFilter
      ),
    [flashcards, subjectFilter]
  );

  const safeIndex = Math.min(index, Math.max(0, deck.length - 1));
  const card = deck[safeIndex];

  const handleFilterChange = (sub: SubjectArea | 'All') => {
    setSubjectFilter(sub);
    setIndex(0);
    setFlipped(false);
    setShowHint(false);
  };

  const handleRate = (confidence: FlashcardConfidence) => {
    if (!card) return;
    updateFlashcardConfidence(card.id, confidence);
    setFlipped(false);
    setShowHint(false);
    if (safeIndex + 1 < deck.length) {
      setIndex((i) => i + 1);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Active Recall"
        title="Formula & Trap Flashcards"
        description="Test recall before flipping. Mark shaky cards so high-trap rules stay in daily review."
        actions={
          card && !card.isDemo ? (
            <button
              type="button"
              onClick={() =>
                deleteSavedArtifact(card.contentId ?? card.id, 'flashcards')
              }
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Delete Generated Pack</span>
            </button>
          ) : undefined
        }
      />

      <section className="study-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap gap-1.5">
          {(['All', 'Physics', 'Mathematics', 'Chemistry', 'Biology'] as const).map((sub) => (
            <button
              key={sub}
              type="button"
              onClick={() => handleFilterChange(sub)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                subjectFilter === sub
                  ? 'border-[#141B29] bg-[#141B29] text-white'
                  : 'border-[#E4DFD3] bg-white text-[#525C6E]'
              }`}
            >
              {sub}
            </button>
          ))}
        </div>
        <div className="font-mono text-xs font-semibold text-[#525C6E]">
          {deck.length > 0 ? `Card ${safeIndex + 1} / ${deck.length}` : '0 cards'}
        </div>
      </section>

      {!card ? (
        <EmptyState
          title="No flashcards in this subject"
          description="Switch back to All subjects or generate a card in AI Studio."
          actionLabel="Show All Cards"
          onAction={() => handleFilterChange('All')}
        />
      ) : (
        <div className="mx-auto max-w-2xl space-y-5">
          <motion.div
            key={`${card.id}-${flipped ? 'back' : 'front'}`}
            initial={{ opacity: 0, rotateX: 8 }}
            animate={{ opacity: 1, rotateX: 0 }}
            transition={{ duration: 0.22 }}
            className="study-card flex min-h-[290px] flex-col justify-between p-6 sm:p-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <SubjectBadge subject={card.subject} />
                <span className="text-xs font-semibold text-[#525C6E]">
                  {card.topic}
                </span>
                {card.isDemo ? <DemoBadge /> : <AiGeneratedBadge />}
              </div>
              <span className="rounded-full bg-[#FAF8F4] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#525C6E] border border-[#E4DFD3]">
                {card.confidence} · {card.nextReviewLabel}
              </span>
            </div>
            {!card.isDemo && (
              <ChunkRefList chunkRefs={card.chunkRefs} provider={card.provider} />
            )}

            <div className="my-6 space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-[#525C6E]">
                {flipped ? 'Answer & Rule' : 'Recall Prompt'}
              </div>
              {!flipped ? (
                <h2 className="text-lg font-bold leading-relaxed text-[#141B29] sm:text-xl">
                  <MathText text={card.front} />
                </h2>
              ) : (
                <div className="space-y-4">
                  <p className="text-base leading-relaxed text-[#141B29]">
                    <MathText text={card.back} />
                  </p>
                  {card.formulaLatex && (
                    <div className="rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] p-3">
                      <MathBlock latex={card.formulaLatex} />
                    </div>
                  )}
                </div>
              )}

              {showHint && card.hint && !flipped && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                  <strong>Hint:</strong> <MathText text={card.hint} />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEAE0] pt-4">
              {!flipped && card.hint ? (
                <button
                  type="button"
                  onClick={() => setShowHint((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-xs font-semibold text-[#525C6E]"
                >
                  <Lightbulb className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                  <span>{showHint ? 'Hide Hint' : 'Show Hint'}</span>
                </button>
              ) : (
                <span />
              )}

              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#141B29] px-4 py-2 text-xs font-bold text-white"
              >
                {flipped ? (
                  <RotateCw className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{flipped ? 'Show Prompt' : 'Reveal Answer'}</span>
              </button>
            </div>
          </motion.div>

          {/* Confidence Rating & Prev/Next */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleRate('shaky')}
                className="rounded-xl border border-[#D95D39]/35 bg-[#D95D39]/10 px-3.5 py-2 text-xs font-bold text-[#B84422]"
              >
                Still Shaky
              </button>
              <button
                type="button"
                onClick={() => handleRate('got-it')}
                className="rounded-xl border border-[#2B59C3]/35 bg-[#2B59C3]/10 px-3.5 py-2 text-xs font-bold text-[#2B59C3]"
              >
                Got It
              </button>
              <button
                type="button"
                onClick={() => handleRate('mastered')}
                className="rounded-xl border border-[#13795B]/35 bg-[#13795B]/10 px-3.5 py-2 text-xs font-bold text-[#13795B]"
              >
                Mastered
              </button>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={safeIndex === 0}
                onClick={() => {
                  setIndex((i) => Math.max(0, i - 1));
                  setFlipped(false);
                  setShowHint(false);
                }}
                aria-label="Previous flashcard"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E4DFD3] bg-white disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={safeIndex + 1 >= deck.length}
                onClick={() => {
                  setIndex((i) => Math.min(deck.length - 1, i + 1));
                  setFlipped(false);
                  setShowHint(false);
                }}
                aria-label="Next flashcard"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E4DFD3] bg-white disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
