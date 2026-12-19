import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Check, Copy, Printer, Sparkles, Trash2 } from 'lucide-react';
import { AiGeneratedBadge, PageHeader, StatCard, SubjectBadge } from '../components/States';
import { StudyReportRenderer } from '../components/StudyReportRenderer';
import { useStudy } from '../context/StudyContext';
import {
  computeStudyStreakDays,
  computeWeakChapters,
  normalizeLossReason,
  STUDENT_LOSS_REASONS,
} from '../lib/assessmentEngine';
import type { SubjectArea } from '../types';

export function ReportsPage() {
  const {
    attempts,
    mistakes,
    questions,
    revisionSchedules,
    studyReports,
    backendConnected,
    generatePerformanceSummary,
    deleteSavedArtifact,
  } = useStudy();
  const [copied, setCopied] = useState(false);
  const [selectedReportId, setSelectedReportId] = useState(
    studyReports[0]?.id ?? ''
  );

  const [aiSummary, setAiSummary] = useState<{
    summary: string;
    coachingTip: string;
    provider: string;
  } | null>(null);
  const [aiSummaryErr, setAiSummaryErr] = useState<string | null>(null);
  const [loadingAiSummary, setLoadingAiSummary] = useState(false);

  const activeReport =
    studyReports.find((r) => r.id === selectedReportId) ?? studyReports[0];

  const lossSummary = STUDENT_LOSS_REASONS.map((reason) => ({
    reason,
    open: mistakes.filter(
      (m) => normalizeLossReason(m.lossReason) === reason && m.status !== 'Resolved'
    ).length,
    resolved: mistakes.filter(
      (m) => normalizeLossReason(m.lossReason) === reason && m.status === 'Resolved'
    ).length,
  }));

  const subjects: SubjectArea[] = ['Physics', 'Mathematics', 'Chemistry', 'Biology'];
  const subjectAccuracy = subjects
    .map((subject) => {
      const qIds = new Set(
        questions.filter((q) => q.subject === subject).map((q) => q.id)
      );
      const results = attempts.flatMap((a) =>
        a.questionResults.filter((r) => qIds.has(r.questionId))
      );
      const correct = results.filter((r) => r.isCorrect).length;
      const attempted = results.filter((r) => r.selectedOptionId !== null).length;
      return {
        subject,
        accuracy: attempted > 0 ? Math.round((correct / attempted) * 100) : 0,
        attempted,
      };
    })
    .filter((s) => s.attempted > 0 || s.subject !== 'Biology');

  const totalAnswered = attempts.reduce(
    (sum, a) => sum + a.correctCount + a.incorrectCount,
    0
  );
  const totalCorrect = attempts.reduce((sum, a) => sum + a.correctCount, 0);
  const overallAccuracyPct =
    totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;

  const totalLostMarks = attempts.reduce(
    (sum, a) => sum + Math.max(0, a.totalMarks - a.scoredMarks),
    0
  );
  const topCause = [...lossSummary].sort(
    (a, b) => b.open + b.resolved - (a.open + a.resolved)
  )[0];
  const weakChapters = computeWeakChapters(attempts, mistakes, questions);
  const studyStreak = computeStudyStreakDays(attempts, mistakes, revisionSchedules);

  const reportText = [
    'ExamMastery Deterministic Performance Report',
    `Study Streak: ${studyStreak} day(s) | Overall Accuracy: ${overallAccuracyPct}%`,
    `Total Attempts Logged: ${attempts.length}`,
    `Total Mistakes Tracked: ${mistakes.length} (${
      mistakes.filter((m) => m.status === 'Resolved').length
    } mastered)`,
    `Primary Mark-Loss Pattern: ${topCause?.reason ?? 'None'}`,
    'Recommended Revision Priorities (Code-Ranked):',
    ...weakChapters.slice(0, 4).map(
      (wc, idx) =>
        `${idx + 1}. ${wc.subject} - ${wc.chapter}: ${wc.accuracyPct}% accuracy, ${wc.openMistakes} open mistake(s), ${wc.lostMarks} marks lost`
    ),
  ].join('\n');

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(reportText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored gracefully
    }
  };

  const handleWriteAiSummary = async () => {
    setAiSummaryErr(null);
    if (!backendConnected) {
      setAiSummaryErr(
        'Backend server is offline. All performance statistics above are already calculated deterministically in code.'
      );
      return;
    }
    setLoadingAiSummary(true);
    try {
      const res = await generatePerformanceSummary({
        totalAttempts: attempts.length,
        accuracyPct: overallAccuracyPct,
        openMistakes: mistakes.filter((m) => m.status !== 'Resolved').length,
        resolvedMistakes: mistakes.filter((m) => m.status === 'Resolved').length,
        topWeakChapter: weakChapters[0]?.chapter,
        topLossReason: topCause?.reason,
      });
      setAiSummary({
        summary: res.result.summary,
        coachingTip: res.result.coachingTip,
        provider: `${res.meta.providerUsed} (${res.meta.modelId})`,
      });
    } catch (err) {
      setAiSummaryErr(
        err instanceof Error ? err.message : 'Unable to generate optional AI summary.'
      );
    } finally {
      setLoadingAiSummary(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Printable Performance & Study Reports"
        title="Mark-Loss & Mastery Reports"
        description="Code-calculated performance report built from actual attempts, mistake tags, and weak chapters—plus optional AI summaries and Studio reports."
        actions={
          <div className="no-print flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-sm font-bold text-[#141B29] hover:bg-[#F3EFE6]"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Print Performance Report</span>
            </button>
            <button
              type="button"
              onClick={handleCopyReport}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#141B29] px-4 py-2 text-sm font-bold text-white"
            >
              {copied ? (
                <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{copied ? 'Copied Summary' : 'Copy Text Report'}</span>
            </button>
          </div>
        }
      />

      {/* Code-Calculated Summary Metrics */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Overall Accuracy (Code)"
          value={`${overallAccuracyPct}%`}
          hint={`${totalCorrect}/${totalAnswered} across ${attempts.length} attempt(s)`}
          tone="teal"
        />
        <StatCard
          label="Cumulative Marks Missed"
          value={totalLostMarks}
          hint="Across all logged attempts"
          tone="terracotta"
        />
        <StatCard
          label="Top Mark-Loss Trigger"
          value={topCause?.reason ?? '—'}
          hint="Prioritize in Mistake Notebook"
          tone="cobalt"
        />
        <StatCard
          label="Study Streak & Mastery"
          value={`${studyStreak}d · ${
            mistakes.length > 0
              ? `${Math.round(
                  (mistakes.filter((m) => m.status === 'Resolved').length /
                    mistakes.length) *
                    100
                )}%`
              : '0%'
          }`}
          hint="Mastered after 2 consecutive passes"
        />
      </section>

      {/* Recommended Revision Priorities (Code-Ranked) */}
      <section
        className="study-card space-y-4 p-5"
        aria-label="Code-calculated revision priorities"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#141B29]">
              Recommended Revision Priorities (Code-Computed)
            </h2>
            <p className="text-xs text-[#525C6E]">
              Derived strictly from attempt scores, chapter accuracy, and open mistakes
            </p>
          </div>
          <button
            type="button"
            disabled={loadingAiSummary}
            onClick={handleWriteAiSummary}
            className="no-print inline-flex items-center gap-1.5 rounded-xl border border-[#2B59C3]/35 bg-[#2B59C3]/8 px-3.5 py-2 text-xs font-bold text-[#1E449E] hover:bg-[#2B59C3]/15 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {loadingAiSummary
                ? 'Writing Summary…'
                : 'Write Optional AI Summary'}
            </span>
          </button>
        </div>

        {aiSummary && (
          <div className="rounded-xl border border-[#2B59C3]/30 bg-[#FAF8F4] p-4 text-xs space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <AiGeneratedBadge />
              <span className="font-mono text-[11px] text-[#525C6E]">
                {aiSummary.provider}
              </span>
            </div>
            <p className="text-sm text-[#141B29]">{aiSummary.summary}</p>
            <p className="font-semibold text-[#13795B]">
              Coaching Tip: {aiSummary.coachingTip}
            </p>
          </div>
        )}
        {aiSummaryErr && (
          <p role="alert" className="text-xs font-semibold text-amber-800">
            {aiSummaryErr}
          </p>
        )}

        <div className="overflow-x-auto rounded-xl border border-[#E4DFD3]">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-[#F3EFE6] font-bold uppercase text-[#141B29]">
              <tr>
                <th className="px-4 py-2.5">Rank</th>
                <th className="px-4 py-2.5">Subject</th>
                <th className="px-4 py-2.5">Chapter</th>
                <th className="px-4 py-2.5">Accuracy</th>
                <th className="px-4 py-2.5">Open Mistakes</th>
                <th className="px-4 py-2.5">Marks Lost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4DFD3] bg-white">
              {weakChapters.slice(0, 5).map((wc, idx) => (
                <tr key={`${wc.subject}-${wc.chapter}`}>
                  <td className="px-4 py-2.5 font-mono font-bold text-[#D95D39]">
                    #{idx + 1}
                  </td>
                  <td className="px-4 py-2.5">
                    <SubjectBadge subject={wc.subject} />
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-[#141B29]">
                    {wc.chapter}
                  </td>
                  <td className="px-4 py-2.5 font-mono">{wc.accuracyPct}%</td>
                  <td className="px-4 py-2.5 font-mono">{wc.openMistakes}</td>
                  <td className="px-4 py-2.5 font-mono">{wc.lostMarks}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="study-card p-5" aria-label="Open vs resolved mistakes chart">
          <h2 className="text-base font-bold text-[#141B29]">
            Open vs Mastered Mistakes by Tag
          </h2>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={lossSummary}
                margin={{ top: 8, right: 12, left: -16, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EDE8DC" />
                <XAxis
                  dataKey="reason"
                  tick={{ fontSize: 10, fill: '#525C6E' }}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="open" name="Open" stackId="a" fill="#D95D39" />
                <Bar
                  dataKey="resolved"
                  name="Mastered"
                  stackId="a"
                  fill="#13795B"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="study-card p-5" aria-label="Accuracy by subject chart">
          <h2 className="text-base font-bold text-[#141B29]">
            Accuracy by Subject (%)
          </h2>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={subjectAccuracy}
                margin={{ top: 8, right: 12, left: -16, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EDE8DC" />
                <XAxis dataKey="subject" tick={{ fontSize: 12, fill: '#141B29' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v) => [`${v}%`, 'Accuracy']} />
                <Bar dataKey="accuracy" fill="#2B59C3" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Saved Study-Summary Reports */}
      {studyReports.length > 0 && (
        <section className="space-y-4" aria-label="Study-summary reports">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#141B29]">
              Saved Study-Summary Reports ({studyReports.length})
            </h2>
            <div className="no-print flex items-center gap-2">
              <Link
                to="/ai-studio?format=study_report"
                className="text-xs font-bold text-[#2B59C3] hover:underline"
              >
                + Generate New in Studio
              </Link>
              {activeReport && !activeReport.isDemo && (
                <button
                  type="button"
                  onClick={() => deleteSavedArtifact(activeReport.id, 'study_report')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Delete Report</span>
                </button>
              )}
            </div>
          </div>

          <div className="study-card no-print flex flex-wrap gap-2 p-4">
            {studyReports.map((rep) => (
              <button
                key={rep.id}
                type="button"
                onClick={() => setSelectedReportId(rep.id)}
                className={`rounded-xl border px-3.5 py-2 text-left text-xs font-semibold transition ${
                  activeReport?.id === rep.id
                    ? 'border-[#141B29] bg-[#141B29] text-white'
                    : 'border-[#E4DFD3] bg-[#FAF8F4] text-[#141B29]'
                }`}
              >
                <div>{rep.title}</div>
                <div className="mt-0.5 text-[11px] opacity-80">
                  {rep.subject} · {rep.revisionPriorities.length} priorities
                  {!rep.isDemo ? ' · AI' : ''}
                </div>
              </button>
            ))}
          </div>

          {activeReport && <StudyReportRenderer report={activeReport} />}
        </section>
      )}

      <section className="study-card p-5">
        <h2 className="text-sm font-bold uppercase tracking-wide text-[#525C6E]">
          Plain-Text Action Plan
        </h2>
        <pre className="mt-3 whitespace-pre-wrap rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] p-4 font-mono text-xs leading-relaxed text-[#141B29]">
          {reportText}
        </pre>
      </section>
    </div>
  );
}
