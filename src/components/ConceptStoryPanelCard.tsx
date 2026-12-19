import {
  Compass,
  Lightbulb,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Target,
  Zap,
} from 'lucide-react';
import type { ConceptStoryChapter } from '../types';
import { MathBlock, MathText } from './MathText';

const CUE_ICON_MAP = {
  compass: Compass,
  scale: Scale,
  zap: Zap,
  shield: ShieldCheck,
  target: Target,
} as const;

export function ConceptStoryPanelCard({
  chapter,
  panelNumber,
}: {
  chapter: ConceptStoryChapter;
  panelNumber: number;
}) {
  const CueIcon = CUE_ICON_MAP[chapter.visualCue ?? 'compass'] ?? Compass;

  return (
    <div className="space-y-4 rounded-2xl border-2 border-[#141B29]/15 bg-[#FAF8F4] p-5 shadow-xs sm:p-6">
      {/* Comic Panel Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4DFD3] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#2B59C3]/25 bg-white text-[#2B59C3]">
            <CueIcon className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="font-mono text-[11px] font-bold uppercase text-[#2B59C3]">
              Panel 0{panelNumber} · {chapter.stage}
            </div>
            <h3 className="text-base font-extrabold text-[#141B29] sm:text-lg">
              {chapter.title}
            </h3>
          </div>
        </div>

        {chapter.mnemonic && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 font-mono text-[11px] font-bold text-amber-950">
            <Lightbulb className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
            <span>Mnemonic: {chapter.mnemonic}</span>
          </span>
        )}
      </div>

      {/* Comic Caption Bubble */}
      {chapter.caption && (
        <div className="rounded-xl border border-[#141B29]/20 bg-white px-4 py-2.5 text-xs font-bold text-[#141B29] shadow-2xs">
          “<MathText text={chapter.caption} />”
        </div>
      )}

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
  );
}
