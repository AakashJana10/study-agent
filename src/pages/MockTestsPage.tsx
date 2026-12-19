import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Flag,
  Play,
  RotateCcw,
  Send,
  Timer,
} from 'lucide-react';
import { MathText } from '../components/MathText';
import { AiGeneratedBadge, DemoBadge, PageHeader, SubjectBadge } from '../components/States';
import { useOptionalAuth } from '../context/AuthContext';
import { useStudy } from '../context/StudyContext';
import {
  buildAttemptFromMockSession,
  clearInProgressMockAttempt,
  computeRemainingSeconds,
  loadInProgressMockAttempt,
  normalizeLossReason,
  saveInProgressMockAttempt,
} from '../lib/assessmentEngine';
import type { ConfidenceTag, InProgressMockAttempt, Question } from '../types';

export function MockTestsPage() {
  const auth = useOptionalAuth();
  const userId = auth?.user?.id ?? null;
  const { quizzes, questions, preferences, recordAttempt, logMistake } = useStudy();
  const navigate = useNavigate();

  // Setup state
  const [selectedPoolId, setSelectedPoolId] = useState<string>('demo-4');
  const [customMinutesInput, setCustomMinutesInput] = useState<string>('10');
  const [negativeMarking, setNegativeMarking] = useState<boolean>(
    preferences.negativeMarkingEnabled
  );

  // Active test state (lazy recovery prevents cascading effect renders on mount)
  const [activeAttempt, setActiveAttempt] = useState<InProgressMockAttempt | null>(() => {
    const recovered = loadInProgressMockAttempt(userId);
    return recovered && !recovered.submitted ? recovered : null;
  });
  const [secondsLeft, setSecondsLeft] = useState<number>(() => {
    const recovered = loadInProgressMockAttempt(userId);
    if (!recovered || recovered.submitted) return 300;
    return computeRemainingSeconds(recovered.endsAtEpochMs);
  });
  const [resumedNotice, setResumedNotice] = useState<boolean>(() => {
    const recovered = loadInProgressMockAttempt(userId);
    return Boolean(
      recovered &&
        !recovered.submitted &&
        computeRemainingSeconds(recovered.endsAtEpochMs) > 0
    );
  });
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const submittedRef = useRef(false);

  const aiQuizzes = useMemo(() => quizzes.filter((q) => !q.isDemo), [quizzes]);

  const activeQuestions: Question[] = useMemo(() => {
    if (!activeAttempt) return [];
    const qMap = new Map(questions.map((q) => [q.id, q]));
    return activeAttempt.questionIds
      .map((id) => qMap.get(id))
      .filter((q): q is Question => Boolean(q));
  }, [activeAttempt, questions]);

  const finalizeMockSubmission = useCallback(
    (snapshot: InProgressMockAttempt, autoExpired: boolean) => {
      if (submittedRef.current || snapshot.submitted) return;
      submittedRef.current = true;

      const qMap = new Map(questions.map((q) => [q.id, q]));
      const sessionQuestions = snapshot.questionIds
        .map((id) => qMap.get(id))
        .filter((q): q is Question => Boolean(q));

      const remaining = computeRemainingSeconds(snapshot.endsAtEpochMs);
      const elapsedSeconds = autoExpired
        ? snapshot.durationSeconds
        : Math.max(1, snapshot.durationSeconds - remaining);

      const attemptInput = buildAttemptFromMockSession({
        title: snapshot.title,
        mode: 'mock',
        questions: sessionQuestions,
        answers: snapshot.answers,
        timeSpentByQuestion: snapshot.timeSpentByQuestion,
        confidenceByQuestion: snapshot.confidenceByQuestion,
        negativeMarkingEnabled: snapshot.negativeMarkingEnabled,
        startedAt: snapshot.startedAt,
        completedAt: new Date().toISOString(),
        elapsedSeconds,
      });

      const createdAttempt = recordAttempt(attemptInput);

      // Auto-save incorrect (answered wrong) questions to Mistake Notebook
      for (const res of attemptInput.questionResults) {
        if (res.selectedOptionId !== null && !res.isCorrect) {
          const q = qMap.get(res.questionId);
          if (!q) continue;
          const yourOpt = q.options.find((o) => o.id === res.selectedOptionId);
          const correctOpt = q.options.find((o) => o.id === q.correctOptionId);
          logMistake({
            attemptId: createdAttempt.id,
            questionId: q.id,
            subject: q.subject,
            chapter: q.chapter || q.topic,
            topic: q.topic,
            questionPrompt: q.prompt,
            yourAnswer: yourOpt ? `${yourOpt.label}: ${yourOpt.text}` : 'Wrong option',
            correctAnswer: correctOpt ? `${correctOpt.label}: ${correctOpt.text}` : '',
            lossReason: res.lossReason ?? normalizeLossReason(q.typicalLossReason),
            diagnosisNote:
              res.confidence === 'Guessing'
                ? `Guessed in timed mock "${snapshot.title}".`
                : `Missed during timed mock "${snapshot.title}".`,
            fixRule: q.commonTrap,
            status: 'Needs Review',
          });
        }
      }

      clearInProgressMockAttempt(userId);
      setActiveAttempt(null);
      setShowConfirmModal(false);
      navigate('/results');
    },
    [questions, recordAttempt, logMistake, userId, navigate]
  );

  const activeAttemptKey = activeAttempt?.attemptKey;
  const activeAttemptEndsAt = activeAttempt?.endsAtEpochMs ?? 0;
  const activeAttemptSubmitted = activeAttempt?.submitted ?? true;

  // Countdown + per-question time tracker
  useEffect(() => {
    if (!activeAttemptKey || activeAttemptSubmitted) return;

    const id = window.setInterval(() => {
      const remaining = computeRemainingSeconds(activeAttemptEndsAt);
      setSecondsLeft(remaining);

      setActiveAttempt((prev) => {
        if (!prev || prev.submitted) return prev;
        const activeQId = prev.questionIds[prev.currentIdx];
        const nextSnapshot: InProgressMockAttempt = {
          ...prev,
          timeSpentByQuestion: activeQId
            ? {
                ...prev.timeSpentByQuestion,
                [activeQId]: (prev.timeSpentByQuestion[activeQId] ?? 0) + 1,
              }
            : prev.timeSpentByQuestion,
        };
        saveInProgressMockAttempt(nextSnapshot, userId);
        return nextSnapshot;
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [activeAttemptKey, activeAttemptEndsAt, activeAttemptSubmitted, userId]);

  useEffect(() => {
    if (!showConfirmModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowConfirmModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showConfirmModal]);

  // Automatic submission at timer expiry
  useEffect(() => {
    if (activeAttempt && !activeAttempt.submitted && secondsLeft <= 0) {
      finalizeMockSubmission(activeAttempt, true);
    }
  }, [secondsLeft, activeAttempt, finalizeMockSubmission]);

  const startMockSession = (options: {
    title: string;
    questionsList: Question[];
    durationSec: number;
    useNegMarking: boolean;
  }) => {
    if (options.questionsList.length === 0) return;
    submittedRef.current = false;
    const now = Date.now();
    const fresh: InProgressMockAttempt = {
      attemptKey: `mock-${now}`,
      title: options.title,
      questionIds: options.questionsList.map((q) => q.id),
      durationSeconds: options.durationSec,
      startedAt: new Date(now).toISOString(),
      endsAtEpochMs: now + options.durationSec * 1000,
      currentIdx: 0,
      answers: {},
      flagged: {},
      timeSpentByQuestion: {},
      confidenceByQuestion: {},
      negativeMarkingEnabled: options.useNegMarking,
      submitted: false,
    };
    saveInProgressMockAttempt(fresh, userId);
    setSecondsLeft(options.durationSec);
    setResumedNotice(false);
    setShowConfirmModal(false);
    setActiveAttempt(fresh);
  };

  const handleStartConfiguredMock = () => {
    const parsed = Number.parseInt(customMinutesInput, 10);
    const mins = Number.isFinite(parsed) ? Math.min(180, Math.max(1, parsed)) : 10;
    if (selectedPoolId === 'demo-4') {
      startMockSession({
        title: `Demo Timed Mock (4 Questions)`,
        questionsList: questions.slice(0, 4),
        durationSec: mins * 60,
        useNegMarking: negativeMarking,
      });
      return;
    }
    if (selectedPoolId === 'demo-8') {
      startMockSession({
        title: `Demo Timed Mock (8 Questions)`,
        questionsList: questions.slice(0, 8),
        durationSec: mins * 60,
        useNegMarking: negativeMarking,
      });
      return;
    }
    const quiz = quizzes.find((q) => q.id === selectedPoolId);
    if (quiz) {
      const qMap = new Map(questions.map((q) => [q.id, q]));
      const list = quiz.questionIds
        .map((id) => qMap.get(id))
        .filter((q): q is Question => Boolean(q));
      startMockSession({
        title: `Timed Mock: ${quiz.title}`,
        questionsList: list,
        durationSec: mins * 60,
        useNegMarking: negativeMarking,
      });
    }
  };

  const updateActiveAttempt = (
    updater: (prev: InProgressMockAttempt) => InProgressMockAttempt
  ) => {
    setActiveAttempt((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      saveInProgressMockAttempt(next, userId);
      return next;
    });
  };

  const handleAbandonMock = () => {
    clearInProgressMockAttempt(userId);
    setActiveAttempt(null);
    setShowConfirmModal(false);
    setResumedNotice(false);
  };

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formattedClock = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const activeQuestion = activeAttempt
    ? activeQuestions[activeAttempt.currentIdx]
    : undefined;

  const answeredCount = activeAttempt ? Object.keys(activeAttempt.answers).length : 0;
  const flaggedCount = activeAttempt
    ? Object.values(activeAttempt.flagged).filter(Boolean).length
    : 0;
  const unansweredCount = activeAttempt
    ? Math.max(0, activeQuestions.length - answeredCount)
    : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Exam Simulation"
        title="Timed Mock Tests"
        description="Configure duration and negative marking, track time per question, persist progress safely across refreshes, and confirm before final submission."
      />

      {!activeAttempt ? (
        <div className="space-y-6">
          {/* Quick Presets */}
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
                onClick={() =>
                  startMockSession({
                    title: 'Demo Timed Mock (4 Questions)',
                    questionsList: questions.slice(0, 4),
                    durationSec: 300,
                    useNegMarking: negativeMarking,
                  })
                }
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
                onClick={() =>
                  startMockSession({
                    title: 'Demo Timed Mock (8 Questions)',
                    questionsList: questions.slice(0, 8),
                    durationSec: 600,
                    useNegMarking: negativeMarking,
                  })
                }
                className="mt-5 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#141B29] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#232D42]"
              >
                <Timer className="h-4 w-4" aria-hidden="true" />
                <span>Start 10-Min Mock</span>
              </button>
            </article>
          </div>

          {/* Configurable Mock Test Builder (Demo or AI-Generated Quizzes) */}
          <section
            aria-label="Configurable mock test setup"
            className="study-card space-y-4 p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-[#141B29]">
                  Custom Mock Configuration (Demo or AI-Generated Quizzes)
                </h2>
                <p className="text-xs text-[#525C6E]">
                  Choose any question pool, set custom minutes, and toggle negative marking.
                </p>
              </div>
              {aiQuizzes.length > 0 && <AiGeneratedBadge />}
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block text-xs font-semibold text-[#525C6E]">
                Quiz / Question Pool
                <select
                  aria-label="Select mock quiz pool"
                  value={selectedPoolId}
                  onChange={(e) => setSelectedPoolId(e.target.value)}
                  className="mt-1 w-full max-w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-xs font-semibold text-[#141B29]"
                >
                  <option value="demo-4">Demo High-Trap Sprint (4 Questions)</option>
                  <option value="demo-8">Demo Complete Set (8 Questions)</option>
                  {quizzes.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.isDemo ? '[Demo] ' : '[AI] '}
                      {q.title} ({q.questionIds.length}Q)
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-semibold text-[#525C6E]">
                Duration (minutes)
                <input
                  type="number"
                  min={1}
                  max={180}
                  aria-label="Mock duration minutes"
                  value={customMinutesInput}
                  onChange={(e) => setCustomMinutesInput(e.target.value)}
                  onBlur={() => {
                    const parsed = Number.parseInt(customMinutesInput, 10);
                    const clamped = Number.isFinite(parsed)
                      ? Math.min(180, Math.max(1, parsed))
                      : 10;
                    setCustomMinutesInput(String(clamped));
                  }}
                  className="mt-1 w-full rounded-xl border border-[#E4DFD3] bg-white px-3 py-2 text-xs font-semibold text-[#141B29]"
                />
              </label>

              <label className="flex items-center justify-between rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] px-3.5 py-2.5 text-xs font-semibold text-[#141B29] self-end">
                <span>Enable Negative Marking (-1)</span>
                <input
                  type="checkbox"
                  checked={negativeMarking}
                  onChange={(e) => setNegativeMarking(e.target.checked)}
                  className="h-4 w-4 accent-[#D95D39]"
                />
              </label>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleStartConfiguredMock}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#2B59C3] px-5 py-2 text-xs font-bold text-white hover:bg-[#1E449E]"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>Start Custom Mock</span>
              </button>
            </div>
          </section>
        </div>
      ) : (
        activeQuestion && (
          <div className="space-y-4">
            {resumedNotice && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2B59C3]/30 bg-[#2B59C3]/8 px-4 py-2.5 text-xs font-semibold text-[#1E449E]"
              >
                <span>
                  Recovered your in-progress mock attempt ({answeredCount}/
                  {activeQuestions.length} answered, {formattedClock} remaining).
                </span>
                <button
                  type="button"
                  onClick={handleAbandonMock}
                  className="inline-flex items-center gap-1 font-bold text-rose-700 hover:underline"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Discard Attempt</span>
                </button>
              </div>
            )}

            <div className="grid gap-6 lg:grid-cols-3">
              <section className="study-card p-5 sm:p-6 lg:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE0] pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#525C6E]">
                      Q{activeAttempt.currentIdx + 1}/{activeQuestions.length}
                    </span>
                    <SubjectBadge subject={activeQuestion.subject} />
                    <span className="text-xs font-medium text-[#525C6E]">
                      {activeQuestion.chapter || activeQuestion.topic}
                    </span>
                    <span className="rounded-md border border-[#E4DFD3] px-2 py-0.5 font-mono text-[11px] text-[#525C6E]">
                      {activeAttempt.negativeMarkingEnabled
                        ? `+${activeQuestion.marks}/-${activeQuestion.negativeMarks}`
                        : `+${activeQuestion.marks}/0`}
                    </span>
                  </div>
                  <div
                    aria-live="off"
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 font-mono text-sm font-bold ${
                      secondsLeft <= 60
                        ? 'border-rose-300 bg-rose-50 text-rose-800'
                        : 'border-[#E4DFD3] bg-[#FAF8F4] text-[#141B29]'
                    }`}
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
                    const chosen = activeAttempt.answers[activeQuestion.id] === opt.id;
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
                            updateActiveAttempt((prev) => ({
                              ...prev,
                              answers: { ...prev.answers, [activeQuestion.id]: opt.id },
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

                {/* Confidence tag in Mock mode */}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-[#525C6E]">Confidence:</span>
                  {(['Confident', 'Guessing'] as ConfidenceTag[]).map((tag) => {
                    const active =
                      (activeAttempt.confidenceByQuestion[activeQuestion.id] ??
                        'Confident') === tag;
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          updateActiveAttempt((prev) => ({
                            ...prev,
                            confidenceByQuestion: {
                              ...prev.confidenceByQuestion,
                              [activeQuestion.id]: tag,
                            },
                          }))
                        }
                        className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
                          active
                            ? 'border-[#141B29] bg-[#141B29] text-white'
                            : 'border-[#E4DFD3] bg-white text-[#525C6E]'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEAE0] pt-4">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateActiveAttempt((prev) => ({
                          ...prev,
                          flagged: {
                            ...prev.flagged,
                            [activeQuestion.id]: !prev.flagged[activeQuestion.id],
                          },
                        }))
                      }
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
                        activeAttempt.flagged[activeQuestion.id]
                          ? 'border-amber-500 bg-amber-50 text-amber-900'
                          : 'border-[#E4DFD3] bg-white text-[#525C6E]'
                      }`}
                    >
                      <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {activeAttempt.flagged[activeQuestion.id]
                          ? 'Flagged'
                          : 'Mark for Review'}
                      </span>
                    </button>
                    {activeAttempt.answers[activeQuestion.id] && (
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveAttempt((prev) => {
                            const nextAnswers = { ...prev.answers };
                            delete nextAnswers[activeQuestion.id];
                            return { ...prev, answers: nextAnswers };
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
                      disabled={activeAttempt.currentIdx === 0}
                      onClick={() =>
                        updateActiveAttempt((prev) => ({
                          ...prev,
                          currentIdx: Math.max(0, prev.currentIdx - 1),
                        }))
                      }
                      className="rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-xs font-bold text-[#141B29] disabled:opacity-40"
                    >
                      Previous
                    </button>
                    {activeAttempt.currentIdx + 1 < activeQuestions.length ? (
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveAttempt((prev) => ({
                            ...prev,
                            currentIdx: prev.currentIdx + 1,
                          }))
                        }
                        className="rounded-xl bg-[#141B29] px-4 py-2 text-xs font-bold text-white"
                      >
                        Next
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowConfirmModal(true)}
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
                <div className="space-y-4">
                  <div>
                    <h3 className="text-sm font-bold text-[#141B29]">
                      Question Navigator
                    </h3>
                    <p className="mt-1 text-xs text-[#525C6E]">
                      {answeredCount} answered · {unansweredCount} unanswered · {flaggedCount} marked
                    </p>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {activeQuestions.map((q, idx) => {
                      const isAnswered = Boolean(activeAttempt.answers[q.id]);
                      const isFlag = Boolean(activeAttempt.flagged[q.id]);
                      const isCurrent = idx === activeAttempt.currentIdx;
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() =>
                            updateActiveAttempt((prev) => ({ ...prev, currentIdx: idx }))
                          }
                          aria-label={`Question ${idx + 1} (${
                            isFlag ? 'Marked for review' : isAnswered ? 'Answered' : 'Unanswered'
                          })`}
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

                  <div className="space-y-1 border-t border-[#EFEAE0] pt-3 text-[11px] text-[#525C6E]">
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded-sm bg-[#13795B]" />
                      <span>Answered ({answeredCount})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded-sm border border-[#E4DFD3] bg-[#FAF8F4]" />
                      <span>Unanswered ({unansweredCount})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded-sm border border-amber-400 bg-amber-100" />
                      <span>Marked for Review ({flaggedCount})</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowConfirmModal(true)}
                  className="mt-6 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#D95D39] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#B84422]"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Submit & View Results</span>
                </button>
              </aside>
            </div>
          </div>
        )
      )}

      {/* Submission Confirmation Modal */}
      {showConfirmModal && activeAttempt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm mock test submission"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#141B29]/55 p-4"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-[#E4DFD3] bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#D95D39]" aria-hidden="true" />
              <div>
                <h2 className="text-base font-extrabold text-[#141B29]">
                  Submit Mock Test?
                </h2>
                <p className="mt-1 text-xs text-[#525C6E]">
                  Once submitted, scores and chapter-wise accuracy will be locked and incorrect
                  answers will be added to your Mistake Notebook.
                </p>
              </div>
            </div>

            <dl className="grid grid-cols-3 gap-2 rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] p-3 text-center text-xs">
              <div>
                <dt className="text-[#525C6E]">Answered</dt>
                <dd className="mt-0.5 font-mono text-base font-bold text-[#13795B]">
                  {answeredCount}
                </dd>
              </div>
              <div>
                <dt className="text-[#525C6E]">Unanswered</dt>
                <dd className="mt-0.5 font-mono text-base font-bold text-[#141B29]">
                  {unansweredCount}
                </dd>
              </div>
              <div>
                <dt className="text-[#525C6E]">Marked</dt>
                <dd className="mt-0.5 font-mono text-base font-bold text-amber-700">
                  {flaggedCount}
                </dd>
              </div>
            </dl>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => setShowConfirmModal(false)}
                className="rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-xs font-bold text-[#141B29]"
              >
                Return to Test
              </button>
              <button
                type="button"
                onClick={() => finalizeMockSubmission(activeAttempt, false)}
                className="rounded-xl bg-[#13795B] px-5 py-2 text-xs font-bold text-white hover:bg-[#0F6149]"
              >
                Confirm & Submit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
