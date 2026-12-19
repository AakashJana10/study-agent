import { useState } from 'react';
import { ArrowRight, BookOpenText, CheckCircle2, ShieldAlert } from 'lucide-react';
import { MathBlock, MathText } from '../components/MathText';
import { EmptyState, PageHeader, SubjectBadge } from '../components/States';
import { useStudy } from '../context/StudyContext';

export function ConceptStoriesPage() {
  const { conceptStories } = useStudy();
  const [selectedStoryId, setSelectedStoryId] = useState(
    conceptStories[0]?.id ?? ''
  );
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);

  const story =
    conceptStories.find((s) => s.id === selectedStoryId) ?? conceptStories[0];

  if (!story) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Intuition Walkthroughs"
          title="Concept Stories"
          description="Step-by-step written narratives connecting visual intuition to formal exam traps."
        />
        <EmptyState
          title="No concept stories available"
          description="Restore demo content in Settings to inspect concept walkthroughs."
        />
      </div>
    );
  }

  const chapter = story.chapters[activeChapterIdx] ?? story.chapters[0];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Written Concept Walkthroughs"
        title="Concept Stories"
        description="Build deep intuition for tricky concepts step-by-step—from mental picture to formal math and classic exam twists."
      />

      <section className="study-card flex flex-wrap gap-2 p-4" aria-label="Select concept story">
        {conceptStories.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setSelectedStoryId(item.id);
              setActiveChapterIdx(0);
            }}
            className={`rounded-xl border px-4 py-2 text-left text-xs font-semibold transition ${
              item.id === story.id
                ? 'border-[#141B29] bg-[#141B29] text-white'
                : 'border-[#E4DFD3] bg-[#FAF8F4] text-[#141B29]'
            }`}
          >
            <div>{item.title}</div>
            <div className="mt-0.5 text-[11px] opacity-80">
              {item.subject} · {item.chapters.length} steps · {item.readMinutes} min
            </div>
          </button>
        ))}
      </section>

      <article className="study-card space-y-6 p-6 sm:p-8">
        <div className="border-b border-[#EFEAE0] pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <SubjectBadge subject={story.subject} />
            <span className="text-xs font-semibold text-[#525C6E]">
              {story.topic}
            </span>
          </div>
          <h2 className="mt-3 text-xl font-extrabold text-[#141B29]">
            {story.title}
          </h2>
          <p className="mt-1.5 text-sm italic text-[#525C6E]">
            <MathText text={story.hook} />
          </p>
        </div>

        {/* Stage Stepper */}
        <div className="grid gap-2 sm:grid-cols-4" role="tablist" aria-label="Story stages">
          {story.chapters.map((ch, idx) => (
            <button
              key={ch.id}
              type="button"
              role="tab"
              aria-selected={idx === activeChapterIdx}
              onClick={() => setActiveChapterIdx(idx)}
              className={`rounded-xl border p-3 text-left transition ${
                idx === activeChapterIdx
                  ? 'border-[#D95D39] bg-[#D95D39]/8 ring-1 ring-[#D95D39]'
                  : 'border-[#E4DFD3] bg-[#FAF8F4] hover:bg-[#EFEAE0]'
              }`}
            >
              <div className="font-mono text-[11px] font-bold uppercase text-[#D95D39]">
                0{idx + 1} · {ch.stage}
              </div>
              <div className="mt-1 text-xs font-bold text-[#141B29] line-clamp-1">
                {ch.title}
              </div>
            </button>
          ))}
        </div>

        {/* Active Chapter Body */}
        {chapter && (
          <div className="rounded-2xl border border-[#E4DFD3] bg-[#FAF8F4] p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <BookOpenText className="h-5 w-5 text-[#2B59C3]" aria-hidden="true" />
              <span className="font-mono text-xs font-bold uppercase text-[#2B59C3]">
                {chapter.stage}
              </span>
            </div>

            <h3 className="text-lg font-extrabold text-[#141B29]">
              {chapter.title}
            </h3>

            <p className="text-sm leading-relaxed text-[#2D3648] sm:text-base">
              <MathText text={chapter.narrative} />
            </p>

            {chapter.mathHighlight && (
              <div className="rounded-xl border border-[#E4DFD3] bg-white p-3">
                <MathBlock latex={chapter.mathHighlight} />
              </div>
            )}

            <div className="flex items-start gap-2 rounded-xl border border-[#13795B]/25 bg-[#13795B]/8 p-3.5 text-xs text-[#141B29]">
              <ShieldAlert
                className="mt-0.5 h-4 w-4 shrink-0 text-[#13795B]"
                aria-hidden="true"
              />
              <div>
                <strong>Trap Check: </strong>
                <MathText text={chapter.trapCheck} />
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            disabled={activeChapterIdx === 0}
            onClick={() => setActiveChapterIdx((i) => Math.max(0, i - 1))}
            className="rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-xs font-bold text-[#141B29] disabled:opacity-40"
          >
            Previous Stage
          </button>
          {activeChapterIdx + 1 < story.chapters.length ? (
            <button
              type="button"
              onClick={() => setActiveChapterIdx((i) => i + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#141B29] px-4 py-2 text-xs font-bold text-white"
            >
              <span>Next Stage</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#13795B]">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Story Walkthrough Complete</span>
            </span>
          )}
        </div>
      </article>
    </div>
  );
}
