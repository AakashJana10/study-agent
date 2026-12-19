import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  BookmarkPlus,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { MathText } from '../components/MathText';
import {
  AiGeneratedBadge,
  ChunkRefList,
  DemoBadge,
  EmptyState,
  LossReasonBadge,
  PageHeader,
  SubjectBadge,
} from '../components/States';
import { useStudy } from '../context/StudyContext';
import type { AttemptQuestionResult, LossReason, SubjectArea } from '../types';

const LOSS_REASONS: LossReason[] = [
  'Conceptual Gap',
  'Calculation Slip',
  'Misread Prompt',
  'Formula Recall',
  'Time Pressure',
];

export function PracticePage() {
  const {
    quizzes,
    questions,
    preferences,
    logMistake,
    recordAttempt,
    deleteSavedArtifact,
  } = useStudy();

  const [selectedQuizId, setSelectedQuizId] = useState<string>(
    quizzes[0]?.id ?? ''
  );
  const [subjectFilter, setSubjectFilter] = useState<SubjectArea | 'All'>('All');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [checkedState, setCheckedState] = useState<{
    isChecked: boolean;
    isCorrect: boolean;
  }>({ isChecked: false, isCorrect: false });
  const [chosenReason, setChosenReason] = useState<LossReason>('Conceptual Gap');
  const [personalNote, setPersonalNote] = useState('');
  const [loggedIds, setLoggedIds] = useState<Record<string, boolean>>({});
  const [sessionResults, setSessionResults] = useState<AttemptQuestionResult[]>([]);
  const [sessionFinished, setSessionFinished] = useState(false);

  const activeQuiz = quizzes.find((q) => q.id === selectedQuizId) ?? quizzes[0];

  const activeQuestions = useMemo(() => {
    if (subjectFilter !== 'All') {
      return questions.filter((q) => q.subject === subjectFilter);
    }
    if (!activeQuiz) return questions;
    return activeQuiz.questionIds
      .map((id) => questions.find((q) => q.id === id))
      .filter((q): q is NonNullable<typeof q> => Boolean(q));
  }, [activeQuiz, questions, subjectFilter]);

  const currentQuestion = activeQuestions[currentIndex];

  const resetSession = (newQuizId?: string, newSubject?: SubjectArea | 'All') => {
    if (newQuizId !== undefined) setSelectedQuizId(newQuizId);
    if (newSubject !== undefined) setSubjectFilter(newSubject);
    setCurrentIndex(0);
    setSelectedOptionId(null);
    setCheckedState({ isChecked: false, isCorrect: false });
    setPersonalNote('');
    setSessionResults([]);
    setSessionFinished(false);
    setLoggedIds({});
  };

  const handleCheckAnswer = () => {
    if (!currentQuestion || !selectedOptionId || checkedState.isChecked) return;
    const isCorrect = selectedOptionId === currentQuestion.correctOptionId;
    setCheckedState({ isChecked: true, isCorrect });
    setChosenReason(currentQuestion.typicalLossReason);

    const marksAwarded = isCorrect
      ? currentQuestion.marks
      : preferences.negativeMarkingEnabled
      ? -currentQuestion.negativeMarks
      : 0;

    setSessionResults((prev) => [
      ...prev.filter((r) => r.questionId !== currentQuestion.id),
      {
        questionId: currentQuestion.id,
        selectedOptionId,
        isCorrect,
        timeSpentSeconds: currentQuestion.estimatedSeconds,
        marksAwarded,
        lossReason: isCorrect ? undefined : currentQuestion.typicalLossReason,
      },
    ]);
  };

  const handleLogMistake = () => {
    if (!currentQuestion || !selectedOptionId) return;
    const yourOpt = currentQuestion.options.find((o) => o.id === selectedOptionId);
    const correctOpt = currentQuestion.options.find(
      (o) => o.id === currentQuestion.correctOptionId
    );
    logMistake({
      questionId: currentQuestion.id,
      subject: currentQuestion.subject,
      topic: currentQuestion.topic,
      questionPrompt: currentQuestion.prompt,
      yourAnswer: yourOpt ? `${yourOpt.label}: ${yourOpt.text}` : 'Skipped',
      correctAnswer: correctOpt ? `${correctOpt.label}: ${correctOpt.text}` : '',
      lossReason: chosenReason,
      diagnosisNote:
        personalNote.trim() ||
        `Selected option ${yourOpt?.label ?? '?'} instead of ${correctOpt?.label ?? '?'}.`,
      fixRule: currentQuestion.commonTrap,
      status: 'Needs Review',
    });
    setLoggedIds((prev) => ({ ...prev, [currentQuestion.id]: true }));
  };

  const handleNext = () => {
    if (currentIndex + 1 < activeQuestions.length) {
      setCurrentIndex((i) => i + 1);
      setSelectedOptionId(null);
      setCheckedState({ isChecked: false, isCorrect: false });
      setPersonalNote('');
    } else {
      const totalMarks = activeQuestions.reduce((s, q) => s + q.marks, 0);
      const scoredMarks = sessionResults.reduce((s, r) => s + r.marksAwarded, 0);
      const correctCount = sessionResults.filter((r) => r.isCorrect).length;
      const incorrectCount = sessionResults.filter((r) => !r.isCorrect).length;
      recordAttempt({
        title:
          subjectFilter === 'All'
            ? activeQuiz?.title ?? 'Practice Session'
            : `${subjectFilter} Topic Practice`,
        mode: 'practice',
        subject: subjectFilter === 'All' ? activeQuiz?.subject ?? 'Mixed' : subjectFilter,
        startedAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
        durationSeconds: sessionResults.reduce((s, r) => s + r.timeSpentSeconds, 0),
        totalMarks,
        scoredMarks,
        correctCount,
        incorrectCount,
        unansweredCount: Math.max(0, activeQuestions.length - sessionResults.length),
        questionResults: sessionResults,
      });
      setSessionFinished(true);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Active Practice"
        title="Practice Quiz with Instant Checking"
        description="Select a demonstration set or filter by subject, check each response immediately, read step-by-step KaTeX explanations, and log mark-loss reasons straight to your Mistake Notebook."
        actions={
          <div className="flex flex-wrap gap-2">
            {subjectFilter === 'All' && activeQuiz && !activeQuiz.isDemo && (
              <button
                type="button"
                onClick={() => {
                  deleteSavedArtifact(activeQuiz.id, 'quiz');
                  resetSession(quizzes.find((q) => q.id !== activeQuiz.id)?.id ?? '', 'All');
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Delete Quiz</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => resetSession()}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-sm font-semibold text-[#141B29] hover:bg-[#F3EFE6]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Restart Quiz</span>
            </button>
          </div>
        }
      />

      {/* Quiz & Subject Selectors */}
      <section className="study-card p-4" aria-label="Quiz selection controls">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            {quizzes.map((quiz) => (
              <button
                key={quiz.id}
                type="button"
                onClick={() => resetSession(quiz.id, 'All')}
                className={`rounded-xl border px-3.5 py-2 text-left text-xs font-semibold transition ${
                  subjectFilter === 'All' && selectedQuizId === quiz.id
                    ? 'border-[#141B29] bg-[#141B29] text-white'
                    : 'border-[#E4DFD3] bg-[#FAF8F4] text-[#141B29] hover:bg-[#EFEAE0]'
                }`}
              >
                <div>{quiz.title}</div>
                <div className="mt-0.5 text-[11px] opacity-80">
                  {quiz.questionIds.length} questions · ~{quiz.estimatedMinutes} min
                </div>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-bold text-[#525C6E]">Subject:</span>
            {(['All', 'Physics', 'Mathematics', 'Chemistry', 'Biology'] as const).map((sub) => (
              <button
                key={sub}
                type="button"
                onClick={() => resetSession(selectedQuizId, sub)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                  subjectFilter === sub
                    ? 'border-[#D95D39] bg-[#D95D39] text-white'
                    : 'border-[#E4DFD3] bg-white text-[#525C6E] hover:text-[#141B29]'
                }`}
              >
                {sub}
              </button>
            ))}
          </div>
        </div>
        {subjectFilter === 'All' && activeQuiz && !activeQuiz.isDemo && (
          <div className="mt-3 border-t border-[#EFEAE0] pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <AiGeneratedBadge />
              {activeQuiz.chapter && (
                <span className="rounded-md bg-[#F3EFE6] px-2 py-0.5 text-xs font-semibold text-[#2D3648]">
                  Chapter: {activeQuiz.chapter}
                </span>
              )}
            </div>
            <ChunkRefList
              chunkRefs={activeQuiz.chunkRefs}
              provider={activeQuiz.provider}
            />
          </div>
        )}
      </section>

      {activeQuestions.length === 0 ? (
        <EmptyState
          title="No practice questions match this filter"
          description="Try switching back to All subjects or choosing one of the demonstration quiz sets."
          actionLabel="Show Demo Diagnostic Set"
          onAction={() => resetSession(quizzes[0]?.id, 'All')}
        />
      ) : sessionFinished ? (
        <section
          aria-label="Practice session summary"
          className="study-card space-y-5 p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE0] pb-4">
            <div>
              <DemoBadge label="Practice Attempt Saved" />
              <h2 className="mt-2 text-xl font-extrabold text-[#141B29]">
                Practice Complete!
              </h2>
              <p className="text-sm text-[#525C6E]">
                Your score and any tagged mistakes are now reflected in Dashboard, Results,
                and Mistake Notebook.
              </p>
            </div>
            <div className="rounded-2xl bg-[#FAF8F4] px-5 py-3 text-right border border-[#E4DFD3]">
              <div className="text-xs font-semibold uppercase text-[#525C6E]">
                Net Marks
              </div>
              <div className="font-mono text-2xl font-extrabold text-[#141B29]">
                {sessionResults.reduce((s, r) => s + r.marksAwarded, 0)} /{' '}
                {activeQuestions.reduce((s, q) => s + q.marks, 0)}
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#13795B]/25 bg-[#13795B]/5 p-4">
              <div className="text-xs font-semibold text-[#13795B]">Correct</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#141B29]">
                {sessionResults.filter((r) => r.isCorrect).length}
              </div>
            </div>
            <div className="rounded-xl border border-[#D95D39]/25 bg-[#D95D39]/5 p-4">
              <div className="text-xs font-semibold text-[#B84422]">Incorrect</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#141B29]">
                {sessionResults.filter((r) => !r.isCorrect).length}
              </div>
            </div>
            <div className="rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] p-4">
              <div className="text-xs font-semibold text-[#525C6E]">Logged to Notebook</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#141B29]">
                {Object.values(loggedIds).filter(Boolean).length}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => resetSession()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#141B29] px-4 py-2 text-sm font-bold text-white hover:bg-[#232D42]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Practise Again</span>
            </button>
            <Link
              to="/mistakes"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#D95D39] px-4 py-2 text-sm font-bold text-white hover:bg-[#B84422]"
            >
              <span>Go to Mistake Notebook</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/results"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-sm font-semibold text-[#141B29] hover:bg-[#F3EFE6]"
            >
              <span>View Attempt Breakdown</span>
            </Link>
          </div>
        </section>
      ) : (
        currentQuestion && (
          <AnimatePresence mode="wait">
            <motion.article
              key={currentQuestion.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="study-card p-5 sm:p-7"
            >
              {/* Meta Row */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE0] pb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#525C6E]">
                    Question {currentIndex + 1} of {activeQuestions.length}
                  </span>
                  <SubjectBadge subject={currentQuestion.subject} />
                  {currentQuestion.chapter && (
                    <span className="rounded-md bg-[#F3EFE6] px-2 py-0.5 text-xs font-medium text-[#2D3648]">
                      {currentQuestion.chapter}
                    </span>
                  )}
                  <span className="rounded-md bg-[#F3EFE6] px-2 py-0.5 text-xs font-medium text-[#2D3648]">
                    {currentQuestion.topic}
                  </span>
                  <span className="rounded-md border border-[#E4DFD3] px-2 py-0.5 text-xs text-[#525C6E]">
                    {currentQuestion.difficulty}
                  </span>
                  {!currentQuestion.isDemo && <AiGeneratedBadge />}
                </div>
                <span className="font-mono text-xs font-semibold text-[#525C6E]">
                  +{currentQuestion.marks} /{' '}
                  {preferences.negativeMarkingEnabled
                    ? `-${currentQuestion.negativeMarks}`
                    : '0'}{' '}
                  marks
                </span>
              </div>

              {/* Prompt */}
              <h2 className="mt-5 text-base font-semibold leading-relaxed text-[#141B29] sm:text-lg">
                <MathText text={currentQuestion.prompt} />
              </h2>

              {/* Options */}
              <fieldset className="mt-5 space-y-2.5" aria-label="Answer choices">
                <legend className="sr-only">Choose one option</legend>
                {currentQuestion.options.map((opt) => {
                  const isSelected = selectedOptionId === opt.id;
                  const isCorrectOpt = opt.id === currentQuestion.correctOptionId;

                  let styleClass =
                    'border-[#E4DFD3] bg-white hover:border-[#141B29]/40 hover:bg-[#FAF8F4]';
                  if (checkedState.isChecked) {
                    if (isCorrectOpt) {
                      styleClass =
                        'border-[#13795B] bg-[#13795B]/10 ring-1 ring-[#13795B]';
                    } else if (isSelected && !isCorrectOpt) {
                      styleClass =
                        'border-[#D95D39] bg-[#D95D39]/10 ring-1 ring-[#D95D39]';
                    } else {
                      styleClass = 'border-[#E4DFD3] bg-white opacity-70';
                    }
                  } else if (isSelected) {
                    styleClass =
                      'border-[#2B59C3] bg-[#2B59C3]/8 ring-1 ring-[#2B59C3]';
                  }

                  return (
                    <label
                      key={opt.id}
                      className={`flex min-h-[52px] cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition ${styleClass}`}
                    >
                      <input
                        type="radio"
                        name={`question-${currentQuestion.id}`}
                        value={opt.id}
                        checked={isSelected}
                        disabled={checkedState.isChecked}
                        onChange={() => setSelectedOptionId(opt.id)}
                        className="h-4 w-4 accent-[#2B59C3]"
                      />
                      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F3EFE6] font-mono text-xs font-bold text-[#141B29]">
                        {opt.label}
                      </span>
                      <span className="text-sm font-medium text-[#141B29] sm:text-base">
                        <MathText text={opt.text} />
                      </span>
                    </label>
                  );
                })}
              </fieldset>

              {/* Check Action */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                {!checkedState.isChecked ? (
                  <button
                    type="button"
                    disabled={!selectedOptionId}
                    onClick={handleCheckAnswer}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#D95D39] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#B84422] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Check Answer</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#141B29] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#232D42]"
                  >
                    <span>
                      {currentIndex + 1 < activeQuestions.length
                        ? 'Next Question'
                        : 'Finish & Save Summary'}
                    </span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}

                <span className="text-xs text-[#525C6E]">
                  Target pace: ~{currentQuestion.estimatedSeconds}s
                </span>
              </div>

              {/* Instant Explanation & Mark-Loss Diagnostic */}
              {checkedState.isChecked && (
                <div
                  role="status"
                  aria-live="polite"
                  className="mt-6 space-y-4 rounded-2xl border border-[#E4DFD3] bg-[#FAF8F4] p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {checkedState.isCorrect ? (
                        <>
                          <CheckCircle2
                            className="h-5 w-5 text-[#13795B]"
                            aria-hidden="true"
                          />
                          <span className="text-base font-extrabold text-[#13795B]">
                            Correct! (+{currentQuestion.marks} marks)
                          </span>
                        </>
                      ) : (
                        <>
                          <XCircle
                            className="h-5 w-5 text-[#D95D39]"
                            aria-hidden="true"
                          />
                          <span className="text-base font-extrabold text-[#B84422]">
                            Incorrect (
                            {preferences.negativeMarkingEnabled
                              ? `-${currentQuestion.negativeMarks}`
                              : '0'}{' '}
                            marks)
                          </span>
                        </>
                      )}
                    </div>
                    <LossReasonBadge reason={currentQuestion.typicalLossReason} />
                  </div>

                  <div className="space-y-2 text-sm leading-relaxed text-[#141B29]">
                    <div className="font-bold text-[#141B29]">Step-by-step explanation</div>
                    <p>
                      <MathText text={currentQuestion.explanation} />
                    </p>
                  </div>

                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs leading-relaxed text-amber-950">
                    <div className="flex items-center gap-1.5 font-bold">
                      <AlertCircle className="h-4 w-4 text-amber-700" aria-hidden="true" />
                      <span>Why students lose marks here</span>
                    </div>
                    <p className="mt-1">
                      <MathText text={currentQuestion.commonTrap} />
                    </p>
                  </div>

                  {/* Mistake Capture Panel (available especially when wrong, or anytime to flag tricky problems) */}
                  <div className="border-t border-[#E4DFD3] pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#141B29]">
                        <Sparkles className="h-3.5 w-3.5 text-[#D95D39]" aria-hidden="true" />
                        <span>
                          {checkedState.isCorrect
                            ? 'Optional: Save as a tricky-concept note'
                            : 'Identify why you lost marks & add to Mistake Notebook'}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {LOSS_REASONS.map((reason) => (
                        <button
                          key={reason}
                          type="button"
                          onClick={() => setChosenReason(reason)}
                          className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                            chosenReason === reason
                              ? 'border-[#141B29] bg-[#141B29] text-white'
                              : 'border-[#E4DFD3] bg-white text-[#525C6E] hover:text-[#141B29]'
                          }`}
                        >
                          {reason}
                        </button>
                      ))}
                    </div>

                    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={personalNote}
                        onChange={(e) => setPersonalNote(e.target.value)}
                        aria-label="Personal mistake reflection note"
                        placeholder="Optional: write what slipped (e.g. forgot square root at final step)"
                        className="min-h-[40px] flex-1 rounded-xl border border-[#E4DFD3] bg-white px-3 text-sm text-[#141B29] placeholder:text-[#7A8394]"
                      />
                      <button
                        type="button"
                        disabled={Boolean(loggedIds[currentQuestion.id])}
                        onClick={handleLogMistake}
                        className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-[#2B59C3] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#1E449E] disabled:bg-[#13795B]"
                      >
                        <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {loggedIds[currentQuestion.id]
                            ? 'Saved to Mistake Notebook'
                            : 'Save to Mistake Notebook'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </motion.article>
          </AnimatePresence>
        )
      )}
    </div>
  );
}
