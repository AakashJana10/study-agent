import { useState } from 'react';
import { ArrowRight, CheckCircle2, Trash2 } from 'lucide-react';
import { ConceptStoryPanelCard } from '../components/ConceptStoryPanelCard';
import { MathText } from '../components/MathText';
import {
  AiGeneratedBadge,
  ChunkRefList,
  DemoBadge,
  EmptyState,
  PageHeader,
  SubjectBadge,
} from '../components/States';
import { useStudy } from '../context/StudyContext';

export function ConceptStoriesPage() {
  const { conceptStories, deleteSavedArtifact } = useStudy();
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
          description="Step-by-step comic panel narratives connecting intuition to formal exam traps."
        />
        <EmptyState
          title="No concept stories available"
          description="Generate a Concept Story/Comic in AI Studio or restore demo content in Settings."
        />
      </div>
    );
  }

  const safeIdx = Math.min(activeChapterIdx, Math.max(0, story.chapters.length - 1));
  const chapter = story.chapters[safeIdx] ?? story.chapters[0];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Concept Stories & Comics"
        title="Concept Stories"
        description="Educational panel scripts with visual cues, captions, and mnemonics—from intuition to formal math and exam twists."
        actions={
          !story.isDemo && (
            <button
              type="button"
              onClick={() => deleteSavedArtifact(story.id, 'concept_story')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Delete Story</span>
            </button>
          )
        }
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
              {item.subject} · {item.chapters.length} panels · {item.readMinutes} min
              {!item.isDemo ? ' · AI' : ''}
            </div>
          </button>
        ))}
      </section>

      <article className="study-card space-y-6 p-6 sm:p-8">
        <div className="border-b border-[#EFEAE0] pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <SubjectBadge subject={story.subject} />
            {story.chapter && (
              <span className="rounded-md bg-[#F3EFE6] px-2 py-0.5 text-xs font-semibold text-[#2D3648]">
                {story.chapter}
              </span>
            )}
            <span className="text-xs font-semibold text-[#525C6E]">
              {story.topic}
            </span>
            {story.isDemo ? <DemoBadge /> : <AiGeneratedBadge />}
          </div>
          <h2 className="mt-3 text-xl font-extrabold text-[#141B29]">
            {story.title}
          </h2>
          <p className="mt-1.5 text-sm italic text-[#525C6E]">
            <MathText text={story.hook} />
          </p>
          <ChunkRefList chunkRefs={story.chunkRefs} provider={story.provider} />
        </div>

        {/* Panel Stepper */}
        <div className="grid gap-2 sm:grid-cols-4" role="tablist" aria-label="Story stages">
          {story.chapters.map((ch, idx) => (
            <button
              key={ch.id}
              type="button"
              role="tab"
              aria-selected={idx === safeIdx}
              onClick={() => setActiveChapterIdx(idx)}
              className={`rounded-xl border p-3 text-left transition ${
                idx === safeIdx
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

        {chapter && (
          <ConceptStoryPanelCard chapter={chapter} panelNumber={safeIdx + 1} />
        )}

        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            disabled={safeIdx === 0}
            onClick={() => setActiveChapterIdx((i) => Math.max(0, i - 1))}
            className="rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-xs font-bold text-[#141B29] disabled:opacity-40"
          >
            Previous Panel
          </button>
          {safeIdx + 1 < story.chapters.length ? (
            <button
              type="button"
              onClick={() => setActiveChapterIdx((i) => i + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#141B29] px-4 py-2 text-xs font-bold text-white"
            >
              <span>Next Panel</span>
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
