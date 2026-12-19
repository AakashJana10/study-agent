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
import {
  ArrowRight,
  BookMarked,
  CalendarClock,
  CheckCircle2,
  Flame,
  Target,
  Timer,
} from 'lucide-react';
import {
  LossReasonBadge,
  PageHeader,
  StatCard,
  SubjectBadge,
} from '../components/States';
import { MathText } from '../components/MathText';
import { useStudy } from '../context/StudyContext';
import {
  computeStudyStreakDays,
  computeWeakChapters,
  normalizeLossReason,
  STUDENT_LOSS_REASONS,
  type CanonicalLossReason,
} from '../lib/assessmentEngine';

const REASON_COLORS: Record<CanonicalLossReason, string> = {
  'Concept Gap': '#D95D39',
  'Calculation Error': '#D97706',
  'Misread Question': '#2B59C3',
  'Time Shortage': '#475569',
  Guess: '#7C3AED',
};

export function DashboardPage() {
  const {
    attempts,
    mistakes,
    questions,
    revisionSchedules,
    preferences,
  } = useStudy();

  const totalAnswered = attempts.reduce(
    (sum, a) => sum + a.correctCount + a.incorrectCount,
    0
  );
  const totalCorrect = attempts.reduce((sum, a) => sum + a.correctCount, 0);
  const accuracyPct =
    totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;

  const studyStreak = computeStudyStreakDays(attempts, mistakes, revisionSchedules);
  const weakChapters = computeWeakChapters(attempts, mistakes, questions);
  const openMistakes = mistakes.filter((m) => m.status !== 'Resolved');
  const resolvedMistakes = mistakes.filter((m) => m.status === 'Resolved');
  const upcomingRevisions = [...revisionSchedules]
    .filter((s) => !s.completed)
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));

  const reasonCounts = STUDENT_LOSS_REASONS.map((reason) => ({
    reason,
    shortLabel: reason.split(' ')[0],
    count: mistakes.filter((m) => normalizeLossReason(m.lossReason) === reason).length,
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

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Performance Overview"
        title="Readiness & Mark-Loss Dashboard"
        description={`Tracking progress toward ${preferences.targetExam}. Spot weak chapters, streak consistency, and upcoming spaced-revision checks.`}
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
          label="Study Streak"
          value={`${studyStreak} day${studyStreak === 1 ? '' : 's'}`}
          hint="Consecutive active practice/revision days"
          icon={<Flame className="h-4 w-4 text-[#D95D39]" />}
          tone="terracotta"
        />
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
          hint={`${resolvedMistakes.length} mastered (2 consecutive passes)`}
          icon={<BookMarked className="h-4 w-4 text-[#2B59C3]" />}
          tone="cobalt"
        />
        <StatCard
          label="Upcoming Revisions"
          value={upcomingRevisions.length}
          hint={`Daily target: ${preferences.dailyGoalQuestions} questions`}
          icon={<CalendarClock className="h-4 w-4 text-[#141B29]" />}
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Weak Chapters Diagnostic */}
        <section className="study-card p-5" aria-label="Weak chapters">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#141B29]">
                Weak Chapters to Prioritize
              </h2>
              <p className="text-xs text-[#525C6E]">
                Ranked by open mistakes, marks lost, and chapter accuracy
              </p>
            </div>
            <Link
              to="/reports"
              className="text-xs font-semibold text-[#2B59C3] hover:underline"
            >
              Printable Report →
            </Link>
          </div>

          <div className="space-y-2.5">
            {weakChapters.slice(0, 4).map((wc) => (
              <div
                key={`${wc.subject}-${wc.chapter}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] px-3.5 py-2.5 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <SubjectBadge subject={wc.subject} />
                    <span className="font-bold text-[#141B29]">{wc.chapter}</span>
                  </div>
                  <div className="font-mono text-[11px] text-[#525C6E]">
                    Accuracy: {wc.accuracyPct}% · Open mistakes: {wc.openMistakes} · Lost: {wc.lostMarks}m
                  </div>
                </div>
                <Link
                  to={`/practice?subject=${encodeURIComponent(wc.subject)}&chapter=${encodeURIComponent(wc.chapter)}`}
                  className="rounded-lg bg-[#141B29] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#232D42]"
                >
                  Practise Chapter →
                </Link>
              </div>
            ))}
          </div>
        </section>

        {/* Upcoming Revisions */}
        <section className="study-card p-5" aria-label="Upcoming spaced revisions">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#141B29]">
                Upcoming Spaced Revisions (1, 3, 7 Days)
              </h2>
              <p className="text-xs text-[#525C6E]">
                Two consecutive correct passes mark a mistake mastered
              </p>
            </div>
            <Link
              to="/mistakes"
              className="text-xs font-semibold text-[#D95D39] hover:underline"
            >
              Start Revision Test →
            </Link>
          </div>

          <div className="space-y-2.5">
            {upcomingRevisions.slice(0, 4).map((sched) => {
              const linked = mistakes.find((m) => m.id === sched.mistakeId);
              return (
                <div
                  key={sched.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-bold text-[#141B29]">
                      {linked ? linked.topic : sched.targetType}
                    </div>
                    <div className="font-mono text-[11px] text-[#525C6E]">
                      Due {sched.dueAt.slice(0, 10)} · {sched.intervalDays}d step · Streak{' '}
                      {sched.consecutiveCorrect ?? 0}/2
                    </div>
                  </div>
                  {linked && <LossReasonBadge reason={linked.lossReason} />}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Mark Loss Causes Chart */}
        <section className="study-card p-5" aria-label="Mark loss causes chart">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#141B29]">
                Where Marks Were Lost
              </h2>
              <p className="text-xs text-[#525C6E]">
                Logged mistake count by student error tag
              </p>
            </div>
            <Link
              to="/mistakes"
              className="text-xs font-semibold text-[#2B59C3] hover:underline"
            >
              Open Notebook →
            </Link>
          </div>
          <div className="h-56 w-full">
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

        {/* Recent Attempts */}
        <section className="study-card p-5" aria-label="Recent attempts">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#141B29]">
                Recent Practice & Mock Attempts
              </h2>
              <p className="text-xs text-[#525C6E]">
                Click any attempt to inspect per-question & chapter analytics
              </p>
            </div>
            <Link
              to="/results"
              className="text-xs font-semibold text-[#2B59C3] hover:underline"
            >
              All Results →
            </Link>
          </div>

          <div className="space-y-2.5 mb-4">
            {attempts.slice(0, 3).map((att) => {
              const total = att.correctCount + att.incorrectCount;
              const acc = total > 0 ? Math.round((att.correctCount / total) * 100) : 0;
              return (
                <Link
                  key={att.id}
                  to={`/results?attemptId=${encodeURIComponent(att.id)}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] px-3.5 py-2.5 text-xs hover:bg-[#EFEAE0]"
                >
                  <div>
                    <div className="font-bold text-[#141B29]">{att.title}</div>
                    <div className="font-mono text-[11px] text-[#525C6E]">
                      {att.mode} · {att.completedAt.slice(0, 10)} · {acc}% accuracy
                    </div>
                  </div>
                  <span className="font-mono font-bold text-[#13795B]">
                    {att.scoredMarks}/{att.totalMarks}
                  </span>
                </Link>
              );
            })}
          </div>

          <div className="h-36 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={attemptTrendData}
                margin={{ top: 4, right: 12, left: -18, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EDE8DC" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#525C6E' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#525C6E' }} />
                <Tooltip formatter={(v) => [`${v}%`, 'Net Score']} />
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
