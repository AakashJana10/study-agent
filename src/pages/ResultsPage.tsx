import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BookmarkPlus, CheckCircle2, MinusCircle, XCircle } from 'lucide-react';
import { MathText } from '../components/MathText';
import {
  EmptyState,
  LossReasonBadge,
  PageHeader,
  StatCard,
  SubjectBadge,
} from '../components/States';
import { useStudy } from '../context/StudyContext';

export function ResultsPage() {
  const navigate = useNavigate();
  const { attempts, questions, logMistake } = useStudy();
  const [selectedAttemptId, setSelectedAttemptId] = useState(
    attempts[0]?.id ?? ''
  );
  const [savedKeys, setSavedKeys] = useState<Record<string, boolean>>({});

  if (attempts.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Post-Test Review"
          title="Attempt Results"
          description="Detailed accuracy, negative marks lost, and question-by-question error analysis."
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

  const chartData = attempt.questionResults.map((res, idx) => ({
    name: `Q${idx + 1}`,
    marks: res.marksAwarded,
    seconds: res.timeSpentSeconds,
  }));

  const accuracy =
    attempt.correctCount + attempt.incorrectCount > 0
      ? Math.round(
          (attempt.correctCount /
            (attempt.correctCount + attempt.incorrectCount)) *
            100
        )
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Attempt Diagnostic"
        title="Test Results & Mark-Loss Review"
        description="Inspect where marks were gained or lost on each question and move errors directly into your Mistake Notebook."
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
          value={`${attempt.scoredMarks}/${attempt.totalMarks}`}
          tone="terracotta"
        />
        <StatCard label="Accuracy" value={`${accuracy}%`} tone="teal" />
        <StatCard
          label="Correct / Wrong / Skip"
          value={`${attempt.correctCount} / ${attempt.incorrectCount} / ${attempt.unansweredCount}`}
          tone="cobalt"
        />
        <StatCard
          label="Total Time"
          value={`${Math.floor(attempt.durationSeconds / 60)}m ${
            attempt.durationSeconds % 60
          }s`}
        />
      </section>

      {/* Per-Question Marks Chart */}
      <section className="study-card p-5" aria-label="Question marks chart">
        <h2 className="text-base font-bold text-[#141B29]">
          Marks Awarded vs Time Spent (s)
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

      {/* Question-by-question Review */}
      <section className="space-y-3" aria-label="Question-by-question review">
        <h2 className="text-base font-bold text-[#141B29]">
          Question Breakdown
        </h2>
        {attempt.questionResults.map((res, idx) => {
          const q = questions.find((item) => item.id === res.questionId);
          if (!q) return null;
          const selectedOpt = q.options.find((o) => o.id === res.selectedOptionId);
          const correctOpt = q.options.find((o) => o.id === q.correctOptionId);
          const key = `${attempt.id}-${q.id}`;

          return (
            <article key={key} className="study-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE0] pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#525C6E]">
                    Q{idx + 1}
                  </span>
                  <SubjectBadge subject={q.subject} />
                  <span className="text-xs font-medium text-[#525C6E]">
                    {q.topic}
                  </span>
                  {res.lossReason && <LossReasonBadge reason={res.lossReason} />}
                </div>
                <div className="flex items-center gap-2 font-mono text-xs font-bold">
                  {res.selectedOptionId === null ? (
                    <span className="inline-flex items-center gap-1 text-[#525C6E]">
                      <MinusCircle className="h-4 w-4" aria-hidden="true" />
                      Skipped (0)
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
                    'Unanswered'
                  )}
                </span>
                <span>
                  <strong className="text-[#13795B]">Correct:</strong>{' '}
                  {correctOpt && (
                    <MathText text={`${correctOpt.label}: ${correctOpt.text}`} />
                  )}
                </span>
                <span>Time: {res.timeSpentSeconds}s</span>
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-[#525C6E]">
                <strong className="text-[#141B29]">Explanation:</strong>{' '}
                <MathText text={q.explanation} />
              </p>

              {!res.isCorrect && (
                <div className="mt-3 flex justify-end">
                  <button
                    type="button"
                    disabled={Boolean(savedKeys[key])}
                    onClick={() => {
                      logMistake({
                        questionId: q.id,
                        attemptId: attempt.id,
                        subject: q.subject,
                        topic: q.topic,
                        questionPrompt: q.prompt,
                        yourAnswer: selectedOpt
                          ? `${selectedOpt.label}: ${selectedOpt.text}`
                          : 'Skipped under time pressure',
                        correctAnswer: correctOpt
                          ? `${correctOpt.label}: ${correctOpt.text}`
                          : '',
                        lossReason: res.lossReason ?? q.typicalLossReason,
                        diagnosisNote: `Logged from attempt "${attempt.title}".`,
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
