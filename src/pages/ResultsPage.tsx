import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BookmarkPlus, CheckCircle2, Clock, MinusCircle, XCircle } from 'lucide-react';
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
  computeAttemptAnalytics,
  normalizeLossReason,
  STUDENT_LOSS_REASONS,
} from '../lib/assessmentEngine';
import type { LossReason } from '../types';

export function ResultsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { attempts, questions, logMistake } = useStudy();
  const requestedAttemptId = searchParams.get('attemptId') ?? '';
  const [selectedAttemptId, setSelectedAttemptId] = useState(
    requestedAttemptId || attempts[0]?.id || ''
  );
  const [savedKeys, setSavedKeys] = useState<Record<string, boolean>>({});
  const [tagOverrides, setTagOverrides] = useState<Record<string, LossReason>>({});

  if (attempts.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Post-Test Review"
          title="Attempt Results"
          description="Detailed deterministic accuracy, chapter breakdown, time per question, and complete answer review."
        />
        <EmptyState
          title="No test attempts recorded yet"
          description="Complete a Practice Quiz or Timed Mock Test to inspect your mark breakdown here."
          actionLabel="Start Practice Quiz"
          onAction={() => navigate('/practice')}
        />
      </div>
    );
  }

  const attempt =
    attempts.find((a) => a.id === selectedAttemptId) ?? attempts[0];
  const analytics = computeAttemptAnalytics(attempt, questions);

  const chartData = attempt.questionResults.map((res, idx) => ({
    name: `Q${idx + 1}`,
    marks: res.marksAwarded,
    seconds: res.timeSpentSeconds,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Deterministic Attempt Diagnostic"
        title="Test Results & Mark-Loss Review"
        description="Code-calculated score, accuracy, time per question, chapter-wise breakdown, and complete answer review."
        actions={
          <Link
            to="/mistakes"
            className="inline-flex min-h-[40px] items-center rounded-xl bg-[#D95D39] px-4 py-2 text-sm font-bold text-white hover:bg-[#B84422]"
          >
            Open Mistake Notebook →
          </Link>
        }
      />

      {/* Attempt Selector */}
      <section className="study-card flex flex-wrap gap-2 p-4" aria-label="Select test attempt">
        {attempts.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => setSelectedAttemptId(a.id)}
            className={`rounded-xl border px-3.5 py-2 text-left text-xs font-semibold transition ${
              a.id === attempt.id
                ? 'border-[#141B29] bg-[#141B29] text-white'
                : 'border-[#E4DFD3] bg-[#FAF8F4] text-[#141B29]'
            }`}
          >
            <div>{a.title}</div>
            <div className="mt-0.5 font-mono text-[11px] opacity-80">
              {a.scoredMarks}/{a.totalMarks} marks · {a.mode}
            </div>
          </button>
        ))}
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Net Score"
          value={`${analytics.scoredMarks}/${analytics.totalMarks}`}
          hint={`${analytics.scorePct}% of max marks`}
          tone="terracotta"
        />
        <StatCard
          label="Accuracy"
          value={`${analytics.accuracyPct}%`}
          hint={`${analytics.attemptedCount} attempted`}
          tone="teal"
        />
        <StatCard
          label="Correct / Wrong / Skipped"
          value={`${analytics.correctCount} / ${analytics.incorrectCount} / ${analytics.unattemptedCount}`}
          tone="cobalt"
        />
        <StatCard
          label="Time & Pace"
          value={`${Math.floor(attempt.durationSeconds / 60)}m ${
            attempt.durationSeconds % 60
          }s`}
          hint={`Avg ${analytics.avgTimePerQuestion}s / question`}
        />
      </section>

      {/* Time per Question & Marks Chart */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="study-card p-5" aria-label="Question marks chart">
          <h2 className="text-base font-bold text-[#141B29]">
            Marks Awarded per Question
          </h2>
          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EDE8DC" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#525C6E' }} />
                <YAxis tick={{ fontSize: 12, fill: '#525C6E' }} />
                <Tooltip />
                <Bar dataKey="marks" name="Marks" fill="#2B59C3" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="study-card p-5" aria-label="Time per question chart">
          <h2 className="text-base font-bold text-[#141B29]">
            Time Spent per Question (seconds)
          </h2>
          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EDE8DC" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#525C6E' }} />
                <YAxis tick={{ fontSize: 12, fill: '#525C6E' }} />
                <Tooltip formatter={(v) => [`${v}s`, 'Time']} />
                <Bar dataKey="seconds" name="Seconds" fill="#13795B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Chapter-Wise Performance Breakdown */}
      {analytics.chapterStats.length > 0 && (
        <section className="study-card p-5" aria-label="Chapter-wise performance">
          <h2 className="text-base font-bold text-[#141B29]">
            Chapter-Wise Performance
          </h2>
          <div className="mt-3 overflow-x-auto rounded-xl border border-[#E4DFD3]">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-[#F3EFE6] font-bold uppercase text-[#141B29]">
                <tr>
                  <th className="px-4 py-2.5">Chapter</th>
                  <th className="px-4 py-2.5">Subject</th>
                  <th className="px-4 py-2.5">Correct / Wrong / Skip</th>
                  <th className="px-4 py-2.5">Accuracy</th>
                  <th className="px-4 py-2.5">Marks</th>
                  <th className="px-4 py-2.5">Avg Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4DFD3] bg-white">
                {analytics.chapterStats.map((ch) => (
                  <tr key={`${ch.subject}-${ch.chapter}`}>
                    <td className="px-4 py-2.5 font-semibold text-[#141B29]">
                      {ch.chapter}
                    </td>
                    <td className="px-4 py-2.5">
                      <SubjectBadge subject={ch.subject} />
                    </td>
                    <td className="px-4 py-2.5 font-mono">
                      {ch.correct} / {ch.incorrect} / {ch.unattempted}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-bold text-[#13795B]">
                      {ch.accuracyPct}%
                    </td>
                    <td className="px-4 py-2.5 font-mono">
                      {ch.scoredMarks}/{ch.maxMarks}
                    </td>
                    <td className="px-4 py-2.5 font-mono">{ch.avgSeconds}s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Complete Answer Review */}
      <section className="space-y-3" aria-label="Question-by-question review">
        <h2 className="text-base font-bold text-[#141B29]">
          Complete Answer Review
        </h2>
        {attempt.questionResults.map((res, idx) => {
          const q = questions.find((item) => item.id === res.questionId);
          if (!q) return null;
          const selectedOpt = q.options.find((o) => o.id === res.selectedOptionId);
          const correctOpt = q.options.find((o) => o.id === q.correctOptionId);
          const key = `${attempt.id}-${q.id}`;
          const isSkipped = res.selectedOptionId === null;
          const chosenReason =
            tagOverrides[key] ??
            (isSkipped
              ? 'Time Shortage'
              : res.lossReason
              ? normalizeLossReason(res.lossReason)
              : normalizeLossReason(q.typicalLossReason));

          return (
            <article key={key} className="study-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE0] pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#525C6E]">
                    Q{idx + 1}
                  </span>
                  <SubjectBadge subject={q.subject} />
                  <span className="text-xs font-medium text-[#525C6E]">
                    {q.chapter || q.topic}
                  </span>
                  {res.confidence && (
                    <span className="rounded-md border border-[#E4DFD3] bg-[#FAF8F4] px-2 py-0.5 text-[11px] font-semibold text-[#525C6E]">
                      {res.confidence}
                    </span>
                  )}
                  {res.lossReason && <LossReasonBadge reason={res.lossReason} />}
                </div>
                <div className="flex items-center gap-3 font-mono text-xs font-bold">
                  <span className="inline-flex items-center gap-1 text-[#525C6E]">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {res.timeSpentSeconds}s
                  </span>
                  {isSkipped ? (
                    <span className="inline-flex items-center gap-1 text-[#525C6E]">
                      <MinusCircle className="h-4 w-4" aria-hidden="true" />
                      Unattempted (0)
                    </span>
                  ) : res.isCorrect ? (
                    <span className="inline-flex items-center gap-1 text-[#13795B]">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      +{res.marksAwarded}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[#D95D39]">
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                      {res.marksAwarded}
                    </span>
                  )}
                </div>
              </div>

              <p className="mt-3 text-sm font-semibold text-[#141B29]">
                <MathText text={q.prompt} />
              </p>

              <div className="mt-3 flex flex-wrap gap-4 text-xs text-[#525C6E]">
                <span>
                  <strong className="text-[#141B29]">Your answer:</strong>{' '}
                  {selectedOpt ? (
                    <MathText text={`${selectedOpt.label}: ${selectedOpt.text}`} />
                  ) : (
                    'Unattempted'
                  )}
                </span>
                <span>
                  <strong className="text-[#13795B]">Correct:</strong>{' '}
                  {correctOpt && (
                    <MathText text={`${correctOpt.label}: ${correctOpt.text}`} />
                  )}
                </span>
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-[#525C6E]">
                <strong className="text-[#141B29]">Explanation:</strong>{' '}
                <MathText text={q.explanation} />
              </p>

              {!res.isCorrect && (
                <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-[#EFEAE0] pt-3">
                  <select
                    aria-label={`Tag mistake for Q${idx + 1}`}
                    value={chosenReason}
                    onChange={(e) =>
                      setTagOverrides((prev) => ({
                        ...prev,
                        [key]: e.target.value as LossReason,
                      }))
                    }
                    className="rounded-lg border border-[#E4DFD3] bg-[#FAF8F4] px-2.5 py-1.5 text-xs font-semibold text-[#141B29]"
                  >
                    {STUDENT_LOSS_REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={Boolean(savedKeys[key])}
                    onClick={() => {
                      logMistake({
                        questionId: q.id,
                        attemptId: attempt.id,
                        subject: q.subject,
                        chapter: q.chapter || q.topic,
                        topic: q.topic,
                        questionPrompt: q.prompt,
                        yourAnswer: selectedOpt
                          ? `${selectedOpt.label}: ${selectedOpt.text}`
                          : 'Skipped / Unattempted',
                        correctAnswer: correctOpt
                          ? `${correctOpt.label}: ${correctOpt.text}`
                          : '',
                        lossReason: chosenReason,
                        diagnosisNote: isSkipped
                          ? `Manually added skipped question from "${attempt.title}".`
                          : `Logged from attempt "${attempt.title}".`,
                        fixRule: q.commonTrap,
                        status: 'Needs Review',
                      });
                      setSavedKeys((prev) => ({ ...prev, [key]: true }));
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2B59C3] px-3.5 py-2 text-xs font-bold text-white disabled:bg-[#13795B]"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {savedKeys[key]
                        ? 'Saved to Mistake Notebook'
                        : isSkipped
                        ? 'Add Skipped Question to Notebook'
                        : 'Log to Mistake Notebook'}
                    </span>
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </section>
    </div>
  );
}
