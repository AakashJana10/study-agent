import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppRoutes } from '../App';
import { EmptyState, ErrorState, LoadingState } from '../components/States';
import { StudyProvider } from '../context/StudyContext';

function renderAtRoute(initialRoute = '/') {
  window.localStorage.clear();
  return render(
    <StudyProvider>
      <MemoryRouter initialEntries={[initialRoute]}>
        <AppRoutes />
      </MemoryRouter>
    </StudyProvider>
  );
}

describe('ExamMastery Core Flows', () => {
  it('renders Home with desktop sidebar, mobile bottom nav, and no video/audio/live lecture offerings', () => {
    renderAtRoute('/');

    expect(
      screen.getByRole('heading', {
        name: /Turn every lost mark into a repeatable exam edge/i,
      })
    ).toBeInTheDocument();

    const sidebar = screen.getByLabelText('Primary navigation');
    expect(within(sidebar).getByText('Mistake Notebook')).toBeInTheDocument();
    expect(within(sidebar).getByText('Concept Stories')).toBeInTheDocument();

    const mobileNav = screen.getByLabelText('Mobile bottom navigation');
    expect(within(mobileNav).getByText('Practice')).toBeInTheDocument();
    expect(within(mobileNav).getByText('Mistakes')).toBeInTheDocument();

    const bodyText = document.body.textContent ?? '';
    expect(bodyText).not.toMatch(/\b(audio lecture|video lecture|live class|live classes)\b/i);
  });

  it('supports instant answer checking, explanations, and logging a mistake in Practice', async () => {
    const user = userEvent.setup();
    renderAtRoute('/practice');

    expect(
      screen.getByRole('heading', { name: /Practice Quiz with Instant Checking/i })
    ).toBeInTheDocument();

    const checkBtn = screen.getByRole('button', { name: /Check Answer/i });
    expect(checkBtn).toBeDisabled();

    // Pick wrong option A on Question 1 (Projectile range)
    const radioOptions = screen.getAllByRole('radio');
    await user.click(radioOptions[0]);
    expect(checkBtn).toBeEnabled();

    await user.click(checkBtn);

    const feedback = screen.getByRole('status');
    expect(feedback).toHaveTextContent(/Incorrect/i);
    expect(feedback).toHaveTextContent(/Step-by-step explanation/i);
    expect(feedback).toHaveTextContent(/Why students lose marks here/i);

    await user.type(
      screen.getByLabelText(/Personal mistake reflection note/i),
      'Forgot factor of 2 in sin(2theta)'
    );
    await user.click(
      screen.getByRole('button', { name: /Save to Mistake Notebook/i })
    );

    expect(
      screen.getByRole('button', { name: /Saved to Mistake Notebook/i })
    ).toBeDisabled();
  });

  it('filters mistakes and updates resolution status in Mistake Notebook', async () => {
    const user = userEvent.setup();
    renderAtRoute('/mistakes');

    expect(
      screen.getByRole('heading', { name: /Mistake Notebook/i })
    ).toBeInTheDocument();

    await user.selectOptions(
      screen.getByLabelText(/Filter by subject/i),
      'Biology'
    );

    expect(
      screen.getByText(/No mistakes match these filters/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Reset Filters/i }));
    expect(screen.getAllByRole('button', { name: 'Resolved' }).length).toBeGreaterThan(0);
  });

  it('navigates cleanly to all remaining routes including Revision Slides and AI Studio', async () => {
    const user = userEvent.setup();
    renderAtRoute('/revision-slides');
    expect(
      screen.getByRole('heading', { name: 'Revision Slides' })
    ).toBeInTheDocument();

    const sidebar = screen.getByLabelText('Primary navigation');
    await user.click(within(sidebar).getByText('AI Studio'));

    expect(
      screen.getByRole('heading', { name: /ExamMastery Study Studio/i })
    ).toBeInTheDocument();

    // Switch to Gemini without backend running -> shows accessible ErrorState
    await user.selectOptions(
      screen.getByRole('combobox', { name: /Select AI provider/i }),
      'gemini'
    );
    await user.click(
      screen.getByRole('button', { name: /Generate Study Site/i })
    );
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(/Backend API server is not running/i);

    // Recover using Mock Provider -> generates draft with AI label, then saves cleanly
    await user.click(
      within(alert).getByRole('button', { name: /Switch to Mock Provider/i })
    );
    await user.click(
      screen.getByRole('button', { name: /Generate Study Site/i })
    );
    expect(screen.getByText(/Preview, Edit & Save Draft/i)).toBeInTheDocument();
    expect(
      screen.getAllByText(/AI-generated—verify before studying/i).length
    ).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: /Save to Workspace/i }));
    expect(screen.getByRole('status')).toHaveTextContent(/Saved/i);
  });

  it('renders accessible LoadingState, EmptyState, and ErrorState components', async () => {
    const user = userEvent.setup();
    let retried = false;
    render(
      <div>
        <LoadingState />
        <EmptyState title="Empty Check" description="Nothing here yet." />
        <ErrorState
          title="Error Check"
          description="Failed request."
          onRetry={() => {
            retried = true;
          }}
        />
      </div>
    );

    const statusEl = screen.getByRole('status');
    expect(statusEl).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByText('Empty Check')).toBeInTheDocument();

    const alertEl = screen.getByRole('alert');
    expect(alertEl).toHaveTextContent('Error Check');
    await user.click(within(alertEl).getByRole('button', { name: /Try again/i }));
    expect(retried).toBe(true);
  });

  it('mounts every required route cleanly without crashing', () => {
    const routes = [
      ['/', /Turn every lost mark/i],
      ['/dashboard', /Readiness & Mark-Loss Dashboard/i],
      ['/sources', /Syllabus & Question Sources/i],
      ['/ai-studio', /ExamMastery Study Studio/i],
      ['/practice', /Practice Quiz with Instant Checking/i],
      ['/mock-tests', /Timed Mock Tests/i],
      ['/results', /Test Results & Mark-Loss Review/i],
      ['/flashcards', /Formula & Trap Flashcards/i],
      ['/revision-slides', /Revision Slides/i],
      ['/notes', /Notes & Study Sites/i],
      ['/infographics', /Diagnostic Infographics/i],
      ['/concept-stories', /Concept Stories/i],
      ['/mistakes', /Mistake Notebook/i],
      ['/reports', /Mark-Loss & Mastery Reports/i],
      ['/settings', /Settings & Environment Config/i],
    ] as const;

    for (const [path, headingPattern] of routes) {
      const { unmount } = renderAtRoute(path);
      expect(
        screen.getByRole('heading', { name: headingPattern })
      ).toBeInTheDocument();
      unmount();
    }
  });

  it('supports Flashcards reveal/rating and Mock Test submission to Results', async () => {
    const user = userEvent.setup();
    const { unmount } = renderAtRoute('/flashcards');

    expect(
      screen.getByRole('heading', { name: /Formula & Trap Flashcards/i })
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Reveal Answer/i }));
    expect(screen.getByText(/Answer & Rule/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Mastered/i }));
    expect(screen.getByText(/Card 2 \//i)).toBeInTheDocument();
    unmount();

    renderAtRoute('/mock-tests');
    await user.click(screen.getByRole('button', { name: /Start 5-Min Mock/i }));
    expect(screen.getByText(/Question Navigator/i)).toBeInTheDocument();
    const radios = screen.getAllByRole('radio');
    await user.click(radios[1]);
    await user.click(
      screen.getByRole('button', { name: /Submit & View Results/i })
    );
    await user.click(
      screen.getByRole('button', { name: /Confirm & Submit/i })
    );

    expect(
      screen.getByRole('heading', { name: /Test Results & Mark-Loss Review/i })
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(/Demo Timed Mock \(4 Questions\)/i).length
    ).toBeGreaterThan(0);
  });
});
