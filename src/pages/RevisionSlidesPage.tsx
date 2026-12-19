import { useCallback, useEffect, useState } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { AlertTriangle, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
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

export function RevisionSlidesPage() {
  const { slideDecks, deleteSavedArtifact } = useStudy();
  const [selectedDeckId, setSelectedDeckId] = useState(slideDecks[0]?.id ?? '');
  const [selectedSlideIdx, setSelectedSlideIdx] = useState(0);

  const deck = slideDecks.find((d) => d.id === selectedDeckId) ?? slideDecks[0];

  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: false });

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setSelectedSlideIdx(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    emblaApi.on('select', onSelect);
    emblaApi.on('reInit', onSelect);
    return () => {
      emblaApi.off('select', onSelect);
      emblaApi.off('reInit', onSelect);
    };
  }, [emblaApi, onSelect]);

  const handleSelectDeck = (deckId: string) => {
    setSelectedDeckId(deckId);
    setSelectedSlideIdx(0);
    emblaApi?.scrollTo(0);
  };

  if (!deck) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Visual Revision"
          title="Revision Slide Decks"
          description="Concise swipeable formula and trap-avoidance slides."
        />
        <EmptyState
          title="No slide decks available"
          description="Create or restore demonstration slide decks in Settings."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Carousel Revision"
        title="Revision Slides"
        description="Swipe or step through high-yield formula checklists and mark-saving reminders before an exam."
        actions={
          !deck.isDemo && (
            <button
              type="button"
              onClick={() => deleteSavedArtifact(deck.id, 'slide_deck')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Delete Slide Deck</span>
            </button>
          )
        }
      />

      {/* Deck Picker */}
      <section className="study-card flex flex-wrap gap-2 p-4" aria-label="Choose slide deck">
        {slideDecks.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => handleSelectDeck(item.id)}
            className={`rounded-xl border px-4 py-2 text-left text-xs font-semibold transition ${
              item.id === deck.id
                ? 'border-[#141B29] bg-[#141B29] text-white'
                : 'border-[#E4DFD3] bg-[#FAF8F4] text-[#141B29]'
            }`}
          >
            <div>{item.title}</div>
            <div className="mt-0.5 text-[11px] opacity-80">
              {item.slides.length} slides · ~{item.estimatedMinutes} min
            </div>
          </button>
        ))}
      </section>

      {/* Embla Slide Carousel */}
      <section aria-label={deck.title} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <SubjectBadge subject={deck.subject} />
            {deck.chapter && (
              <span className="rounded-md bg-[#F3EFE6] px-2 py-0.5 text-xs font-semibold text-[#2D3648]">
                {deck.chapter}
              </span>
            )}
            <span className="text-xs font-semibold text-[#525C6E]">
              {deck.subtitle}
            </span>
            {deck.isDemo ? <DemoBadge /> : <AiGeneratedBadge />}
          </div>
          <span className="font-mono text-xs font-bold text-[#141B29]">
            Slide {selectedSlideIdx + 1} / {deck.slides.length}
          </span>
        </div>
        <ChunkRefList chunkRefs={deck.chunkRefs} provider={deck.provider} />

        <div ref={emblaRef} className="overflow-hidden rounded-3xl">
          <div className="flex">
            {deck.slides.map((slide) => (
              <div key={slide.id} className="min-w-0 flex-[0_0_100%] pr-2">
                <article className="study-card flex min-h-[340px] flex-col justify-between p-6 sm:p-8">
                  <div className="space-y-4">
                    <h2 className="text-lg font-extrabold text-[#141B29] sm:text-xl">
                      <MathText text={slide.heading} />
                    </h2>
                    <p className="rounded-xl border border-[#2B59C3]/20 bg-[#2B59C3]/5 px-4 py-3 text-sm font-semibold text-[#141B29]">
                      <MathText text={slide.keyTakeaway} />
                    </p>

                    <ul className="space-y-2 text-sm text-[#2D3648]">
                      {slide.bulletPoints.map((bp, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D95D39]" />
                          <span>
                            <MathText text={bp} />
                          </span>
                        </li>
                      ))}
                    </ul>

                    {slide.formulaLatex && (
                      <div className="rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] p-3">
                        <MathBlock latex={slide.formulaLatex} />
                      </div>
                    )}
                  </div>

                  <div className="mt-6 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                      aria-hidden="true"
                    />
                    <div>
                      <strong>Watchout: </strong>
                      <MathText text={slide.mistakeWatchout} />
                    </div>
                  </div>
                </article>
              </div>
            ))}
          </div>
        </div>

        {/* Carousel Controls */}
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => emblaApi?.scrollPrev()}
            disabled={selectedSlideIdx === 0}
            aria-label="Previous slide"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-xs font-bold text-[#141B29] disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>Prev Slide</span>
          </button>

          <div className="flex items-center gap-1.5" role="tablist" aria-label="Slide indicators">
            {deck.slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={idx === selectedSlideIdx}
                aria-label={`Go to slide ${idx + 1}`}
                onClick={() => emblaApi?.scrollTo(idx)}
                className={`h-2.5 rounded-full transition-all ${
                  idx === selectedSlideIdx
                    ? 'w-7 bg-[#D95D39]'
                    : 'w-2.5 bg-[#D4CEC0] hover:bg-[#9C9485]'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => emblaApi?.scrollNext()}
            disabled={selectedSlideIdx === deck.slides.length - 1}
            aria-label="Next slide"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#141B29] px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
          >
            <span>Next Slide</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
