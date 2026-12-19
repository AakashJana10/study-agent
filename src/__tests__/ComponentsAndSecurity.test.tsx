import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { InfographicRenderer } from '../components/InfographicRenderer';
import { MathText } from '../components/MathText';
import { StudyNoteRenderer } from '../components/StudyNoteRenderer';
import { StudyProvider } from '../context/StudyContext';
import { demoInfographics, demoStudyNotes } from '../data/demoData';

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe('Component Rendering, Security Sanitization & Studio Cost Guardrails', () => {
  it('strips nested XSS payloads in MathText while rendering KaTeX math safely', () => {
    const dirty =
      'Check $k < -4$ and $\\frac{Q}{\\varepsilon_0}$ <scr<script>ipt>alert(1)</script><img src=x onerror=alert(2)> javascript:void(0)';
    const { container } = render(<MathText text={dirty} />);

    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).not.toContain('alert(1)');
    expect(container.textContent).not.toContain('javascript:');
    expect(container.querySelectorAll('.katex').length).toBeGreaterThanOrEqual(2);
  });

  it('renders structured StudyNoteRenderer sections, formulas, and common mistakes cleanly', () => {
    const note = demoStudyNotes[0];
    render(<StudyNoteRenderer note={note} />);

    expect(screen.getByText(note.title)).toBeInTheDocument();
    expect(screen.getByText(/Key Definitions/i)).toBeInTheDocument();
    expect(screen.getByText(/Common Mistakes & Fixes/i)).toBeInTheDocument();
  });

  it('renders InfographicRenderer SVG relationship diagram with accessible labels', () => {
    const board = demoInfographics[0];
    render(<InfographicRenderer board={board} />);

    expect(
      screen.getByRole('img', { name: `Visual diagram for ${board.title}` })
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Concept relationship SVG diagram/i)).toBeInTheDocument();
  });

  it('displays API usage warnings for live providers and skips duplicate generation calls until Regenerate', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/ai-studio']}>
        <StudyProvider>
          <AppRoutes />
        </StudyProvider>
      </MemoryRouter>
    );

    // Default provider is Auto -> API usage notice is shown
    expect(screen.getByText(/API usage notice:/i)).toBeInTheDocument();
    expect(screen.getByText(/6 relevant source chunks/i)).toBeInTheDocument();

    // Switch to Mock Provider -> API usage warning disappears cleanly
    const providerSelect = screen.getByLabelText(/Select AI provider/i);
    await user.selectOptions(providerSelect, 'mock');
    expect(screen.queryByText(/API usage notice:/i)).not.toBeInTheDocument();

    // Generate draft once
    const genBtn = screen.getByRole('button', { name: /Generate Study Site/i });
    await user.click(genBtn);

    await waitFor(() => {
      expect(
        screen.getAllByText(/AI-generated—verify before studying/i).length
      ).toBeGreaterThan(0);
    });

    // Clicking Generate again with identical config skips duplicate generation call
    await user.click(screen.getByRole('button', { name: /Generate Study Site/i }));
    expect(
      screen.getByText(/skipped duplicate AI call/i)
    ).toBeInTheDocument();

    // Clicking Regenerate forces a fresh generation and clears duplicate notice
    const regenBtn = screen.getByRole('button', { name: /^Regenerate$/i });
    await user.click(regenBtn);
    await waitFor(() => {
      expect(screen.queryByText(/skipped duplicate AI call/i)).not.toBeInTheDocument();
    });
  });
});
