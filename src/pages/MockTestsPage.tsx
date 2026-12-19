import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Flag,
  Play,
  Send,
  Timer,
} from 'lucide-react';
import { MathText } from '../components/MathText';
import { DemoBadge, PageHeader, SubjectBadge } from '../components/States';
import { useStudy } from '../context/StudyContext';
import type { AttemptQuestionResult } from '../types';

export function MockTestsPage() {
  const { questions, preferences, recordAttempt } = useStudy();
  const navigate = useNavigate();

  const [isRunning, setIsRunning] = useState(false);
  const [mockCount, setMockCount] = useState<4 | 8>(4);
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [initialDuration, setInitialDuration] = useState(300);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});

  const mockQuestions = questions.slice(0, mockCount);
  const activeQuestion = mockQuestions[currentIdx];

  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRunning]);

  const startMock = (count: 4 | 8, durationSec: number) => {
    setMockCount(count);
    setInitialDuration(durationSec);
    setSecondsLeft(durationSec);
    setCurrentIdx(0);
    setAnswers({});
    setFlagged({});
    setIsRunning(true);
  };

  const handleSubmitMock = () => {
    const questionResults: AttemptQuestionResult[] = mockQuestions.map((q) => {
      const selected = answers[q.id] ?? null;
      const isCorrect = selected === q.correctOptionId;
      const marksAwarded =
        selected === null
          ? 0
          : isCorrect
          ? q.marks
          : preferences.negativeMarkingEnabled
          ? -q.negativeMarks
          : 0;
      return {
        questionId: q.id,
        selectedOptionId: selected,
        isCorrect,
        timeSpentSeconds: Math.max(
          20,
          Math.round((initialDuration - secondsLeft) / mockQuestions.length)
        ),
        marksAwarded,
        lossReason: isCorrect ? undefined : selected ? q.typicalLossReason : 'Time Pressure',
      };
    });

    const totalMarks = mockQuestions.reduce((s, q) => s + q.marks, 0);
    const scoredMarks = questionResults.reduce((s, r) => s + r.marksAwarded, 0);
    const correctCount = questionResults.filter((r) => r.isCorrect).length;
    const unansweredCount = questionResults.filter(
      (r) => r.selectedOptionId === null
    ).length;
    const incorrectCount =
      mockQuestions.length - correctCount - unansweredCount;

    recordAttempt({
      title: `Demo Timed Mock (${mockQuestions.length} Questions)`,
      mode: 'mock',
      subject: 'Mixed',
      startedAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      durationSeconds: Math.max(1, initialDuration - secondsLeft),
      totalMarks,
      scoredMarks,
      correctCount,
      incorrectCount,
      unansweredCount,
      questionResults,
    });

    setIsRunning(false);
    navigate('/results');
  };

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formattedClock = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Exam Simulation"
        title="Timed Mock Tests"
        description="Practise pacing under realistic negative marking without peeking at explanations until submission."
      />

      {!isRunning ? (
        <div className="grid gap-5 md:grid-cols-2">
          <article className="study-card flex flex-col justify-between p-6">
            <div>
              <div className="flex items-center justify-between">
                <DemoBadge label="Quick Timed Drill" />
                <span className="font-mono text-xs font-semibold text-[#525C6E]">
                  5:00 min · 16 marks
                </span>
              </div>
              <h2 className="mt-3 text-lg font-extrabold text-[#141B29]">
                4-Question High-Trap Sprint
              </h2>
              <p className="mt-1.5 text-sm text-[#525C6E]">
                Fast mixed Physics, Mathematics & Chemistry test focusing on sign errors,
                integration constants, and formula precision.
              </p>
            </div>
            <button
              type="button"
              onClick={() => startMock(4, 300)}
              className="mt-5 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#D95D39] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#B84422]"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>Start 5-Min Mock</span>
            </button>
          </article>

          <article className="study-card flex flex-col justify-between p-6">
            <div>
              <div className="flex items-center justify-between">
                <DemoBadge label="Full Demo Set" />
                <span className="font-mono text-xs font-semibold text-[#525C6E]">
                  10:00 min · 32 marks
                </span>
              </div>
              <h2 className="mt-3 text-lg font-extrabold text-[#141B29]">
                8-Question Complete Diagnostic Mock
              </h2>
              <p className="mt-1.5 text-sm text-[#525C6E]">
                Covers all demonstration questions including Wheatstone symmetry, Bayes’
                theorem, kinetics half-lives, and projectile motion.
              </p>
            </div>
            <button
              type="button"
              onClick={() => startMock(8, 600)}
              className="mt-5 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#141B29] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#232D42]"
            >
              <Timer className="h-4 w-4" aria-hidden="true" />
              <span>Start 10-Min Mock</span>
            </button>
          </article>
        </div>
      ) : (
        activeQuestion && (
          <div className="grid gap-6 lg:grid-cols-3">
            <section className="study-card p-5 sm:p-6 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE0] pb-3">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#525C6E]">
                    Q{currentIdx + 1}/{mockQuestions.length}
                  </span>
                  <SubjectBadge subject={activeQuestion.subject} />
                  <span className="text-xs font-medium text-[#525C6E]">
                    {activeQuestion.topic}
                  </span>
                </div>
                <div
                  aria-live="off"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#FAF8F4] px-3 py-1 font-mono text-sm font-bold text-[#141B29] border border-[#E4DFD3]"
                >
                  <Clock className="h-4 w-4 text-[#D95D39]" aria-hidden="true" />
                  <span>{formattedClock}</span>
                </div>
              </div>

              <h2 className="mt-4 text-base font-semibold leading-relaxed text-[#141B29] sm:text-lg">
                <MathText text={activeQuestion.prompt} />
              </h2>

              <div className="mt-5 space-y-2.5">
                {activeQuestion.options.map((opt) => {
                  const chosen = answers[activeQuestion.id] === opt.id;
                  return (
                    <label
                      key={opt.id}
                      className={`flex min-h-[48px] cursor-pointer items-center gap-3 rounded-xl border px-4 py-2.5 transition ${
                        chosen
                          ? 'border-[#2B59C3] bg-[#2B59C3]/8 ring-1 ring-[#2B59C3]'
                          : 'border-[#E4DFD3] bg-white hover:bg-[#FAF8F4]'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`mock-${activeQuestion.id}`}
                        checked={chosen}
                        onChange={() =>
                          setAnswers((prev) => ({
                            ...prev,
                            [activeQuestion.id]: opt.id,
                          }))
                        }
                        className="h-4 w-4 accent-[#2B59C3]"
                      />
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#F3EFE6] font-mono text-xs font-bold">
                        {opt.label}
                      </span>
                      <span className="text-sm font-medium text-[#141B29]">
                        <MathText text={opt.text} />
                      </span>
                    </label>
                  );
                })}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEAE0] pt-4">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setFlagged((prev) => ({
                        ...prev,
                        [activeQuestion.id]: !prev[activeQuestion.id],
                      }))
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
                      flagged[activeQuestion.id]
                        ? 'border-amber-500 bg-amber-50 text-amber-900'
                        : 'border-[#E4DFD3] bg-white text-[#525C6E]'
                    }`}
                  >
                    <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {flagged[activeQuestion.id] ? 'Flagged' : 'Mark for Review'}
                    </span>
                  </button>
                  {answers[activeQuestion.id] && (
                    <button
                      type="button"
                      onClick={() =>
                        setAnswers((prev) => {
                          const next = { ...prev };
                          delete next[activeQuestion.id];
                          return next;
                        })
                      }
                      className="rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-xs font-semibold text-[#525C6E]"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={currentIdx === 0}
                    onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                    className="rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-xs font-bold text-[#141B29] disabled:opacity-40"
                  >
                    Previous
                  </button>
                  {currentIdx + 1 < mockQuestions.length ? (
                    <button
                      type="button"
                      onClick={() => setCurrentIdx((i) => i + 1)}
                      className="rounded-xl bg-[#141B29] px-4 py-2 text-xs font-bold text-white"
                    >
                      Next
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSubmitMock}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#13795B] px-4 py-2 text-xs font-bold text-white"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Submit Mock</span>
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* Navigator Palette */}
            <aside className="study-card flex flex-col justify-between p-5">
              <div>
                <h3 className="text-sm font-bold text-[#141B29]">
                  Question Navigator
                </h3>
                <p className="mt-1 text-xs text-[#525C6E]">
                  {Object.keys(answers).length} of {mockQuestions.length} answered
                </p>

                <div className="mt-4 grid grid-cols-4 gap-2">
                  {mockQuestions.map((q, idx) => {
                    const isAnswered = Boolean(answers[q.id]);
                    const isFlag = Boolean(flagged[q.id]);
                    const isCurrent = idx === currentIdx;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setCurrentIdx(idx)}
                        className={`h-10 rounded-xl border font-mono text-xs font-bold transition ${
                          isCurrent ? 'ring-2 ring-[#141B29]' : ''
                        } ${
                          isFlag
                            ? 'border-amber-400 bg-amber-100 text-amber-950'
                            : isAnswered
                            ? 'border-[#13795B] bg-[#13795B] text-white'
                            : 'border-[#E4DFD3] bg-[#FAF8F4] text-[#525C6E]'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={handleSubmitMock}
                className="mt-6 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#D95D39] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#B84422]"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Submit & View Results</span>
              </button>
            </aside>
          </div>
        )
      )}
    </div>
  );
}
