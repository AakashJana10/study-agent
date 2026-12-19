import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthGate } from '../components/AuthGate';
import * as AuthContextModule from '../context/AuthContext';
import { StudyProvider } from '../context/StudyContext';

const testGlobals = globalThis as { __EXAMMASTERY_ENABLE_API_IN_TEST__?: boolean };

afterEach(() => {
  testGlobals.__EXAMMASTERY_ENABLE_API_IN_TEST__ = false;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('Frontend Auth, Upload & AI Studio Integration', () => {
  it('uploads a TXT source, configures Studio parameters, previews/edits/saves a quiz, connects to Practice, and deletes saved items', async () => {
    testGlobals.__EXAMMASTERY_ENABLE_API_IN_TEST__ = true;
    const user = userEvent.setup();

    const uploadedSource = {
      id: '11111111-1111-4111-8111-111111111111',
      title: 'Electrostatics Lecture Notes',
      kind: 'txt' as const,
      subject: 'Physics' as const,
      topics: ['Gauss Law', 'Flux'],
      pageCount: null,
      chunkCount: 1,
      extractedTextLength: 140,
      fileSizeBytes: 140,
      createdAt: '2026-12-19T12:00:00.000Z',
      selected: true,
      summary: 'Gauss law relates electric flux through a closed surface to enclosed charge divided by epsilon_0.',
    };

    const uploadedChunks = [
      {
        id: 'chk-1',
        sourceId: uploadedSource.id,
        chunkIndex: 0,
        pageNumber: null,
        charStart: 0,
        charEnd: 94,
        content: 'Gauss law relates electric flux through a closed surface to enclosed charge divided by epsilon_0.',
      },
    ];

    let deletedQuizId: string | null = null;

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();

      if (url === '/api/health') {
        return new Response(
          JSON.stringify({
            status: 'ok',
            persistenceMode: 'demo',
            ai: {
              sourceProvider: 'mock',
              fastProvider: 'mock',
              enableFallback: true,
              providers: {
                gemini: { configured: false, defaultModel: 'gemini-2.5-flash' },
                groq: { configured: false, defaultModel: 'openai/gpt-oss-20b' },
                mock: { configured: true, defaultModel: 'exammastery-mock-v1' },
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url === '/api/workspace') {
        return new Response(
          JSON.stringify({
            sources: [],
            generatedContent: [],
            quizzes: [],
            attempts: [],
            mistakes: [],
            revisionSchedules: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url === '/api/sources/upload' && init?.method === 'POST') {
        expect(init.body).toBeInstanceOf(FormData);
        return new Response(
          JSON.stringify({
            source: uploadedSource,
            chunks: uploadedChunks,
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url === '/api/ai/generate' && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        expect(body.sourceId).toBe(uploadedSource.id);
        expect(body.format).toBe('quiz');
        expect(body.save).toBe(false);
        expect(body.exam).toBe('JEE Advanced');
        expect(body.language).toBe('English');
        expect(body.difficulty).toBe('Challenge');

        return new Response(
          JSON.stringify({
            format: 'quiz',
            draft: {
              sourceId: uploadedSource.id,
              title: 'Generated Practice: Gauss Law',
              subject: 'Physics',
              chapter: 'Gauss Law',
              topic: 'Gauss Law',
              description: 'Built from uploaded notes',
              difficulty: 'Challenge',
              estimatedMinutes: 4,
              provider: 'mock',
              modelId: 'exammastery-mock-v1',
              groundingStatus: 'grounded',
              insufficientReason: '',
              chunkRefs: [
                {
                  chunkIndex: 0,
                  pageNumber: null,
                  excerpt: 'Gauss law relates electric flux through a closed surface',
                },
              ],
              questions: [
                {
                  id: 'q-gen-1',
                  sourceId: uploadedSource.id,
                  subject: 'Physics',
                  chapter: 'Gauss Law',
                  topic: 'Gauss Law',
                  difficulty: 'Challenge',
                  prompt: 'What determines total electric flux through a closed Gaussian surface?',
                  options: [
                    { id: 'a', label: 'A', text: 'Radius of the sphere' },
                    { id: 'b', label: 'B', text: 'Net enclosed charge divided by $\\varepsilon_0$' },
                    { id: 'c', label: 'C', text: 'External charges only' },
                    { id: 'd', label: 'D', text: 'Surface roughness' },
                  ],
                  correctOptionId: 'b',
                  explanation: 'By Gauss law, $\\Phi = q_{\\text{enc}}/\\varepsilon_0$.',
                  commonTrap: 'Do not confuse electric field symmetry with total enclosed flux.',
                  typicalLossReason: 'Conceptual Gap',
                  marks: 4,
                  negativeMarks: 1,
                  estimatedSeconds: 60,
                  sourceChunkIndex: 0,
                  isDemo: false,
                },
              ],
            },
            meta: {
              providerUsed: 'mock',
              modelId: 'exammastery-mock-v1',
              fallbackUsed: false,
              attempts: 1,
              groundingStatus: 'grounded',
              insufficientReason: '',
              chunkRefs: [
                {
                  chunkIndex: 0,
                  pageNumber: null,
                  excerpt: 'Gauss law relates electric flux through a closed surface',
                },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url === '/api/ai/save' && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        expect(body.payload.title).toBe('Edited Gauss Law Quiz');
        return new Response(
          JSON.stringify({
            format: 'quiz',
            item: {
              ...body.payload,
              id: 'quiz-saved-1',
              sourceId: uploadedSource.id,
              subject: 'Physics',
              difficulty: 'Challenge',
              provider: 'mock',
              modelId: 'exammastery-mock-v1',
              createdAt: '2026-12-19T12:05:00.000Z',
              isDemo: false,
            },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url === '/api/quizzes/quiz-saved-1' && init?.method === 'DELETE') {
        deletedQuizId = 'quiz-saved-1';
        return new Response(null, { status: 204 });
      }

      return new Response('{}', { status: 404 });
    });

    vi.stubGlobal('fetch', fetchMock);

    render(
      <StudyProvider>
        <MemoryRouter initialEntries={['/sources']}>
          <AppRoutes />
        </MemoryRouter>
      </StudyProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/API Live \(demo\)/i)).toBeInTheDocument();
    });

    // Upload TXT source
    await user.click(screen.getByRole('button', { name: /Upload PDF \/ TXT \/ MD/i }));
    const fileInput = screen.getByLabelText(/Choose File/i);
    const file = new File(
      ['Gauss law relates electric flux through a closed surface to enclosed charge divided by epsilon_0.'],
      'gauss-notes.txt',
      { type: 'text/plain' }
    );
    await user.upload(fileInput, file);
    await user.type(screen.getByLabelText(/Optional Title/i), 'Electrostatics Lecture Notes');
    await user.click(screen.getByRole('button', { name: /Upload & Extract/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(
        /Uploaded "Electrostatics Lecture Notes" and extracted 1 chunk\(s\)/i
      );
    });

    // Open in AI Studio
    const openLinks = screen.getAllByRole('link', { name: /Open in Studio/i });
    await user.click(openLinks[0]);

    // Configure Exam & Difficulty & Format
    const examInput = screen.getByLabelText(/Exam target/i);
    await user.clear(examInput);
    await user.type(examInput, 'JEE Advanced');
    await user.selectOptions(screen.getByLabelText(/Difficulty level/i), 'Challenge');
    await user.click(screen.getByRole('button', { name: /Practice Question Drill/i }));
    await user.click(screen.getByRole('button', { name: /Generate Practice Question Drill/i }));

    // Draft workbench opens with AI-generated label
    await waitFor(() => {
      expect(screen.getByText(/Preview, Edit & Save Draft/i)).toBeInTheDocument();
    });
    expect(screen.getAllByText(/AI-generated—verify before studying/i).length).toBeGreaterThan(0);

    // Edit title before saving
    await user.click(screen.getByRole('button', { name: /Edit Draft/i }));
    const titleInput = screen.getByLabelText(/Edit draft title/i);
    await user.clear(titleInput);
    await user.type(titleInput, 'Edited Gauss Law Quiz');

    // Save to Workspace
    await user.click(screen.getByRole('button', { name: /Save to Workspace/i }));
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/Edited Gauss Law Quiz/i);
    });

    // Open saved quiz in Practice page and verify question + AI badge + delete
    await user.click(screen.getByRole('link', { name: /Open Practice Question Drill/i }));
    expect(
      screen.getByText(/What determines total electric flux through a closed Gaussian surface/i)
    ).toBeInTheDocument();
    expect(screen.getAllByText(/AI-generated—verify before studying/i).length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: /Delete Quiz/i }));
    await waitFor(() => {
      expect(deletedQuizId).toBe('quiz-saved-1');
    });
  });

  it('renders study_report, SVG infographic, comic panel mnemonics, and insufficient-source guardrail offline', async () => {
    const user = userEvent.setup();

    render(
      <StudyProvider>
        <MemoryRouter initialEntries={['/ai-studio']}>
          <AppRoutes />
        </MemoryRouter>
      </StudyProvider>
    );

    // Select Study-Summary Report generator in offline mock mode
    await user.click(screen.getByRole('button', { name: /Study-Summary Report/i }));
    await user.click(screen.getByRole('button', { name: /Generate Study-Summary Report/i }));

    expect(screen.getByText(/Preview, Edit & Save Draft/i)).toBeInTheDocument();
    expect(screen.getByText(/Suggested Revision Priorities/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Save to Workspace/i }));
    await user.click(screen.getByRole('link', { name: /Open Study-Summary Report/i }));

    expect(screen.getByText(/Saved Study-Summary Reports/i)).toBeInTheDocument();
    expect(screen.getAllByText(/AI-generated—verify before studying/i).length).toBeGreaterThan(0);

    // Check SVG Infographic template on /infographics
    await user.click(screen.getByRole('link', { name: 'Infographics' }));
    expect(screen.getByLabelText(/Concept relationship SVG diagram/i)).toBeInTheDocument();

    // Check Concept Comic panels & mnemonic on /concept-stories
    await user.click(screen.getByRole('link', { name: 'Concept Stories' }));
    expect(screen.getByText(/Mnemonic:/i)).toBeInTheDocument();

    // Check insufficient-source guardrail when adding a minimal source
    await user.click(screen.getByRole('link', { name: 'Sources' }));
    await user.click(screen.getByRole('button', { name: /Add Quick Note/i }));
    await user.type(screen.getByLabelText(/Source Title/i), 'Empty Stub');
    await user.type(screen.getByLabelText(/Summary \/ Key Concepts/i), 'Tiny');
    await user.click(screen.getByRole('button', { name: /Add Source/i }));

    const studioLinks = screen.getAllByRole('link', { name: /Open in Studio/i });
    await user.click(studioLinks[0]);
    await user.click(screen.getByRole('button', { name: /Generate Study Site/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      /Insufficient information in selected source/i
    );
  });

  it('renders AuthGate sign-in and sign-out states when Supabase Auth is configured', async () => {
    const user = userEvent.setup();
    const signIn = vi.fn().mockResolvedValue(undefined);
    const signUp = vi.fn().mockResolvedValue({ needsConfirmation: true });
    const signOut = vi.fn().mockResolvedValue(undefined);

    const authSpy = vi.spyOn(AuthContextModule, 'useOptionalAuth');
    authSpy.mockReturnValue({
      isSupabaseConfigured: true,
      loading: false,
      session: null,
      user: null,
      accessToken: null,
      signIn,
      signUp,
      signOut,
    });

    const { rerender } = render(<AuthGate />);
    await user.type(screen.getByLabelText(/Email address/i), 'student@exam.test');
    await user.type(screen.getByLabelText(/Password/i), 'secret123');
    await user.click(screen.getByRole('button', { name: /Sign In/i }));

    expect(signIn).toHaveBeenCalledWith('student@exam.test', 'secret123');
    expect(screen.getByRole('status')).toHaveTextContent(/Signed in with Supabase/i);

    authSpy.mockReturnValue({
      isSupabaseConfigured: true,
      loading: false,
      session: { access_token: 'tok' } as never,
      user: { id: 'u1', email: 'student@exam.test' } as never,
      accessToken: 'tok',
      signIn,
      signUp,
      signOut,
    });

    rerender(<AuthGate />);
    expect(screen.getByText(/Signed in as student@exam\.test/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Sign Out/i }));
    expect(signOut).toHaveBeenCalledTimes(1);
  });
});
