import { AlertCircle, BookOpen, XCircle } from 'lucide-react';
import type { StudyNote } from '../types';
import { MathBlock, MathText } from './MathText';
import { AiGeneratedBadge, ChunkRefList, DemoBadge, SubjectBadge } from './States';

export function StudyNoteRenderer({ note }: { note: StudyNote }) {
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {/* Main Structured Study Site */}
      <article className="study-card space-y-6 p-6 sm:p-8 lg:col-span-2">
        <div className="border-b border-[#EFEAE0] pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <SubjectBadge subject={note.subject} />
            {note.chapter && (
              <span className="rounded-md bg-[#F3EFE6] px-2 py-0.5 text-xs font-semibold text-[#2D3648]">
                {note.chapter}
              </span>
            )}
            <span className="text-xs font-semibold text-[#525C6E]">
              {note.topic}
            </span>
            <span className="font-mono text-xs text-[#525C6E]">
              · Updated {note.updatedAt}
            </span>
            {note.isDemo ? <DemoBadge /> : <AiGeneratedBadge />}
          </div>
          <h2 className="mt-3 text-xl font-extrabold text-[#141B29] sm:text-2xl">
            {note.title}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#525C6E]">
            <MathText text={note.summary} />
          </p>
          <ChunkRefList chunkRefs={note.chunkRefs} provider={note.provider} />
        </div>

        {/* Definitions */}
        {note.definitions && note.definitions.length > 0 && (
          <section className="space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wide text-[#525C6E]">
              Key Definitions
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {note.definitions.map((def, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] p-3.5 text-xs"
                >
                  <div className="font-bold text-[#141B29]">{def.term}</div>
                  <p className="mt-1 leading-relaxed text-[#2D3648]">
                    <MathText text={def.definition} />
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Structured Sections */}
        <div className="space-y-6">
          {note.sections.map((sec) => (
            <section key={sec.id} id={sec.id} className="space-y-3">
              <h3 className="text-base font-bold text-[#141B29]">{sec.title}</h3>
              <p className="text-sm leading-relaxed text-[#2D3648]">
                <MathText text={sec.body} />
              </p>
              {sec.formulaLatex && (
                <div className="rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] p-3">
                  <MathBlock latex={sec.formulaLatex} />
                </div>
              )}
              {sec.trapWarning && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-950">
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                    aria-hidden="true"
                  />
                  <div>
                    <strong>Exam Trap: </strong>
                    <MathText text={sec.trapWarning} />
                  </div>
                </div>
              )}
            </section>
          ))}
        </div>

        {/* Common Mistakes */}
        {note.commonMistakes && note.commonMistakes.length > 0 && (
          <section className="space-y-3 border-t border-[#EFEAE0] pt-5">
            <h3 className="text-sm font-bold uppercase tracking-wide text-[#B84422]">
              Common Mistakes & Fixes
            </h3>
            <div className="space-y-2.5">
              {note.commonMistakes.map((cm, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[#D95D39]/25 bg-[#D95D39]/[0.04] p-3.5 text-xs"
                >
                  <div className="flex items-start gap-2 font-semibold text-[#B84422]">
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      <MathText text={cm.mistake} />
                    </span>
                  </div>
                  <p className="mt-1.5 pl-6 text-[#141B29]">
                    <strong className="text-[#13795B]">Fix: </strong>
                    <MathText text={cm.correction} />
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </article>

      {/* Quick Formula Box & Section Index */}
      <aside className="space-y-4">
        <div className="study-card p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#141B29]">
            <BookOpen className="h-4 w-4 text-[#D95D39]" aria-hidden="true" />
            <span>Section Index</span>
          </div>
          <ul className="mt-3 space-y-2 text-xs">
            {note.sections.map((sec) => (
              <li key={sec.id}>
                <a
                  href={`#${sec.id}`}
                  className="font-semibold text-[#2B59C3] hover:underline"
                >
                  {sec.title}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="study-card p-5">
          <h3 className="text-sm font-bold text-[#141B29]">Quick Formula Box</h3>
          <div className="mt-3 space-y-3">
            {note.keyFormulas.map((f, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] p-3"
              >
                <div className="text-[11px] font-bold uppercase tracking-wide text-[#525C6E]">
                  {f.label}
                </div>
                <MathBlock latex={f.latex} className="mt-1" />
              </div>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
