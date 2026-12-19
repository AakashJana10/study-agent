import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { StudyProvider } from '../context/StudyContext';
import { demoQuestions } from '../data/demoData';
import {
  applyRevisionOutcome,
  buildAttemptFromMockSession,
  computeAttemptAnalytics,
  computeRemainingSeconds,
  computeStudyStreakDays,
  computeWeakChapters,
  createInitialRevisionSchedule,
  loadInProgressMockAttempt,
  modifyRevisionSchedule,
  saveInProgressMockAttempt,
  scoreQuestionResponse,
} from '../lib/assessmentEngine';
import type { Mistake, RevisionSchedule, TestAttempt } from '../types';

afterEach(() => {
  vi.useRealTimers();
  window.localStorage.clear();
});

describe('Deterministic Assessment Engine Unit Tests', () => {
  it('computes scoring and optional negative marking deterministically', () => {
    const q1 = demoQuestions[0]; // marks=4, negativeMarks=1, correct='b'
    const q2 = demoQuestions[1]; // marks=4, negativeMarks=1, correct='b'
    const q3 = demoQuestions[2]; // marks=4, negativeMarks=1, correct='c'

    const withNeg = buildAttemptFromMockSession({
      title: 'Neg Marking Run',
      mode: 'mock',
      questions: [q1, q2, q3],
      answers: {
        [q1.id]: 'b', // +4
        [q2.id]: 'a', // -1
      },
      timeSpentByQuestion: { [q1.id]: 30, [q2.id]: 45, [q3.id]: 15 },
      confidenceByQuestion: { [q1.id]: 'Confident', [q2.id]: 'Guessing' },
      negativeMarkingEnabled: true,
      startedAt: '2026-12-19T10:00:00.000Z',
      completedAt: '2026-12-19T10:01:30.000Z',
      elapsedSeconds: 90,
    });

    expect(withNeg.totalMarks).toBe(12);
    expect(withNeg.scoredMarks).toBe(3); // 4 - 1 + 0
    expect(withNeg.correctCount).toBe(1);
    expect(withNeg.incorrectCount).toBe(1);
    expect(withNeg.unansweredCount).toBe(1);
    expect(withNeg.questionResults[1].lossReason).toBe('Guess');
    expect(withNeg.questionResults[2].lossReason).toBe('Time Shortage');

    // Negative marking disabled -> wrong answer scores 0
    const withoutNeg = scoreQuestionResponse({
      question: q2,
      selectedOptionId: 'a',
      negativeMarkingEnabled: false,
      timeSpentSeconds: 25,
    });
    expect(withoutNeg.isCorrect).toBe(false);
    expect(withoutNeg.marksAwarded).toBe(0);

    // Chapter-wise deterministic analytics
    const analytics = computeAttemptAnalytics(
      { ...withNeg, id: 'att-test', isDemo: false },
      demoQuestions
    );
    expect(analytics.accuracyPct).toBe(50);
    expect(analytics.avgTimePerQuestion).toBe(30);
    expect(analytics.chapterStats.length).toBe(3);
  });

  it('persists and recovers in-progress attempts and enforces 1, 3, 7 day spaced revision with 2 consecutive passes to master', () => {
    const now = Date.UTC(2026, 11, 19, 10, 0, 0);

    saveInProgressMockAttempt({
      attemptKey: 'mock-1',
      title: 'Recovery Test',
      questionIds: [demoQuestions[0].id, demoQuestions[1].id],
      durationSeconds: 300,
      startedAt: new Date(now).toISOString(),
      endsAtEpochMs: now + 120_000,
      currentIdx: 1,
      answers: { [demoQuestions[0].id]: 'b' },
      flagged: { [demoQuestions[1].id]: true },
      timeSpentByQuestion: { [demoQuestions[0].id]: 40 },
      confidenceByQuestion: {},
      negativeMarkingEnabled: true,
      submitted: false,
    });

    const loaded = loadInProgressMockAttempt();
    expect(loaded).not.toBeNull();
    expect(loaded?.currentIdx).toBe(1);
    expect(computeRemainingSeconds(loaded!.endsAtEpochMs, now + 30_000)).toBe(90);
    expect(computeRemainingSeconds(loaded!.endsAtEpochMs, now + 150_000)).toBe(0);

    // Spaced revision: 1 -> 3 -> 7 days; mastered only after 2 consecutive correct
    const initial: RevisionSchedule = {
      id: 'sched-1',
      ...createInitialRevisionSchedule('mist-x', now),
    };
    expect(initial.intervalDays).toBe(1);
    expect(initial.schedulePatternDays).toEqual([1, 3, 7]);
    expect(initial.consecutiveCorrect).toBe(0);

    // 1st correct -> Improving, advances to 3-day step, NOT mastered yet
    const pass1 = applyRevisionOutcome(initial, true, now + 86_400_000);
    expect(pass1.mastered).toBe(false);
    expect(pass1.nextMistakeStatus).toBe('Improving');
    expect(pass1.nextSchedule.consecutiveCorrect).toBe(1);
    expect(pass1.nextSchedule.intervalDays).toBe(3);

    // Incorrect attempt resets streak to 0 and resets interval back to 1 day
    const fail = applyRevisionOutcome(pass1.nextSchedule, false, now + 2 * 86_400_000);
    expect(fail.mastered).toBe(false);
    expect(fail.nextMistakeStatus).toBe('Needs Review');
    expect(fail.nextSchedule.consecutiveCorrect).toBe(0);
    expect(fail.nextSchedule.intervalDays).toBe(1);

    // Two consecutive passes -> Mastered (Resolved)
    const passAgain1 = applyRevisionOutcome(fail.nextSchedule, true, now + 3 * 86_400_000);
    expect(passAgain1.mastered).toBe(false);
    const passAgain2 = applyRevisionOutcome(
      passAgain1.nextSchedule,
      true,
      now + 6 * 86_400_000
    );
    expect(passAgain2.mastered).toBe(true);
    expect(passAgain2.nextMistakeStatus).toBe('Resolved');
    expect(passAgain2.nextSchedule.consecutiveCorrect).toBe(2);
    expect(passAgain2.nextSchedule.completed).toBe(true);

    // Modify & reset schedule
    const modified = modifyRevisionSchedule(
      passAgain2.nextSchedule,
      { patternDays: [2, 5, 10], reset: true },
      now
    );
    expect(modified.intervalDays).toBe(2);
    expect(modified.consecutiveCorrect).toBe(0);
    expect(modified.completed).toBe(false);
  });

  it('computes study streak and weak chapters deterministically', () => {
    const today = Date.UTC(2026, 11, 19, 12, 0, 0);
    const attempts: TestAttempt[] = [
      {
        id: 'a1',
        title: 'Day 1',
        mode: 'practice',
        subject: 'Physics',
        startedAt: '2026-12-18T09:00:00Z',
        completedAt: '2026-12-18T09:10:00Z',
        durationSeconds: 600,
        totalMarks: 8,
        scoredMarks: 3,
        correctCount: 1,
        incorrectCount: 1,
        unansweredCount: 0,
        isDemo: false,
        questionResults: [
          {
            questionId: demoQuestions[0].id,
            selectedOptionId: 'a',
            isCorrect: false,
            timeSpentSeconds: 60,
            marksAwarded: -1,
          },
          {
            questionId: demoQuestions[1].id,
            selectedOptionId: 'b',
            isCorrect: true,
            timeSpentSeconds: 60,
            marksAwarded: 4,
          },
        ],
      },
      {
        id: 'a2',
        title: 'Day 2',
        mode: 'mock',
        subject: 'Physics',
        startedAt: '2026-12-19T09:00:00Z',
        completedAt: '2026-12-19T09:10:00Z',
        durationSeconds: 600,
        totalMarks: 4,
        scoredMarks: 4,
        correctCount: 1,
        incorrectCount: 0,
        unansweredCount: 0,
        isDemo: false,
        questionResults: [],
      },
    ];
    const mistakes: Mistake[] = [
      {
        id: 'm1',
        questionId: demoQuestions[0].id,
        subject: 'Physics',
        chapter: 'Projectile Motion',
        topic: 'Projectile Motion',
        questionPrompt: 'Prompt',
        yourAnswer: 'A',
        correctAnswer: 'B',
        lossReason: 'Concept Gap',
        diagnosisNote: 'Missed factor of 2',
        fixRule: 'Check formula',
        status: 'Needs Review',
        reviewCount: 0,
        loggedAt: '2026-12-18',
        isDemo: false,
      },
    ];

    expect(computeStudyStreakDays(attempts, mistakes, [], today)).toBe(2);
    const weak = computeWeakChapters(attempts, mistakes, demoQuestions);
    expect(weak[0].chapter).toBe('Projectile Motion');
    expect(weak[0].openMistakes).toBe(1);
    expect(weak[0].lostMarks).toBe(5);
  });
});

describe('Assessment UI End-to-End Flows', () => {
  it('auto-saves incorrect Practice answers with confidence & bookmarking, and supports skipped mistake addition on Results', async () => {
    const user = userEvent.setup();
    window.localStorage.clear();

    render(
      <StudyProvider>
        <MemoryRouter initialEntries={['/practice']}>
          <AppRoutes />
        </MemoryRouter>
      </StudyProvider>
    );

    // Bookmark & pick Guessing confidence, choose wrong Option A, check answer
    await user.click(screen.getByRole('button', { name: /Bookmark$/i }));
    expect(screen.getByRole('button', { name: /Bookmarked$/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Guessing/i }));
    const radios = screen.getAllByRole('radio');
    await user.click(radios[0]);
    await user.click(screen.getByRole('button', { name: /Check Answer/i }));

    expect(
      screen.getByText(/Automatically saved to Mistake Notebook/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/Confidence: Guessing/i);

    // Finish session leaving remaining questions unattempted, then verify Results page & skipped-question logging
    const navButtons = within(
      screen.getByRole('navigation', { name: /Practice question navigation/i })
    ).getAllByRole('button');
    await user.click(navButtons[navButtons.length - 2]);
    await user.click(screen.getByRole('button', { name: /Finish Practice/i }));

    await user.click(screen.getByRole('link', { name: /View Attempt Breakdown/i }));
    expect(
      screen.getByRole('heading', { name: /Test Results & Mark-Loss Review/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/Chapter-Wise Performance/i)).toBeInTheDocument();
    expect(screen.getByText(/Time Spent per Question/i)).toBeInTheDocument();

    const addSkippedBtns = screen.getAllByRole('button', {
      name: /Add Skipped Question to Notebook/i,
    });
    expect(addSkippedBtns.length).toBeGreaterThan(0);
    await user.click(addSkippedBtns[0]);
    expect(
      screen.getAllByRole('button', { name: /Saved to Mistake Notebook/i }).length
    ).toBeGreaterThan(0);
  });

  it('recovers an in-progress mock test on reload and auto-submits cleanly on timer expiry without duplicates', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    window.localStorage.clear();

    const firstRender = render(
      <StudyProvider>
        <MemoryRouter initialEntries={['/mock-tests']}>
          <AppRoutes />
        </MemoryRouter>
      </StudyProvider>
    );

    // Start custom 1-minute mock
    const durationInput = screen.getByLabelText(/Mock duration minutes/i);
    await user.clear(durationInput);
    await user.type(durationInput, '1');
    await user.click(screen.getByRole('button', { name: /Start Custom Mock/i }));

    // Answer Q1 and mark Q1 for review
    await user.click(screen.getAllByRole('radio')[1]);
    await user.click(screen.getByRole('button', { name: /Mark for Review/i }));
    firstRender.unmount();

    // Simulate reload / return to /mock-tests -> recovers answers & flags
    render(
      <StudyProvider>
        <MemoryRouter initialEntries={['/mock-tests']}>
          <AppRoutes />
        </MemoryRouter>
      </StudyProvider>
    );

    expect(
      screen.getByText(/Recovered your in-progress mock attempt/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Flagged/i })).toBeInTheDocument();

    // Advance clock past 60s -> triggers automatic submission on expiry
    await act(async () => {
      vi.advanceTimersByTime(62_000);
    });

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Test Results & Mark-Loss Review/i })
      ).toBeInTheDocument();
    });
    expect(
      screen.getAllByText(/Demo Timed Mock \(4 Questions\)/i).length
    ).toBe(1);
  });

  it('runs a personalized revision test from Mistake Notebook and renders Dashboard & Printable Report', async () => {
    const user = userEvent.setup();
    window.localStorage.clear();

    render(
      <StudyProvider>
        <MemoryRouter initialEntries={['/mistakes']}>
          <AppRoutes />
        </MemoryRouter>
      </StudyProvider>
    );

    // Start personalized revision test
    await user.click(
      screen.getByRole('button', { name: /Start Personalized Revision Test/i })
    );
    expect(
      screen.getByLabelText(/Personalized mistake revision test/i)
    ).toBeInTheDocument();

    // Answer Q1 (Projectile Motion, correct option B)
    await user.click(screen.getAllByRole('radio')[1]);
    await user.click(
      screen.getByRole('button', { name: /Check & Record Revision/i })
    );
    expect(screen.getByRole('status')).toHaveTextContent(/Consecutive streak advanced \(1\/2\)/i);

    // Visit Dashboard and verify Study Streak, Weak Chapters, Recent Attempts, Upcoming Revisions
    await user.click(screen.getByRole('link', { name: 'Dashboard' }));
    expect(screen.getByText(/Study Streak/i)).toBeInTheDocument();
    expect(screen.getByText(/Weak Chapters to Prioritize/i)).toBeInTheDocument();
    expect(screen.getByText(/Upcoming Spaced Revisions/i)).toBeInTheDocument();
    expect(screen.getByText(/Recent Practice & Mock Attempts/i)).toBeInTheDocument();

    // Visit Reports and verify Printable Report & code-computed priorities
    await user.click(screen.getByRole('link', { name: 'Reports' }));
    expect(
      screen.getByRole('button', { name: /Print Performance Report/i })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Recommended Revision Priorities \(Code-Computed\)/i)
    ).toBeInTheDocument();
  });
});
