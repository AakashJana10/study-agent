import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarClock,
  CheckCircle2,
  Filter,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { MathText } from '../components/MathText';
import {
  EmptyState,
  LossReasonBadge,
  PageHeader,
  StatCard,
  SubjectBadge,
} from '../components/States';
import { useStudy } from '../context/StudyContext';
import type { LossReason, MistakeStatus, SubjectArea } from '../types';

const REASONS: LossReason[] = [
  'Conceptual Gap',
  'Calculation Slip',
  'Misread Prompt',
  'Formula Recall',
  'Time Pressure',
];

export function MistakeNotebookPage() {
  const {
    mistakes,
    revisionSchedules,
    updateMistakeStatus,
    updateMistakeLossReason,
    logMistake,
    completeRevisionSchedule,
    backendConnected,
    diagnoseMistakeWithAI,
  } = useStudy();

  const [reasonFilter, setReasonFilter] = useState<LossReason | 'All'>('All');
  const [statusFilter, setStatusFilter] = useState<MistakeStatus | 'All'>('All');
  const [subjectFilter, setSubjectFilter] = useState<SubjectArea | 'All'>('All');
  const [showAddForm, setShowAddForm] = useState(false);

  const [draftPrompt, setDraftPrompt] = useState('');
  const [draftSubject, setDraftSubject] = useState<SubjectArea>('Physics');
  const [draftTopic, setDraftTopic] = useState('');
  const [draftReason, setDraftReason] = useState<LossReason>('Conceptual Gap');
  const [draftYourAns, setDraftYourAns] = useState('');
  const [draftCorrectAns, setDraftCorrectAns] = useState('');
  const [draftFixRule, setDraftFixRule] = useState('');
  const [diagnosingId, setDiagnosingId] = useState<string | null>(null);

  const filteredMistakes = useMemo(
    () =>
      mistakes.filter((m) => {
        if (reasonFilter !== 'All' && m.lossReason !== reasonFilter) return false;
        if (statusFilter !== 'All' && m.status !== statusFilter) return false;
        if (subjectFilter !== 'All' && m.subject !== subjectFilter) return false;
        return true;
      }),
    [mistakes, reasonFilter, statusFilter, subjectFilter]
  );

  const openSchedules = revisionSchedules.filter((s) => !s.completed);

  const handleCreateMistake = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftPrompt.trim() || !draftFixRule.trim()) return;
    logMistake({
      questionId: 'manual',
      subject: draftSubject,
      topic: draftTopic.trim() || 'General Revision',
      questionPrompt: draftPrompt.trim(),
      yourAnswer: draftYourAns.trim() || 'Missed during self-practice',
      correctAnswer: draftCorrectAns.trim() || 'See fix rule',
      lossReason: draftReason,
      diagnosisNote: 'Manually added to Mistake Notebook.',
      fixRule: draftFixRule.trim(),
      status: 'Needs Review',
    });
    setDraftPrompt('');
    setDraftTopic('');
    setDraftYourAns('');
    setDraftCorrectAns('');
    setDraftFixRule('');
    setShowAddForm(false);
  };

  const handleAIDiagnose = async (mistake: (typeof mistakes)[0]) => {
    setDiagnosingId(mistake.id);
    try {
      const res = await diagnoseMistakeWithAI({
        subject: mistake.subject,
        topic: mistake.topic,
        questionPrompt: mistake.questionPrompt,
        yourAnswer: mistake.yourAnswer,
        correctAnswer: mistake.correctAnswer,
      });
      updateMistakeLossReason(
        mistake.id,
        res.diagnosis.lossReason,
        `${res.diagnosis.diagnosisNote} (Fix: ${res.diagnosis.fixRule})`
      );
    } catch {
      // Ignore quietly if offline
    } finally {
      setDiagnosingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Core Revision Hub"
        title="Mistake Notebook"
        description="Inspect every question where marks slipped, verify the root loss cause, and work through scheduled spaced-repetition reviews."
        actions={
          <>
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#D95D39] px-4 py-2 text-sm font-bold text-white hover:bg-[#B84422]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{showAddForm ? 'Close Form' : 'Log Mistake Manually'}</span>
            </button>
            <Link
              to="/practice"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-sm font-semibold text-[#141B29] hover:bg-[#F3EFE6]"
            >
              <span>Practise Quiz</span>
            </Link>
          </>
        }
      />

      <section className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Needs Review"
          value={mistakes.filter((m) => m.status === 'Needs Review').length}
          tone="terracotta"
          icon={<ShieldAlert className="h-4 w-4 text-[#D95D39]" />}
        />
        <StatCard
          label="Improving"
          value={mistakes.filter((m) => m.status === 'Improving').length}
          tone="cobalt"
          icon={<RefreshCw className="h-4 w-4 text-[#2B59C3]" />}
        />
        <StatCard
          label="Resolved"
          value={mistakes.filter((m) => m.status === 'Resolved').length}
          tone="teal"
          icon={<CheckCircle2 className="h-4 w-4 text-[#13795B]" />}
        />
      </section>

      {/* Spaced-Repetition Revision Schedule */}
      {openSchedules.length > 0 && (
        <section
          className="study-card p-5"
          aria-label="Scheduled mistake revisions"
        >
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-[#2B59C3]" aria-hidden="true" />
              <h2 className="text-sm font-bold text-[#141B29]">
                Revision Schedule Queue ({openSchedules.length} active)
              </h2>
            </div>
            <span className="text-xs text-[#525C6E]">
              Doubles review interval when completed
            </span>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {openSchedules.slice(0, 4).map((sched) => {
              const linked = mistakes.find((m) => m.id === sched.mistakeId);
              return (
                <div
                  key={sched.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-[#141B29] truncate">
                      {linked ? linked.topic : sched.targetType}
                    </div>
                    <div className="font-mono text-[11px] text-[#525C6E]">
                      Interval: {sched.intervalDays}d · Due{' '}
                      {sched.dueAt.slice(0, 10)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => completeRevisionSchedule(sched.id)}
                    className="shrink-0 rounded-lg bg-[#13795B] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#0F6149]"
                  >
                    Mark Reviewed
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {showAddForm && (
        <form
          onSubmit={handleCreateMistake}
          className="study-card space-y-4 p-5"
          aria-label="Log a mistake manually"
        >
          <h2 className="text-base font-bold text-[#141B29]">
            Add a Custom Mistake Entry
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-xs font-semibold text-[#525C6E]">
              Subject
              <select
                value={draftSubject}
                onChange={(e) => setDraftSubject(e.target.value as SubjectArea)}
                className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm text-[#141B29]"
              >
                <option value="Physics">Physics</option>
                <option value="Mathematics">Mathematics</option>
                <option value="Chemistry">Chemistry</option>
                <option value="Biology">Biology</option>
              </select>
            </label>
            <label className="block text-xs font-semibold text-[#525C6E]">
              Topic
              <input
                type="text"
                value={draftTopic}
                onChange={(e) => setDraftTopic(e.target.value)}
                placeholder="e.g. Electrostatics"
                className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm text-[#141B29]"
              />
            </label>
            <label className="block text-xs font-semibold text-[#525C6E]">
              Why Mark Was Lost
              <select
                value={draftReason}
                onChange={(e) => setDraftReason(e.target.value as LossReason)}
                className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm text-[#141B29]"
              >
                {REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="block text-xs font-semibold text-[#525C6E]">
            Question / Problem Summary (supports $LaTeX$)
            <input
              required
              type="text"
              value={draftPrompt}
              onChange={(e) => setDraftPrompt(e.target.value)}
              placeholder="e.g. Electric flux through closed sphere with dipole inside"
              className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm text-[#141B29]"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-[#525C6E]">
              What you wrote / assumed
              <input
                type="text"
                value={draftYourAns}
                onChange={(e) => setDraftYourAns(e.target.value)}
                placeholder="e.g. Treated +q and -q separately without net charge"
                className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm text-[#141B29]"
              />
            </label>
            <label className="block text-xs font-semibold text-[#525C6E]">
              Correct answer
              <input
                type="text"
                value={draftCorrectAns}
                onChange={(e) => setDraftCorrectAns(e.target.value)}
                placeholder="e.g. $0$ because $q_{\\text{enclosed}} = 0$"
                className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm text-[#141B29]"
              />
            </label>
          </div>
          <label className="block text-xs font-semibold text-[#525C6E]">
            Prevention Fix Rule
            <input
              required
              type="text"
              value={draftFixRule}
              onChange={(e) => setDraftFixRule(e.target.value)}
              placeholder="e.g. Check net enclosed charge first in Gauss law prompts"
              className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm text-[#141B29]"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-sm font-semibold text-[#141B29]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#141B29] px-5 py-2 text-sm font-bold text-white"
            >
              Save Mistake
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <section className="study-card p-4" aria-label="Filter mistakes">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#525C6E]">
            <Filter className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Filters:</span>
          </span>
          <select
            aria-label="Filter by subject"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value as SubjectArea | 'All')}
            className="rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold text-[#141B29]"
          >
            <option value="All">All Subjects</option>
            <option value="Physics">Physics</option>
            <option value="Mathematics">Mathematics</option>
            <option value="Chemistry">Chemistry</option>
            <option value="Biology">Biology</option>
          </select>

          <select
            aria-label="Filter by mark-loss reason"
            value={reasonFilter}
            onChange={(e) => setReasonFilter(e.target.value as LossReason | 'All')}
            className="rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold text-[#141B29]"
          >
            <option value="All">All Loss Reasons</option>
            {REASONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as MistakeStatus | 'All')}
            className="rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold text-[#141B29]"
          >
            <option value="All">All Statuses</option>
            <option value="Needs Review">Needs Review</option>
            <option value="Improving">Improving</option>
            <option value="Resolved">Resolved</option>
          </select>
        </div>
      </section>

      {/* Mistake List */}
      {filteredMistakes.length === 0 ? (
        <EmptyState
          title="No mistakes match these filters"
          description="Clear your filters or complete a Practice Quiz to automatically log errors here."
          actionLabel="Reset Filters"
          onAction={() => {
            setReasonFilter('All');
            setStatusFilter('All');
            setSubjectFilter('All');
          }}
        />
      ) : (
        <div className="space-y-4">
          {filteredMistakes.map((mistake) => (
            <article key={mistake.id} className="study-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE0] pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <SubjectBadge subject={mistake.subject} />
                  <span className="text-xs font-semibold text-[#525C6E]">
                    {mistake.topic}
                  </span>
                  <LossReasonBadge reason={mistake.lossReason} />
                </div>
                <div className="flex items-center gap-2 font-mono text-xs text-[#525C6E]">
                  <span>Reviews: {mistake.reviewCount}</span>
                  <span>·</span>
                  <span>{mistake.loggedAt}</span>
                </div>
              </div>

              <h2 className="mt-3 text-base font-bold text-[#141B29]">
                <MathText text={mistake.questionPrompt} />
              </h2>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3 text-xs">
                  <span className="font-bold text-rose-900">Your Response: </span>
                  <span className="text-rose-800">
                    <MathText text={mistake.yourAnswer} />
                  </span>
                </div>
                <div className="rounded-xl border border-[#13795B]/25 bg-[#13795B]/5 p-3 text-xs">
                  <span className="font-bold text-[#13795B]">Correct Answer: </span>
                  <span className="text-[#141B29]">
                    <MathText text={mistake.correctAnswer} />
                  </span>
                </div>
              </div>

              <p className="mt-3 text-sm text-[#525C6E]">
                <strong className="text-[#141B29]">Diagnosis:</strong>{' '}
                <MathText text={mistake.diagnosisNote} />
              </p>

              <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#2B59C3]/20 bg-[#2B59C3]/5 p-3 text-xs text-[#141B29]">
                <Sparkles
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#2B59C3]"
                  aria-hidden="true"
                />
                <div className="flex-1">
                  <span className="font-bold">Prevention Fix Rule: </span>
                  <MathText text={mistake.fixRule} />
                </div>
                {backendConnected && (
                  <button
                    type="button"
                    disabled={diagnosingId === mistake.id}
                    onClick={() => handleAIDiagnose(mistake)}
                    className="shrink-0 rounded-lg border border-[#2B59C3]/30 bg-white px-2.5 py-1 text-[11px] font-bold text-[#2B59C3]"
                  >
                    {diagnosingId === mistake.id
                      ? 'Diagnosing…'
                      : 'Refresh AI Diagnosis'}
                  </button>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFEAE0] pt-3">
                <label className="flex items-center gap-2 text-xs font-semibold text-[#525C6E]">
                  <span>Reclassify cause:</span>
                  <select
                    value={mistake.lossReason}
                    onChange={(e) =>
                      updateMistakeLossReason(mistake.id, e.target.value as LossReason)
                    }
                    className="rounded-lg border border-[#E4DFD3] bg-[#FAF8F4] px-2.5 py-1 text-xs font-semibold text-[#141B29]"
                  >
                    {REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex flex-wrap gap-2">
                  {(['Needs Review', 'Improving', 'Resolved'] as MistakeStatus[]).map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => updateMistakeStatus(mistake.id, st)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                          mistake.status === st
                            ? st === 'Resolved'
                              ? 'border-[#13795B] bg-[#13795B] text-white'
                              : 'border-[#141B29] bg-[#141B29] text-white'
                            : 'border-[#E4DFD3] bg-white text-[#525C6E] hover:text-[#141B29]'
                        }`}
                      >
                        {st}
                      </button>
                    )
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
