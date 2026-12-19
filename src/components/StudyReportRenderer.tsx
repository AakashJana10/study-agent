import { Clock, ListChecks, Sparkles } from 'lucide-react';
import type { StudyReport } from '../types';
import { MathText } from './MathText';
import { AiGeneratedBadge, ChunkRefList, DemoBadge, SubjectBadge } from './States';

export function StudyReportRenderer({ report }: { report: StudyReport }) {
  return (
    <article className="study-card space-y-5 p-6">
      <div className="border-b border-[#EFEAE0] pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <SubjectBadge subject={report.subject} />
          <span className="rounded-md bg-[#F3EFE6] px-2.5 py-0.5 text-xs font-semibold text-[#2D3648]">
            {report.exam}
          </span>
          <span className="rounded-md border border-[#E4DFD3] px-2.5 py-0.5 text-xs text-[#525C6E]">
            {report.chapter}
          </span>
          {report.isDemo ? <DemoBadge /> : <AiGeneratedBadge />}
        </div>
        <h3 className="mt-3 text-lg font-extrabold text-[#141B29] sm:text-xl">
          {report.title}
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-[#525C6E]">
          <MathText text={report.summary} />
        </p>
        <ChunkRefList chunkRefs={report.chunkRefs} provider={report.provider} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Key Topics */}
        <section className="space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#525C6E]">
            <Sparkles className="h-3.5 w-3.5 text-[#2B59C3]" aria-hidden="true" />
            <span>Key Topics Covered</span>
          </div>
          <div className="space-y-2.5">
            {report.keyTopics.map((kt, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] p-3.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#141B29]">{kt.topic}</span>
                  <span className="rounded-full border border-[#2B59C3]/25 bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-[#2B59C3]">
                    {kt.importance}
                  </span>
                </div>
                <p className="mt-1 leading-relaxed text-[#525C6E]">
                  <MathText text={kt.summary} />
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Prerequisites */}
        <section className="space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#525C6E]">
            <ListChecks className="h-3.5 w-3.5 text-[#13795B]" aria-hidden="true" />
            <span>Prerequisites</span>
          </div>
          <ul className="space-y-2 rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] p-4 text-xs text-[#141B29]">
            {report.prerequisites.map((pre, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#13795B]" />
                <span>
                  <MathText text={pre} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Suggested Revision Priorities */}
      <section className="space-y-3 border-t border-[#EFEAE0] pt-4">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#525C6E]">
          <Clock className="h-3.5 w-3.5 text-[#D95D39]" aria-hidden="true" />
          <span>Suggested Revision Priorities</span>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {report.revisionPriorities.map((rp) => (
            <div
              key={rp.priorityRank}
              className="rounded-xl border border-[#E4DFD3] bg-white p-4 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-md bg-[#D95D39]/10 px-2 py-0.5 font-mono text-[11px] font-bold text-[#B84422]">
                  Priority #{rp.priorityRank}
                </span>
                <span className="font-mono text-[11px] font-semibold text-[#525C6E]">
                  ~{rp.recommendedMinutes} min
                </span>
              </div>
              <div className="mt-2 font-bold text-[#141B29]">{rp.topic}</div>
              <p className="mt-1 leading-relaxed text-[#525C6E]">
                <MathText text={rp.reason} />
              </p>
            </div>
          ))}
        </div>
      </section>
    </article>
  );
}
