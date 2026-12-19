import { useState } from 'react';
import { AlertCircle, BookOpen, Printer } from 'lucide-react';
import { MathBlock, MathText } from '../components/MathText';
import { EmptyState, PageHeader, SubjectBadge } from '../components/States';
import { useStudy } from '../context/StudyContext';

export function NotesStudySitesPage() {
  const { studyNotes } = useStudy();
  const [selectedNoteId, setSelectedNoteId] = useState(studyNotes[0]?.id ?? '');

  const note = studyNotes.find((n) => n.id === selectedNoteId) ?? studyNotes[0];

  if (!note) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Structured Revision"
          title="Notes & Study Sites"
          description="Clean equation sheets and exam-trap guides."
        />
        <EmptyState
          title="No study notes yet"
          description="Generate a Study Note in AI Studio or reset demonstration content."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Mini Study Sites"
        title="Notes & Study Sites"
        description="Scannable, distraction-free revision pages pairing core derivations with explicit trap alerts."
        actions={
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-sm font-semibold text-[#141B29] hover:bg-[#F3EFE6]"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Print Study Sheet</span>
          </button>
        }
      />

      {/* Note Switcher */}
      <section className="study-card flex flex-wrap gap-2 p-4" aria-label="Choose study site">
        {studyNotes.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSelectedNoteId(item.id)}
            className={`rounded-xl border px-3.5 py-2 text-left text-xs font-semibold transition ${
              item.id === note.id
                ? 'border-[#141B29] bg-[#141B29] text-white'
                : 'border-[#E4DFD3] bg-[#FAF8F4] text-[#141B29]'
            }`}
          >
            <div>{item.title}</div>
            <div className="mt-0.5 text-[11px] opacity-80">
              {item.subject} · {item.readTimeMinutes} min read
            </div>
          </button>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Structured Note */}
        <article className="study-card space-y-6 p-6 sm:p-8 lg:col-span-2">
          <div className="border-b border-[#EFEAE0] pb-4">
            <div className="flex flex-wrap items-center gap-2">
              <SubjectBadge subject={note.subject} />
              <span className="text-xs font-semibold text-[#525C6E]">
                {note.topic}
              </span>
              <span className="font-mono text-xs text-[#525C6E]">
                · Updated {note.updatedAt}
              </span>
            </div>
            <h2 className="mt-3 text-xl font-extrabold text-[#141B29] sm:text-2xl">
              {note.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#525C6E]">
              {note.summary}
            </p>
          </div>

          <div className="space-y-6">
            {note.sections.map((sec) => (
              <section key={sec.id} id={sec.id} className="space-y-3">
                <h3 className="text-base font-bold text-[#141B29]">
                  {sec.title}
                </h3>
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
        </article>

        {/* Key Formula Sheet & TOC Sidebar */}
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
            <h3 className="text-sm font-bold text-[#141B29]">
              Quick Formula Box
            </h3>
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
    </div>
  );
}
