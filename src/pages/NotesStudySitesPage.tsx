import { useState } from 'react';
import { Printer, Trash2 } from 'lucide-react';
import { EmptyState, PageHeader } from '../components/States';
import { StudyNoteRenderer } from '../components/StudyNoteRenderer';
import { useStudy } from '../context/StudyContext';

export function NotesStudySitesPage() {
  const { studyNotes, deleteSavedArtifact } = useStudy();
  const [selectedNoteId, setSelectedNoteId] = useState(studyNotes[0]?.id ?? '');

  const note = studyNotes.find((n) => n.id === selectedNoteId) ?? studyNotes[0];

  if (!note) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Structured Revision"
          title="Notes & Study Sites"
          description="Clean equation sheets, definitions, and exam-trap guides."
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
        description="Scannable, distraction-free revision pages pairing definitions, formulas, and common mistake alerts."
        actions={
          <>
            {!note.isDemo && (
              <button
                type="button"
                onClick={() => deleteSavedArtifact(note.id, 'study_note')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Delete Note</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-sm font-semibold text-[#141B29] hover:bg-[#F3EFE6]"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Print Study Sheet</span>
            </button>
          </>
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
              {!item.isDemo ? ' · AI' : ''}
            </div>
          </button>
        ))}
      </section>

      <StudyNoteRenderer note={note} />
    </div>
  );
}
