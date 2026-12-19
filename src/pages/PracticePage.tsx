import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkPlus,
  CheckCircle2,
  HelpCircle,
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
import {
  normalizeLossReason,
  scoreQuestionResponse,
  STUDENT_LOSS_REASONS,
} from '../lib/assessmentEngine';
import type {
  AttemptQuestionResult,
  ConfidenceTag,
  DifficultyLevel,
  LossReason,
  SubjectArea,
} from '../types';

export function PracticePage() {
  const [searchParams] = useSearchParams();
  const {
    quizzes,
    questions,
    preferences,
    bookmarkedQuestionIds,
    toggleBookmarkQuestion,
    logMistake,
    updateMistake,
    recordAttempt,
    deleteSavedArtifact,
  } = useStudy();

  const initialSubject =
    (searchParams.get('subject') as SubjectArea | null) ?? 'All';
  const initialChapter = searchParams.get('chapter') ?? 'All';

  const [selectedQuizId, setSelectedQuizId] = useState<string>(
    quizzes[0]?.id ?? ''
  );
  const [subjectFilter, setSubjectFilter] = useState<SubjectArea | 'All'>(
    initialSubject
  );
  const [chapterFilter, setChapterFilter] = useState<string>(initialChapter);
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyLevel | 'All'>('All');
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedByQ, setSelectedByQ] = useState<Record<string, string>>({});
  const [confidenceByQ, setConfidenceByQ] = useState<Record<string, ConfidenceTag>>({});
  const [checkedByQ, setCheckedByQ] = useState<Record<string, AttemptQuestionResult>>({});
  const [autoMistakeIdByQ, setAutoMistakeIdByQ] = useState<Record<string, string>>({});
  const [chosenReasonByQ, setChosenReasonByQ] = useState<Record<string, LossReason>>({});
  const [personalNoteByQ, setPersonalNoteByQ] = useState<Record<string, string>>({});
  const [confirmedSavedByQ, setConfirmedSavedByQ] = useState<Record<string, boolean>>({});
  const [sessionFinished, setSessionFinished] = useState(false);
  const [sessionStartedAt] = useState(() => new Date().toISOString());

  const activeQuiz = quizzes.find((q) => q.id === selectedQuizId) ?? quizzes[0];
  const isCustomFilterMode =
    subjectFilter !== 'All' ||
    chapterFilter !== 'All' ||
    difficultyFilter !== 'All' ||
    bookmarkedOnly;

  const availableChapters = useMemo(() => {
    const set = new Set<string>();
    for (const q of questions) {
      if (subjectFilter !== 'All' && q.subject !== subjectFilter) continue;
      set.add(q.chapter || q.topic);
    }
    return Array.from(set).sort();
  }, [questions, subjectFilter]);

  const activeQuestions = useMemo(() => {
    if (isCustomFilterMode) {
      return questions.filter((q) => {
        if (subjectFilter !== 'All' && q.subject !== subjectFilter) return false;
        if (chapterFilter !== 'All' && (q.chapter || q.topic) !== chapterFilter) return false;
        if (difficultyFilter !== 'All' && q.difficulty !== difficultyFilter) return false;
        if (bookmarkedOnly && !bookmarkedQuestionIds.includes(q.id)) return false;
        return true;
      });
    }
    if (!activeQuiz) return questions;
    return activeQuiz.questionIds
      .map((id) => questions.find((q) => q.id === id))
      .filter((q): q is NonNullable<typeof q> => Boolean(q));
  }, [
    isCustomFilterMode,
    questions,
    subjectFilter,
    chapterFilter,
    difficultyFilter,
    bookmarkedOnly,
    bookmarkedQuestionIds,
    activeQuiz,
  ]);

  const safeIndex = Math.min(currentIndex, Math.max(0, activeQuestions.length - 1));
  const currentQuestion = activeQuestions[safeIndex];
  const selectedOptionId = currentQuestion ? selectedByQ[currentQuestion.id] ?? null : null;
  const currentConfidence: ConfidenceTag = currentQuestion
    ? confidenceByQ[currentQuestion.id] ?? 'Confident'
    : 'Confident';
  const checkedResult = currentQuestion ? checkedByQ[currentQuestion.id] : undefined;
  const isChecked = Boolean(checkedResult);
  const isBookmarked = currentQuestion
    ? bookmarkedQuestionIds.includes(currentQuestion.id)
    : false;

  const resetSession = (options?: {
    quizId?: string;
    subject?: SubjectArea | 'All';
    chapter?: string;
    difficulty?: DifficultyLevel | 'All';
    bookmarked?: boolean;
  }) => {
    if (options?.quizId !== undefined) setSelectedQuizId(options.quizId);
    if (options?.subject !== undefined) setSubjectFilter(options.subject);
    if (options?.chapter !== undefined) setChapterFilter(options.chapter);
    if (options?.difficulty !== undefined) setDifficultyFilter(options.difficulty);
    if (options?.bookmarked !== undefined) setBookmarkedOnly(options.bookmarked);

    setCurrentIndex(0);
    setSelectedByQ({});
    setConfidenceByQ({});
    setCheckedByQ({});
    setAutoMistakeIdByQ({});
    setChosenReasonByQ({});
    setPersonalNoteByQ({});
    setConfirmedSavedByQ({});
    setSessionFinished(false);
  };

  const handleCheckAnswer = () => {
    if (!currentQuestion || !selectedOptionId || isChecked) return;

    const result = scoreQuestionResponse({
      question: currentQuestion,
      selectedOptionId,
      negativeMarkingEnabled: preferences.negativeMarkingEnabled,
      timeSpentSeconds: currentQuestion.estimatedSeconds,
      confidence: currentConfidence,
    });

    setCheckedByQ((prev) => ({ ...prev, [currentQuestion.id]: result }));

    const defaultReason =
      currentConfidence === 'Guessing' && !result.isCorrect
        ? 'Guess'
        : normalizeLossReason(currentQuestion.typicalLossReason);

    setChosenReasonByQ((prev) => ({ ...prev, [currentQuestion.id]: defaultReason }));

    // Automatically save incorrect answers to Mistake Notebook
    if (!result.isCorrect) {
      const yourOpt = currentQuestion.options.find((o) => o.id === selectedOptionId);
      const correctOpt = currentQuestion.options.find(
        (o) => o.id === currentQuestion.correctOptionId
      );
      const created = logMistake({
        questionId: currentQuestion.id,
        subject: currentQuestion.subject,
        chapter: currentQuestion.chapter || currentQuestion.topic,
        topic: currentQuestion.topic,
        questionPrompt: currentQuestion.prompt,
        yourAnswer: yourOpt ? `${yourOpt.label}: ${yourOpt.text}` : 'Skipped',
        correctAnswer: correctOpt ? `${correctOpt.label}: ${correctOpt.text}` : '',
        lossReason: defaultReason,
        diagnosisNote:
          currentConfidence === 'Guessing'
            ? `Guessed option ${yourOpt?.label ?? '?'} instead of ${correctOpt?.label ?? '?'}.`
            : `Selected option ${yourOpt?.label ?? '?'} instead of ${correctOpt?.label ?? '?'}.`,
        fixRule: currentQuestion.commonTrap,
        status: 'Needs Review',
      });
      setAutoMistakeIdByQ((prev) => ({ ...prev, [currentQuestion.id]: created.id }));
    }
  };

  const handleSaveOrUpdateMistake = () => {
    if (!currentQuestion || !selectedOptionId) return;
    const reason = chosenReasonByQ[currentQuestion.id] ?? 'Concept Gap';
    const note = personalNoteByQ[currentQuestion.id]?.trim();
    const existingMistakeId = autoMistakeIdByQ[currentQuestion.id];

    if (existingMistakeId) {
      updateMistake(existingMistakeId, {
        lossReason: reason,
        ...(note ? { diagnosisNote: note } : {}),
      });
    } else {
      const yourOpt = currentQuestion.options.find((o) => o.id === selectedOptionId);
      const correctOpt = currentQuestion.options.find(
        (o) => o.id === currentQuestion.correctOptionId
      );
      const created = logMistake({
        questionId: currentQuestion.id,
        subject: currentQuestion.subject,
        chapter: currentQuestion.chapter || currentQuestion.topic,
        topic: currentQuestion.topic,
        questionPrompt: currentQuestion.prompt,
        yourAnswer: yourOpt ? `${yourOpt.label}: ${yourOpt.text}` : 'Skipped',
        correctAnswer: correctOpt ? `${correctOpt.label}: ${correctOpt.text}` : '',
        lossReason: reason,
        diagnosisNote:
          note || `Selected option ${yourOpt?.label ?? '?'} instead of ${correctOpt?.label ?? '?'}.`,
        fixRule: currentQuestion.commonTrap,
        status: 'Needs Review',
      });
      setAutoMistakeIdByQ((prev) => ({ ...prev, [currentQuestion.id]: created.id }));
    }
    setConfirmedSavedByQ((prev) => ({ ...prev, [currentQuestion.id]: true }));
  };

  const sessionResults = activeQuestions
    .map((q) => checkedByQ[q.id])
    .filter((r): r is AttemptQuestionResult => Boolean(r));

  const handleFinishSession = () => {
    const allResults: AttemptQuestionResult[] = activeQuestions.map(
      (q) =>
        checkedByQ[q.id] ?? {
          questionId: q.id,
          selectedOptionId: null,
          isCorrect: false,
          timeSpentSeconds: 0,
          marksAwarded: 0,
          lossReason: 'Time Shortage',
        }
    );
    const totalMarks = activeQuestions.reduce((s, q) => s + q.marks, 0);
    const scoredMarks = allResults.reduce((s, r) => s + r.marksAwarded, 0);
    const correctCount = allResults.filter((r) => r.isCorrect).length;
    const unansweredCount = allResults.filter((r) => r.selectedOptionId === null).length;
    const incorrectCount = activeQuestions.length - correctCount - unansweredCount;

    recordAttempt({
      title: !isCustomFilterMode
        ? activeQuiz?.title ?? 'Practice Session'
        : `${subjectFilter} ${chapterFilter !== 'All' ? `· ${chapterFilter}` : 'Topic'} Practice`,
      mode: 'practice',
      subject: !isCustomFilterMode
        ? activeQuiz?.subject ?? 'Mixed'
        : subjectFilter === 'All'
        ? 'Mixed'
        : subjectFilter,
      startedAt: sessionStartedAt,
      completedAt: new Date().toISOString(),
      durationSeconds: Math.max(
        1,
        allResults.reduce((s, r) => s + r.timeSpentSeconds, 0)
      ),
      totalMarks,
      scoredMarks,
      correctCount,
      incorrectCount,
      unansweredCount,
      questionResults: allResults,
    });
    setSessionFinished(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Active Practice"
        title="Practice Quiz with Instant Checking"
        description="Select a demonstration or AI-generated quiz, filter by subject, chapter, and difficulty, tag confidence, bookmark tricky questions, and automatically log errors."
        actions={
          <div className="flex flex-wrap gap-2">
            {!isCustomFilterMode && activeQuiz && !activeQuiz.isDemo && (
              <button
                type="button"
                onClick={() => {
                  deleteSavedArtifact(activeQuiz.id, 'quiz');
                  resetSession({
                    quizId: quizzes.find((q) => q.id !== activeQuiz.id)?.id ?? '',
                  });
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

      {/* Quiz & Multi-Filter Selectors */}
      <section className="study-card space-y-4 p-4" aria-label="Quiz selection controls">
        <div className="flex flex-wrap gap-2">
          {quizzes.map((quiz) => (
            <button
              key={quiz.id}
              type="button"
              onClick={() =>
                resetSession({
                  quizId: quiz.id,
                  subject: 'All',
                  chapter: 'All',
                  difficulty: 'All',
                  bookmarked: false,
                })
              }
              className={`rounded-xl border px-3.5 py-2 text-left text-xs font-semibold transition ${
                !isCustomFilterMode && selectedQuizId === quiz.id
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

        <div className="flex flex-wrap items-center gap-2 border-t border-[#EFEAE0] pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-bold text-[#525C6E]">Subject:</span>
            {(['All', 'Physics', 'Mathematics', 'Chemistry', 'Biology'] as const).map(
              (sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() =>
                    resetSession({
                      subject: sub,
                      chapter: 'All',
                    })
                  }
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    subjectFilter === sub
                      ? 'border-[#D95D39] bg-[#D95D39] text-white'
                      : 'border-[#E4DFD3] bg-white text-[#525C6E] hover:text-[#141B29]'
                  }`}
                >
                  {sub}
                </button>
              )
            )}
          </div>

          <select
            aria-label="Filter by chapter"
            value={chapterFilter}
            onChange={(e) => resetSession({ chapter: e.target.value })}
            className="max-w-full rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold text-[#141B29]"
          >
            <option value="All">All Chapters</option>
            {availableChapters.map((ch) => (
              <option key={ch} value={ch}>
                {ch}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by difficulty"
            value={difficultyFilter}
            onChange={(e) =>
              resetSession({
                difficulty: e.target.value as DifficultyLevel | 'All',
              })
            }
            className="max-w-full rounded-xl border border-[#E4DFD3] bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold text-[#141B29]"
          >
            <option value="All">All Difficulties</option>
            <option value="Foundation">Foundation</option>
            <option value="Standard">Standard</option>
            <option value="Challenge">Challenge</option>
          </select>

          <button
            type="button"
            aria-pressed={bookmarkedOnly}
            onClick={() => resetSession({ bookmarked: !bookmarkedOnly })}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
              bookmarkedOnly
                ? 'border-[#2B59C3] bg-[#2B59C3]/10 text-[#2B59C3]'
                : 'border-[#E4DFD3] bg-white text-[#525C6E]'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Bookmarked ({bookmarkedQuestionIds.length})</span>
          </button>
        </div>

        {!isCustomFilterMode && activeQuiz && !activeQuiz.isDemo && (
          <div className="border-t border-[#EFEAE0] pt-3">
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
          description="Try resetting filters or choosing one of the demonstration quiz sets."
          actionLabel="Show Demo Diagnostic Set"
          onAction={() =>
            resetSession({
              quizId: quizzes[0]?.id,
              subject: 'All',
              chapter: 'All',
              difficulty: 'All',
              bookmarked: false,
            })
          }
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
                Incorrect answers were automatically logged to Mistake Notebook, and your
                score is recorded in Dashboard and Results.
              </p>
            </div>
            <div className="rounded-2xl border border-[#E4DFD3] bg-[#FAF8F4] px-5 py-3 text-right">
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
              <div className="text-xs font-semibold text-[#525C6E]">Auto-Logged Mistakes</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#141B29]">
                {Object.keys(autoMistakeIdByQ).length}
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
          <div className="space-y-4">
            {/* Quick Question Jump Bar */}
            <nav
              aria-label="Practice question navigation"
              className="study-card flex flex-wrap items-center justify-between gap-2 px-4 py-3"
            >
              <div className="flex flex-wrap gap-1.5">
                {activeQuestions.map((q, idx) => {
                  const res = checkedByQ[q.id];
                  const isActive = idx === safeIndex;
                  const bookmarked = bookmarkedQuestionIds.includes(q.id);
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIndex(idx)}
                      aria-current={isActive ? 'step' : undefined}
                      aria-label={`Question ${idx + 1}${bookmarked ? ' (Bookmarked)' : ''}`}
                      className={`relative h-8 min-w-[34px] rounded-lg border px-2 font-mono text-xs font-bold transition ${
                        isActive ? 'ring-2 ring-[#141B29]' : ''
                      } ${
                        res
                          ? res.isCorrect
                            ? 'border-[#13795B] bg-[#13795B] text-white'
                            : 'border-[#D95D39] bg-[#D95D39] text-white'
                          : 'border-[#E4DFD3] bg-[#FAF8F4] text-[#525C6E]'
                      }`}
                    >
                      {idx + 1}
                      {bookmarked && (
                        <span
                          aria-hidden="true"
                          className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-[#2B59C3]"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs text-[#525C6E]">
                  Checked {sessionResults.length}/{activeQuestions.length}
                </span>
                <button
                  type="button"
                  onClick={handleFinishSession}
                  className="rounded-lg bg-[#13795B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0F6149]"
                >
                  Finish Practice
                </button>
              </div>
            </nav>

            <AnimatePresence mode="wait">
              <motion.article
                key={currentQuestion.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="study-card p-5 sm:p-7"
              >
                {/* Meta & Bookmark Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE0] pb-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#525C6E]">
                      Question {safeIndex + 1} of {activeQuestions.length}
                    </span>
                    <SubjectBadge subject={currentQuestion.subject} />
                    <span className="rounded-md bg-[#F3EFE6] px-2 py-0.5 text-xs font-medium text-[#2D3648]">
                      {currentQuestion.chapter || currentQuestion.topic}
                    </span>
                    <span className="rounded-md border border-[#E4DFD3] px-2 py-0.5 text-xs text-[#525C6E]">
                      {currentQuestion.difficulty}
                    </span>
                    {!currentQuestion.isDemo && <AiGeneratedBadge />}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleBookmarkQuestion(currentQuestion.id)}
                      aria-pressed={isBookmarked}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold ${
                        isBookmarked
                          ? 'border-[#2B59C3] bg-[#2B59C3]/10 text-[#2B59C3]'
                          : 'border-[#E4DFD3] bg-white text-[#525C6E]'
                      }`}
                    >
                      <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isBookmarked ? 'Bookmarked' : 'Bookmark'}</span>
                    </button>
                    <span className="font-mono text-xs font-semibold text-[#525C6E]">
                      +{currentQuestion.marks} /{' '}
                      {preferences.negativeMarkingEnabled
                        ? `-${currentQuestion.negativeMarks}`
                        : '0'}
                    </span>
                  </div>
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
                    if (isChecked) {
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
                          disabled={isChecked}
                          onChange={() =>
                            setSelectedByQ((prev) => ({
                              ...prev,
                              [currentQuestion.id]: opt.id,
                            }))
                          }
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

                {/* Confidence Selector */}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#525C6E]">
                    <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Confidence:</span>
                  </span>
                  {(['Confident', 'Guessing'] as ConfidenceTag[]).map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      disabled={isChecked}
                      aria-pressed={currentConfidence === tag}
                      onClick={() =>
                        setConfidenceByQ((prev) => ({
                          ...prev,
                          [currentQuestion.id]: tag,
                        }))
                      }
                      className={`rounded-lg border px-3 py-1 text-xs font-bold transition ${
                        currentConfidence === tag
                          ? tag === 'Confident'
                            ? 'border-[#13795B] bg-[#13795B]/10 text-[#13795B]'
                            : 'border-amber-500 bg-amber-50 text-amber-900'
                          : 'border-[#E4DFD3] bg-white text-[#525C6E]'
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>

                {/* Action & Previous / Next Navigation */}
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={safeIndex === 0}
                      onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E4DFD3] bg-white px-4 py-2 text-xs font-bold text-[#141B29] disabled:opacity-40"
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      <span>Previous</span>
                    </button>

                    {!isChecked ? (
                      <button
                        type="button"
                        disabled={!selectedOptionId}
                        onClick={handleCheckAnswer}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#D95D39] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#B84422] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        <span>Check Answer</span>
                      </button>
                    ) : safeIndex + 1 < activeQuestions.length ? (
                      <button
                        type="button"
                        onClick={() => setCurrentIndex((i) => i + 1)}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#141B29] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#232D42]"
                      >
                        <span>Next Question</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleFinishSession}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#13795B] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#0F6149]"
                      >
                        <span>Finish & Save Summary</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <span className="text-xs text-[#525C6E]">
                    Target pace: ~{currentQuestion.estimatedSeconds}s
                  </span>
                </div>

                {/* Instant Explanation & Mistake Auto-Log Panel */}
                {checkedResult && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="mt-6 space-y-4 rounded-2xl border border-[#E4DFD3] bg-[#FAF8F4] p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {checkedResult.isCorrect ? (
                          <>
                            <CheckCircle2
                              className="h-5 w-5 text-[#13795B]"
                              aria-hidden="true"
                            />
                            <span className="text-base font-extrabold text-[#13795B]">
                              Correct! (+{checkedResult.marksAwarded} marks)
                            </span>
                          </>
                        ) : (
                          <>
                            <XCircle
                              className="h-5 w-5 text-[#D95D39]"
                              aria-hidden="true"
                            />
                            <span className="text-base font-extrabold text-[#B84422]">
                              Incorrect ({checkedResult.marksAwarded} marks)
                            </span>
                          </>
                        )}
                        <span className="rounded-md border border-[#E4DFD3] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#525C6E]">
                          Confidence: {checkedResult.confidence ?? currentConfidence}
                        </span>
                      </div>
                      <LossReasonBadge
                        reason={
                          chosenReasonByQ[currentQuestion.id] ??
                          currentQuestion.typicalLossReason
                        }
                      />
                    </div>

                    {!checkedResult.isCorrect && autoMistakeIdByQ[currentQuestion.id] && (
                      <div className="rounded-xl border border-[#2B59C3]/25 bg-[#2B59C3]/8 px-3.5 py-2 text-xs font-semibold text-[#1E449E]">
                        Automatically saved to Mistake Notebook. Refine the tag or reflection note below if needed.
                      </div>
                    )}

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

                    {/* Mistake Tagging & Reflection Note */}
                    <div className="border-t border-[#E4DFD3] pt-4">
                      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#141B29]">
                        <Sparkles className="h-3.5 w-3.5 text-[#D95D39]" aria-hidden="true" />
                        <span>
                          {checkedResult.isCorrect
                            ? 'Optional: Save as a tricky-concept note'
                            : 'Tag root mistake cause & reflection note'}
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2">
                        {STUDENT_LOSS_REASONS.map((reason) => {
                          const active =
                            (chosenReasonByQ[currentQuestion.id] ?? 'Concept Gap') ===
                            reason;
                          return (
                            <button
                              key={reason}
                              type="button"
                              onClick={() => {
                                setChosenReasonByQ((prev) => ({
                                  ...prev,
                                  [currentQuestion.id]: reason,
                                }));
                                if (autoMistakeIdByQ[currentQuestion.id]) {
                                  updateMistake(autoMistakeIdByQ[currentQuestion.id], {
                                    lossReason: reason,
                                  });
                                }
                              }}
                              className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                                active
                                  ? 'border-[#141B29] bg-[#141B29] text-white'
                                  : 'border-[#E4DFD3] bg-white text-[#525C6E] hover:text-[#141B29]'
                              }`}
                            >
                              {reason}
                            </button>
                          );
                        })}
                      </div>

                      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                        <input
                          type="text"
                          value={personalNoteByQ[currentQuestion.id] ?? ''}
                          onChange={(e) =>
                            setPersonalNoteByQ((prev) => ({
                              ...prev,
                              [currentQuestion.id]: e.target.value,
                            }))
                          }
                          aria-label="Personal mistake reflection note"
                          placeholder="Optional: write what slipped (e.g. forgot square root at final step)"
                          className="min-h-[40px] flex-1 rounded-xl border border-[#E4DFD3] bg-white px-3 text-sm text-[#141B29] placeholder:text-[#7A8394]"
                        />
                        <button
                          type="button"
                          disabled={Boolean(confirmedSavedByQ[currentQuestion.id])}
                          onClick={handleSaveOrUpdateMistake}
                          className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-[#2B59C3] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#1E449E] disabled:bg-[#13795B]"
                        >
                          <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
                          <span>
                            {confirmedSavedByQ[currentQuestion.id]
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
          </div>
        )
      )}
    </div>
  );
}
