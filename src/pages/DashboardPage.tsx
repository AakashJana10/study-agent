import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, BookMarked, CheckCircle2, Flame, Target, Timer } from 'lucide-react';
import {
  LossReasonBadge,
  PageHeader,
  StatCard,
  SubjectBadge,
} from '../components/States';
import { MathText } from '../components/MathText';
import { useStudy } from '../context/StudyContext';
import type { LossReason } from '../types';

const REASON_COLORS: Record<LossReason, string> = {
  'Conceptual Gap': '#D95D39',
  'Calculation Slip': '#D97706',
  'Misread Prompt': '#2B59C3',
  'Formula Recall': '#EA580C',
  'Time Pressure': '#475569',
};

export function DashboardPage() {
  const { attempts, mistakes, flashcards, questions, preferences } = useStudy();

  const totalAnswered = attempts.reduce(
    (sum, a) => sum + a.correctCount + a.incorrectCount,
    0
  );
  const totalCorrect = attempts.reduce((sum, a) => sum + a.correctCount, 0);
  const accuracyPct =
    totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;

  const openMistakes = mistakes.filter((m) => m.status !== 'Resolved');
  const resolvedMistakes = mistakes.filter((m) => m.status === 'Resolved');

  const reasonCounts = (
    [
      'Conceptual Gap',
      'Formula Recall',
      'Misread Prompt',
      'Calculation Slip',
      'Time Pressure',
    ] as LossReason[]
  ).map((reason) => ({
    reason,
    shortLabel: reason.split(' ')[0],
    count: mistakes.filter((m) => m.lossReason === reason).length,
    color: REASON_COLORS[reason],
  }));

  const attemptTrendData = [...attempts]
    .slice(0, 6)
    .reverse()
    .map((att, idx) => ({
      name: `Run ${idx + 1}`,
      scorePct:
        att.totalMarks > 0
          ? Math.max(0, Math.round((att.scoredMarks / att.totalMarks) * 100))
          : 0,
      scored: att.scoredMarks,
      total: att.totalMarks,
    }));

  const masteredCards = flashcards.filter((fc) => fc.confidence === 'mastered').length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Performance Overview"
        title="Readiness & Mark-Loss Dashboard"
        description={`Tracking progress toward ${preferences.targetExam}. Spot recurring error patterns before your next mock test.`}
        actions={
          <>
            <Link
              to="/practice"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#D95D39] px-4 py-2 text-sm font-bold text-white hover:bg-[#B84422]"
            >
              <Target className="h-4 w-4" aria-hidden="true" />
              <span>Practise Now</span>
            </Link>
            <Link
              to="/mock-tests"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-sm font-semibold text-[#141B29] hover:bg-[#F3EFE6]"
            >
              <Timer className="h-4 w-4" aria-hidden="true" />
              <span>Take Timed Mock</span>
            </Link>
          </>
        }
      />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Overall Accuracy"
          value={`${accuracyPct}%`}
          hint={`${totalCorrect} correct out of ${totalAnswered} attempted`}
          icon={<CheckCircle2 className="h-4 w-4 text-[#13795B]" />}
          tone="teal"
        />
        <StatCard
          label="Active Mistakes"
          value={openMistakes.length}
          hint={`${resolvedMistakes.length} resolved so far`}
          icon={<BookMarked className="h-4 w-4 text-[#D95D39]" />}
          tone="terracotta"
        />
        <StatCard
          label="Flashcard Mastery"
          value={`${masteredCards}/${flashcards.length}`}
          hint="Cards marked Mastered"
          icon={<Flame className="h-4 w-4 text-[#2B59C3]" />}
          tone="cobalt"
        />
        <StatCard
          label="Question Bank"
          value={questions.length}
          hint={`Daily target: ${preferences.dailyGoalQuestions} questions`}
          icon={<Target className="h-4 w-4 text-[#141B29]" />}
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Mark Loss Causes Chart */}
        <section className="study-card p-5" aria-label="Mark loss causes chart">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#141B29]">
                Where Marks Were Lost
              </h2>
              <p className="text-xs text-[#525C6E]">
                Logged mistake count by diagnostic root cause
              </p>
            </div>
            <Link
              to="/reports"
              className="text-xs font-semibold text-[#2B59C3] hover:underline"
            >
              Full Report →
            </Link>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={reasonCounts}
                margin={{ top: 8, right: 12, left: -18, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EDE8DC" />
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fontSize: 12, fill: '#525C6E' }}
                  axisLine={{ stroke: '#E4DFD3' }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: '#525C6E' }}
                  axisLine={{ stroke: '#E4DFD3' }}
                />
                <Tooltip
                  formatter={(value) => [`${value} mistake(s)`, 'Logged']}
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.reason ?? ''
                  }
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {reasonCounts.map((entry) => (
                    <Cell key={entry.reason} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Score Progression Chart */}
        <section className="study-card p-5" aria-label="Score progression chart">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#141B29]">
                Attempt Score Percentage
              </h2>
              <p className="text-xs text-[#525C6E]">
                Net marks achieved across recorded practice and mock attempts
              </p>
            </div>
            <Link
              to="/results"
              className="text-xs font-semibold text-[#2B59C3] hover:underline"
            >
              Inspect Results →
            </Link>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={attemptTrendData}
                margin={{ top: 8, right: 12, left: -18, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EDE8DC" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12, fill: '#525C6E' }}
                  axisLine={{ stroke: '#E4DFD3' }}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fontSize: 12, fill: '#525C6E' }}
                  axisLine={{ stroke: '#E4DFD3' }}
                />
                <Tooltip
                  formatter={(value) => [`${value}%`, 'Net Score']}
                />
                <Bar dataKey="scorePct" fill="#13795B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Priority Mistakes Queue */}
      <section className="study-card p-5" aria-label="Priority mistakes to revise">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#141B29]">
              Top Priority Mistakes to Revise
            </h2>
            <p className="text-xs text-[#525C6E]">
              Focus on unresolved items before taking another full test
            </p>
          </div>
          <Link
            to="/mistakes"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#D95D39] hover:underline"
          >
            <span>Open Mistake Notebook</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          {openMistakes.slice(0, 3).map((m) => (
            <div
              key={m.id}
              className="rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] p-4"
            >
              <div className="flex flex-wrap items-center gap-2">
                <SubjectBadge subject={m.subject} />
                <LossReasonBadge reason={m.lossReason} />
              </div>
              <p className="mt-2.5 text-sm font-semibold text-[#141B29]">
                <MathText text={m.questionPrompt} />
              </p>
              <p className="mt-2 text-xs text-[#525C6E]">
                <strong className="text-[#13795B]">Fix rule:</strong>{' '}
                <MathText text={m.fixRule} />
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
