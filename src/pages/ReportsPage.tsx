import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Check, Copy } from 'lucide-react';
import { PageHeader, StatCard } from '../components/States';
import { useStudy } from '../context/StudyContext';
import type { LossReason, SubjectArea } from '../types';

export function ReportsPage() {
  const { attempts, mistakes, questions } = useStudy();
  const [copied, setCopied] = useState(false);

  const reasons: LossReason[] = [
    'Conceptual Gap',
    'Calculation Slip',
    'Misread Prompt',
    'Formula Recall',
    'Time Pressure',
  ];

  const lossSummary = reasons.map((reason) => ({
    reason,
    open: mistakes.filter(
      (m) => m.lossReason === reason && m.status !== 'Resolved'
    ).length,
    resolved: mistakes.filter(
      (m) => m.lossReason === reason && m.status === 'Resolved'
    ).length,
  }));

  const subjects: SubjectArea[] = ['Physics', 'Mathematics', 'Chemistry'];
  const subjectAccuracy = subjects.map((subject) => {
    const qIds = new Set(
      questions.filter((q) => q.subject === subject).map((q) => q.id)
    );
    const results = attempts.flatMap((a) =>
      a.questionResults.filter((r) => qIds.has(r.questionId))
    );
    const correct = results.filter((r) => r.isCorrect).length;
    const total = results.length;
    return {
      subject,
      accuracy: total > 0 ? Math.round((correct / total) * 100) : 0,
      attempted: total,
    };
  });

  const totalLostMarks = attempts.reduce(
    (sum, a) => sum + Math.max(0, a.totalMarks - a.scoredMarks),
    0
  );
  const topCause = [...lossSummary].sort(
    (a, b) => b.open + b.resolved - (a.open + a.resolved)
  )[0];

  const reportText = [
    'ExamMastery Diagnostic Summary',
    `Total Attempts Logged: ${attempts.length}`,
    `Total Mistakes Tracked: ${mistakes.length} (${
      mistakes.filter((m) => m.status === 'Resolved').length
    } resolved)`,
    `Primary Mark-Loss Pattern: ${topCause?.reason ?? 'None'}`,
    'Subject Accuracy:',
    ...subjectAccuracy.map(
      (s) => `- ${s.subject}: ${s.accuracy}% (${s.attempted} responses)`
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

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Diagnostic Analytics"
        title="Mark-Loss & Mastery Reports"
        description="See which error patterns cost you the most marks and track accuracy subject by subject."
        actions={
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
        }
      />

      <section className="grid gap-4 sm:grid-cols-3">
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
          label="Resolution Rate"
          value={
            mistakes.length > 0
              ? `${Math.round(
                  (mistakes.filter((m) => m.status === 'Resolved').length /
                    mistakes.length) *
                    100
                )}%`
              : '0%'
          }
          hint="Logged mistakes marked Resolved"
          tone="teal"
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="study-card p-5" aria-label="Open vs resolved mistakes chart">
          <h2 className="text-base font-bold text-[#141B29]">
            Open vs Resolved Mistakes by Cause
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
                  name="Resolved"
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
