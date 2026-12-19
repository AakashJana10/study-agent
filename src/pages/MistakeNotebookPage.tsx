import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarClock,
  CheckCircle2,
  Filter,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings2,
  ShieldAlert,
  Sparkles,
  XCircle,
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
import {
  DEFAULT_REVISION_PATTERN_DAYS,
  normalizeLossReason,
  STUDENT_LOSS_REASONS,
  type CanonicalLossReason,
} from '../lib/assessmentEngine';
import type { LossReason, MistakeStatus, Question, SubjectArea } from '../types';

export function MistakeNotebookPage() {
  const {
    mistakes,
    questions,
    revisionSchedules,
    updateMistakeStatus,
    updateMistakeLossReason,
    logMistake,
    recordRevisionResult,
    updateRevisionScheduleConfig,
    backendConnected,
    diagnoseMistakeWithAI,
  } = useStudy();

  const [reasonFilter, setReasonFilter] = useState<CanonicalLossReason | 'All'>('All');
  const [statusFilter, setStatusFilter] = useState<MistakeStatus | 'All'>('All');
  const [subjectFilter, setSubjectFilter] = useState<SubjectArea | 'All'>('All');
  const [showAddForm, setShowAddForm] = useState(false);

  // Manual mistake creation (including skipped questions)
  const [draftPrompt, setDraftPrompt] = useState('');
  const [draftSubject, setDraftSubject] = useState<SubjectArea>('Physics');
  const [draftTopic, setDraftTopic] = useState('');
  const [draftReason, setDraftReason] = useState<LossReason>('Concept Gap');
  const [draftYourAns, setDraftYourAns] = useState('');
  const [draftCorrectAns, setDraftCorrectAns] = useState('');
  const [draftFixRule, setDraftFixRule] = useState('');
  const [diagnosingId, setDiagnosingId] = useState<string | null>(null);

  // Personalized Revision Test state
  const [revisionItems, setRevisionItems] = useState<
    Array<{ mistakeId: string; scheduleId: string; question: Question }>
  >([]);
  const [revisionIdx, setRevisionIdx] = useState(0);
  const [revisionOption, setRevisionOption] = useState<string | null>(null);
  const [revisionFeedback, setRevisionFeedback] = useState<{
    checked: boolean;
    isCorrect: boolean;
    mastered: boolean;
    message: string;
  } | null>(null);
  const [revisionActive, setRevisionActive] = useState(false);

  // Schedule editor state
  const [editingSchedId, setEditingSchedId] = useState<string | null>(null);
  const [patternDraft, setPatternDraft] = useState('1, 3, 7');
  const [dueDateDraft, setDueDateDraft] = useState('');

  const filteredMistakes = useMemo(
    () =>
      mistakes.filter((m) => {
        if (
          reasonFilter !== 'All' &&
          normalizeLossReason(m.lossReason) !== reasonFilter
        ) {
          return false;
        }
        if (statusFilter !== 'All' && m.status !== statusFilter) return false;
        if (subjectFilter !== 'All' && m.subject !== subjectFilter) return false;
        return true;
      }),
    [mistakes, reasonFilter, statusFilter, subjectFilter]
  );

  const openSchedules = revisionSchedules.filter((s) => !s.completed);

  const revisionPool = useMemo(() => {
    const qMap = new Map(questions.map((q) => [q.id, q]));
    const items: Array<{ mistakeId: string; scheduleId: string; question: Question }> = [];
    const seenQ = new Set<string>();

    for (const m of mistakes) {
      if (m.status === 'Resolved') continue;
      const q = qMap.get(m.questionId);
      if (!q || seenQ.has(q.id)) continue;
      seenQ.add(q.id);
      const sched = revisionSchedules.find((s) => s.mistakeId === m.id);
      if (sched) {
        items.push({ mistakeId: m.id, scheduleId: sched.id, question: q });
      }
    }
    return items;
  }, [mistakes, questions, revisionSchedules]);

  const startPersonalizedRevision = () => {
    if (revisionPool.length === 0) return;
    setRevisionItems(revisionPool);
    setRevisionIdx(0);
    setRevisionOption(null);
    setRevisionFeedback(null);
    setRevisionActive(true);
  };

  const handleCheckRevisionAnswer = async () => {
    const current = revisionItems[revisionIdx];
    if (!current || !revisionOption || revisionFeedback?.checked) return;
    const isCorrect = revisionOption === current.question.correctOptionId;
    const { mastered } = await recordRevisionResult(current.scheduleId, isCorrect);
    setRevisionFeedback({
      checked: true,
      isCorrect,
      mastered,
      message: mastered
        ? 'Mastered! Two consecutive correct revision attempts achieved—mistake marked Resolved.'
        : isCorrect
        ? 'Correct! Consecutive streak advanced (1/2). Next review scheduled along your 1, 3, 7-day cadence.'
        : 'Incorrect. Consecutive streak reset to 0/2 and review rescheduled in 1 day.',
    });
  };

  const handleCreateMistake = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftPrompt.trim() || !draftFixRule.trim()) return;
    logMistake({
      questionId: 'manual',
      subject: draftSubject,
      chapter: draftTopic.trim() || 'General Revision',
      topic: draftTopic.trim() || 'General Revision',
      questionPrompt: draftPrompt.trim(),
      yourAnswer: draftYourAns.trim() || 'Skipped during self-practice',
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

  const handleSaveScheduleEdit = (scheduleId: string) => {
    const parsedDays = patternDraft
      .split(',')
      .map((s) => Number.parseInt(s.trim(), 10))
      .filter((n) => Number.isFinite(n) && n >= 1);
    updateRevisionScheduleConfig(scheduleId, {
      patternDays: parsedDays.length > 0 ? parsedDays : [...DEFAULT_REVISION_PATTERN_DAYS],
      dueAt: dueDateDraft ? new Date(`${dueDateDraft}T09:00:00Z`).toISOString() : undefined,
    });
    setEditingSchedId(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Core Revision Hub"
        title="Mistake Notebook"
        description="Track every incorrect or skipped problem, tag root causes, run personalized mistake revision tests, and advance 1, 3, 7-day spaced-repetition schedules."
        actions={
          <>
            <button
              type="button"
              disabled={revisionPool.length === 0}
              onClick={startPersonalizedRevision}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#13795B] px-4 py-2 text-sm font-bold text-white hover:bg-[#0F6149] disabled:opacity-45"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>Start Personalized Revision Test ({revisionPool.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#D95D39] px-4 py-2 text-sm font-bold text-white hover:bg-[#B84422]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{showAddForm ? 'Close Form' : 'Add Mistake / Skipped Q'}</span>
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
          label="Improving (1/2 Streak)"
          value={mistakes.filter((m) => m.status === 'Improving').length}
          tone="cobalt"
          icon={<RefreshCw className="h-4 w-4 text-[#2B59C3]" />}
        />
        <StatCard
          label="Mastered (2 Consecutive)"
          value={mistakes.filter((m) => m.status === 'Resolved').length}
          tone="teal"
          icon={<CheckCircle2 className="h-4 w-4 text-[#13795B]" />}
        />
      </section>

      {/* Personalized Revision Test Runner */}
      {revisionActive && revisionItems[revisionIdx] && (
        <section
          aria-label="Personalized mistake revision test"
          className="study-card space-y-4 border-2 border-[#13795B]/40 p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE0] pb-3">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-[#13795B]/10 px-2.5 py-0.5 font-mono text-xs font-bold text-[#13795B]">
                Revision Test {revisionIdx + 1} / {revisionItems.length}
              </span>
              <SubjectBadge subject={revisionItems[revisionIdx].question.subject} />
              <span className="text-xs font-semibold text-[#525C6E]">
                {revisionItems[revisionIdx].question.chapter ||
                  revisionItems[revisionIdx].question.topic}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setRevisionActive(false)}
              className="text-xs font-bold text-[#525C6E] hover:text-[#141B29]"
            >
              Close Revision Test
            </button>
          </div>

          <h2 className="text-base font-bold text-[#141B29]">
            <MathText text={revisionItems[revisionIdx].question.prompt} />
          </h2>

          <div className="space-y-2">
            {revisionItems[revisionIdx].question.options.map((opt) => {
              const selected = revisionOption === opt.id;
              const isCorrect =
                opt.id === revisionItems[revisionIdx].question.correctOptionId;
              let cls = 'border-[#E4DFD3] bg-white';
              if (revisionFeedback?.checked) {
                if (isCorrect) cls = 'border-[#13795B] bg-[#13795B]/10';
                else if (selected) cls = 'border-[#D95D39] bg-[#D95D39]/10';
              } else if (selected) {
                cls = 'border-[#2B59C3] bg-[#2B59C3]/8 ring-1 ring-[#2B59C3]';
              }
              return (
                <label
                  key={opt.id}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-2.5 text-sm ${cls}`}
                >
                  <input
                    type="radio"
                    name="revision-opt"
                    disabled={Boolean(revisionFeedback?.checked)}
                    checked={selected}
                    onChange={() => setRevisionOption(opt.id)}
                    className="h-4 w-4 accent-[#2B59C3]"
                  />
                  <span className="font-mono text-xs font-bold">{opt.label}</span>
                  <span>
                    <MathText text={opt.text} />
                  </span>
                </label>
              );
            })}
          </div>

          {revisionFeedback && (
            <div
              role="status"
              className={`rounded-xl border p-3.5 text-xs font-semibold ${
                revisionFeedback.isCorrect
                  ? 'border-[#13795B]/30 bg-[#13795B]/10 text-[#13795B]'
                  : 'border-[#D95D39]/30 bg-[#D95D39]/10 text-[#B84422]'
              }`}
            >
              <div>{revisionFeedback.message}</div>
              <p className="mt-1 font-normal text-[#141B29]">
                <MathText text={revisionItems[revisionIdx].question.explanation} />
              </p>
            </div>
          )}

          <div className="flex justify-end gap-2">
            {!revisionFeedback?.checked ? (
              <button
                type="button"
                disabled={!revisionOption}
                onClick={handleCheckRevisionAnswer}
                className="rounded-xl bg-[#13795B] px-5 py-2 text-xs font-bold text-white disabled:opacity-45"
              >
                Check & Record Revision
              </button>
            ) : revisionIdx + 1 < revisionItems.length ? (
              <button
                type="button"
                onClick={() => {
                  setRevisionIdx((i) => i + 1);
                  setRevisionOption(null);
                  setRevisionFeedback(null);
                }}
                className="rounded-xl bg-[#141B29] px-5 py-2 text-xs font-bold text-white"
              >
                Next Mistake Question →
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setRevisionActive(false)}
                className="rounded-xl bg-[#13795B] px-5 py-2 text-xs font-bold text-white"
              >
                Finish Revision Test
              </button>
            )}
          </div>
        </section>
      )}

      {/* Spaced-Repetition Revision Schedule (1, 3, 7 Days; 2 Consecutive Correct to Master) */}
      {revisionSchedules.length > 0 && (
        <section
          className="study-card space-y-3 p-5"
          aria-label="Scheduled mistake revisions"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-[#2B59C3]" aria-hidden="true" />
              <h2 className="text-sm font-bold text-[#141B29]">
                Spaced Revision Schedule ({openSchedules.length} active · 1, 3, 7-day cadence)
              </h2>
            </div>
            <span className="text-xs text-[#525C6E]">
              Mastered only after 2 consecutive correct revision attempts
            </span>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {revisionSchedules.slice(0, 6).map((sched) => {
              const linked = mistakes.find((m) => m.id === sched.mistakeId);
              const consecutive = sched.consecutiveCorrect ?? 0;
              const pattern = sched.schedulePatternDays ?? DEFAULT_REVISION_PATTERN_DAYS;
              const isEditing = editingSchedId === sched.id;

              return (
                <div
                  key={sched.id}
                  className="space-y-2.5 rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] p-3.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-[#141B29] truncate">
                        {linked ? linked.topic : sched.targetType}
                      </div>
                      <div className="font-mono text-[11px] text-[#525C6E]">
                        Pattern: [{pattern.join(', ')}]d · Current: {sched.intervalDays}d · Due{' '}
                        {sched.dueAt.slice(0, 10)}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                        sched.completed
                          ? 'bg-[#13795B]/15 text-[#13795B]'
                          : 'bg-[#2B59C3]/10 text-[#2B59C3]'
                      }`}
                    >
                      {sched.completed ? 'Mastered (2/2)' : `Streak ${consecutive}/2`}
                    </span>
                  </div>

                  {isEditing ? (
                    <div className="space-y-2 rounded-lg border border-[#E4DFD3] bg-white p-2.5">
                      <div className="grid gap-2 sm:grid-cols-2">
                        <label className="block text-[11px] font-semibold text-[#525C6E]">
                          Intervals (days)
                          <input
                            type="text"
                            aria-label="Edit schedule intervals"
                            value={patternDraft}
                            onChange={(e) => setPatternDraft(e.target.value)}
                            className="mt-0.5 w-full rounded-md border border-[#E4DFD3] px-2 py-1 text-xs text-[#141B29]"
                          />
                        </label>
                        <label className="block text-[11px] font-semibold text-[#525C6E]">
                          Due Date
                          <input
                            type="date"
                            aria-label="Edit schedule due date"
                            value={dueDateDraft}
                            onChange={(e) => setDueDateDraft(e.target.value)}
                            className="mt-0.5 w-full rounded-md border border-[#E4DFD3] px-2 py-1 text-xs text-[#141B29]"
                          />
                        </label>
                      </div>
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingSchedId(null)}
                          className="rounded-md border border-[#E4DFD3] px-2.5 py-1 text-[11px] font-semibold"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveScheduleEdit(sched.id)}
                          className="rounded-md bg-[#141B29] px-2.5 py-1 text-[11px] font-bold text-white"
                        >
                          Save Schedule
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => recordRevisionResult(sched.id, true)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#13795B] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#0F6149]"
                        >
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          <span>Record Correct</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => recordRevisionResult(sched.id, false)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#D95D39]/40 bg-white px-2.5 py-1 text-[11px] font-bold text-[#B84422]"
                        >
                          <XCircle className="h-3 w-3" aria-hidden="true" />
                          <span>Missed</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSchedId(sched.id);
                            setPatternDraft(pattern.join(', '));
                            setDueDateDraft(sched.dueAt.slice(0, 10));
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E4DFD3] bg-white px-2 py-1 text-[11px] font-semibold text-[#141B29]"
                        >
                          <Settings2 className="h-3 w-3" aria-hidden="true" />
                          <span>Modify</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateRevisionScheduleConfig(sched.id, {
                              reset: true,
                              patternDays: [...DEFAULT_REVISION_PATTERN_DAYS],
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E4DFD3] bg-white px-2 py-1 text-[11px] font-semibold text-[#525C6E]"
                        >
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          <span>Reset</span>
                        </button>
                      </div>
                    </div>
                  )}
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
            Add a Mistake or Skipped Question Manually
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
              Chapter / Topic
              <input
                type="text"
                value={draftTopic}
                onChange={(e) => setDraftTopic(e.target.value)}
                placeholder="e.g. Electrostatics"
                className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm text-[#141B29]"
              />
            </label>
            <label className="block text-xs font-semibold text-[#525C6E]">
              Mistake Tag
              <select
                value={draftReason}
                onChange={(e) => setDraftReason(e.target.value as LossReason)}
                className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-sm text-[#141B29]"
              >
                {STUDENT_LOSS_REASONS.map((r) => (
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
              What you wrote / Skipped reason
              <input
                type="text"
                value={draftYourAns}
                onChange={(e) => setDraftYourAns(e.target.value)}
                placeholder="e.g. Skipped due to time shortage"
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
            onChange={(e) =>
              setReasonFilter(e.target.value as CanonicalLossReason | 'All')
            }
            className="rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold text-[#141B29]"
          >
            <option value="All">All Mistake Tags</option>
            {STUDENT_LOSS_REASONS.map((r) => (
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
                    {mistake.chapter || mistake.topic}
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
                  <span>Tag cause:</span>
                  <select
                    value={normalizeLossReason(mistake.lossReason)}
                    onChange={(e) =>
                      updateMistakeLossReason(mistake.id, e.target.value as LossReason)
                    }
                    className="rounded-lg border border-[#E4DFD3] bg-[#FAF8F4] px-2.5 py-1 text-xs font-semibold text-[#141B29]"
                  >
                    {STUDENT_LOSS_REASONS.map((r) => (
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
