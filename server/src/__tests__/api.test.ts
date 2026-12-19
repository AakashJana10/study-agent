// @vitest-environment node
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { AIRouter } from '../ai/aiRouter.js';
import { MockAIProvider } from '../ai/providers/mockProvider.js';
import {
  ProviderConfigError,
  TransientAIError,
  type AIProvider,
} from '../ai/providers/types.js';
import { generatedQuizSchema } from '../ai/schemas.js';
import { createApp } from '../app.js';
import { loadServerConfig } from '../config/env.js';
import { sanitizeLogMeta } from '../utils/logger.js';
import { sanitizeGeneratedPayload, sanitizeText } from '../utils/sanitize.js';

function createTestConfig() {
  return loadServerConfig({
    NODE_ENV: 'test',
    PERSISTENCE_MODE: 'demo',
    AI_SOURCE_PROVIDER: 'mock',
    AI_FAST_PROVIDER: 'mock',
    AI_ENABLE_FALLBACK: 'true',
    AI_MAX_RETRIES: '1',
    AI_TIMEOUT_MS: '5000',
  });
}

function buildEmptyPagePdf(): Buffer {
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >>\nendobj\n',
    '4 0 obj\n<< /Length 0 >>\nstream\n\nendstream\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'ascii'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'ascii');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'ascii');
}

describe('ExamMastery Express Backend API & Security', () => {
  it('returns health status without exposing secrets', async () => {
    const config = loadServerConfig({
      NODE_ENV: 'test',
      PERSISTENCE_MODE: 'demo',
      GEMINI_API_KEY: 'AIzaSecretKeyShouldNeverLeak123456',
      GROQ_API_KEY: 'gsk_SecretGroqKeyShouldNeverLeak12345',
    });
    const { app } = createApp({ config });

    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.persistenceMode).toBe('demo');
    expect(res.body.ai.providers.gemini.configured).toBe(true);
    expect(res.body.ai.providers.groq.configured).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain('AIzaSecretKey');
    expect(JSON.stringify(res.body)).not.toContain('gsk_SecretGroq');
  });

  it('enforces authentication boundary and cross-user isolation', async () => {
    const { app } = createApp({ config: createTestConfig() });

    const unauthRes = await request(app)
      .get('/api/sources')
      .set('x-test-require-auth', '1');
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.body.error.code).toBe('UNAUTHORIZED');

    // User A uploads a study text note
    const uploadRes = await request(app)
      .post('/api/sources/upload')
      .set('x-test-user-id', 'user-a')
      .field('subject', 'Physics')
      .field('title', 'User A Mechanics')
      .attach('file', Buffer.from('Newton second law F = ma and conservation of momentum in collisions.'), 'newton.txt');

    expect(uploadRes.status).toBe(201);
    const sourceId = uploadRes.body.source.id;
    expect(uploadRes.body.chunks.length).toBeGreaterThan(0);

    // User B cannot inspect, toggle, generate from, or delete User A's source
    const userBRead = await request(app)
      .get(`/api/sources/${sourceId}`)
      .set('x-test-user-id', 'user-b');
    expect(userBRead.status).toBe(404);

    const userBToggle = await request(app)
      .patch(`/api/sources/${sourceId}/toggle`)
      .set('x-test-user-id', 'user-b');
    expect(userBToggle.status).toBe(404);

    const userBGen = await request(app)
      .post('/api/ai/generate')
      .set('x-test-user-id', 'user-b')
      .send({ sourceId, format: 'flashcards' });
    expect(userBGen.status).toBe(404);

    const userBDelete = await request(app)
      .delete(`/api/sources/${sourceId}`)
      .set('x-test-user-id', 'user-b');
    expect(userBDelete.status).toBe(404);
  });

  it('validates uploaded files and rejects fake PDFs, binary text files, short texts, and empty scanned PDFs', async () => {
    const { app } = createApp({ config: createTestConfig() });

    // Unsupported file type
    const badExt = await request(app)
      .post('/api/sources/upload')
      .attach('file', Buffer.from('console.log(1)'), 'script.js');
    expect(badExt.status).toBe(400);
    expect(badExt.body.error.code).toBe('UNSUPPORTED_FILE_TYPE');

    // Fake PDF signature
    const fakePdf = await request(app)
      .post('/api/sources/upload')
      .attach('file', Buffer.from('not really a pdf document'), 'fake.pdf');
    expect(fakePdf.status).toBe(400);
    expect(fakePdf.body.error.code).toBe('INVALID_PDF_SIGNATURE');

    // Binary content masquerading as .txt
    const binaryTxt = await request(app)
      .post('/api/sources/upload')
      .attach('file', Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x00, 0x01]), 'spoof.txt');
    expect(binaryTxt.status).toBe(400);
    expect(binaryTxt.body.error.code).toBe('BINARY_IN_TEXT_FILE');

    // Text too short
    const shortTxt = await request(app)
      .post('/api/sources/upload')
      .attach('file', Buffer.from('too short'), 'short.txt');
    expect(shortTxt.status).toBe(422);
    expect(shortTxt.body.error.code).toBe('TEXT_TOO_SHORT');

    // Empty-text / scanned PDF
    const scannedPdf = await request(app)
      .post('/api/sources/upload')
      .attach('file', buildEmptyPagePdf(), { filename: 'scanned.pdf', contentType: 'application/pdf' });
    expect(scannedPdf.status).toBe(422);
    expect(scannedPdf.body.error.code).toBe('SCANNED_PDF_UNSUPPORTED');
  });

  it('extracts markdown upload, generates all 6 studio formats, and hydrates workspace', async () => {
    const { app } = createApp({ config: createTestConfig() });

    const mdContent = [
      '# Chemical Equilibrium & Thermodynamics',
      'For reversible gas reactions, $K_p = K_c (RT)^{\\Delta n_g}$ where $\\Delta n_g$ equals gaseous product moles minus reactant moles.',
      'Always verify strict inequality bounds and temperature in Kelvin.',
    ].join('\n\n');

    const uploadRes = await request(app)
      .post('/api/sources/upload')
      .field('subject', 'Chemistry')
      .field('topics', 'Kp vs Kc, Thermodynamics')
      .attach('file', Buffer.from(mdContent), { filename: 'equilibrium.md', contentType: 'text/markdown' });

    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.source.kind).toBe('markdown');
    const sourceId = uploadRes.body.source.id;

    const formats = [
      'quiz',
      'flashcards',
      'study_note',
      'slide_deck',
      'infographic',
      'concept_story',
      'study_report',
    ] as const;

    for (const format of formats) {
      const genRes = await request(app)
        .post('/api/ai/generate')
        .send({
          sourceId,
          format,
          exam: 'JEE Main',
          chapter: 'Chemical Equilibrium',
          language: 'English',
          difficulty: 'Standard',
          itemCount: 2,
          provider: 'mock',
        });
      expect(genRes.status).toBe(201);
      expect(genRes.body.format).toBe(format);
      expect(genRes.body.meta.providerUsed).toBe('mock');
      expect(genRes.body.meta.chunkRefs.length).toBeGreaterThan(0);
      expect(genRes.body.meta.groundingStatus).toBe('grounded');
    }

    const diagRes = await request(app)
      .post('/api/ai/diagnose-mistake')
      .send({
        subject: 'Chemistry',
        topic: 'Chemical Equilibrium',
        questionPrompt: 'Relate Kp and Kc for N2 + 3H2 -> 2NH3.',
        yourAnswer: 'Kp = Kc(RT)^2',
        correctAnswer: 'Kp = Kc(RT)^-2',
        provider: 'mock',
      });
    expect(diagRes.status).toBe(200);
    expect(diagRes.body.diagnosis.lossReason).toBe('Conceptual Gap');

    const workspaceRes = await request(app).get('/api/workspace');
    expect(workspaceRes.status).toBe(200);
    expect(workspaceRes.body.quizzes.length).toBe(1);
    expect(workspaceRes.body.generatedContent.length).toBe(6);
    expect(workspaceRes.body.sources.some((s: { id: string }) => s.id === sourceId)).toBe(true);
  });

  it('supports draft preview (save=false), editing, explicit save, delete, and insufficient_source signaling', async () => {
    const { app } = createApp({ config: createTestConfig() });

    const sparseUpload = await request(app)
      .post('/api/sources/upload')
      .field('subject', 'Physics')
      .attach('file', Buffer.from('Short topic overview only.'), 'sparse.txt');
    expect(sparseUpload.status).toBe(201);
    const sparseId = sparseUpload.body.source.id;

    // Generate draft without saving (save: false)
    const draftRes = await request(app)
      .post('/api/ai/generate')
      .send({
        sourceId: sparseId,
        format: 'study_report',
        exam: 'NEET',
        chapter: 'Electrostatics',
        itemCount: 3,
        provider: 'mock',
        save: false,
      });
    expect(draftRes.status).toBe(200);
    expect(draftRes.body.meta.groundingStatus).toBe('insufficient_source');
    expect(draftRes.body.meta.insufficientReason).toMatch(/not enough grounded detail/i);

    // Confirm nothing saved yet
    const wsBefore = await request(app).get('/api/workspace');
    expect(wsBefore.body.generatedContent.length).toBe(0);

    // Save edited draft via /api/ai/save
    const editedPayload = {
      ...draftRes.body.draft.payload,
      title: 'Edited Study Summary Report',
    };
    const saveRes = await request(app)
      .post('/api/ai/save')
      .send({
        sourceId: sparseId,
        format: 'study_report',
        subject: 'Physics',
        difficulty: 'Standard',
        provider: 'mock',
        modelId: 'exammastery-mock-v1',
        payload: editedPayload,
      });
    expect(saveRes.status).toBe(201);
    const savedId = saveRes.body.item.id;

    // Update saved content via PATCH
    const patchRes = await request(app)
      .patch(`/api/generated-content/${savedId}`)
      .send({ title: 'Updated Report Title <script>alert(1)</script>' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.item.title).toBe('Updated Report Title');

    // Delete saved content via DELETE
    const delRes = await request(app).delete(`/api/generated-content/${savedId}`);
    expect(delRes.status).toBe(204);

    const wsAfter = await request(app).get('/api/workspace');
    expect(wsAfter.body.generatedContent.length).toBe(0);
  });

  it('persists attempts, mistakes, and spaced-repetition revision schedules', async () => {
    const { app } = createApp({ config: createTestConfig() });

    const attemptRes = await request(app)
      .post('/api/attempts')
      .send({
        title: 'API Practice Run',
        mode: 'practice',
        subject: 'Physics',
        startedAt: '2026-12-19T10:00:00.000Z',
        completedAt: '2026-12-19T10:05:00.000Z',
        durationSeconds: 300,
        totalMarks: 8,
        scoredMarks: 3,
        correctCount: 1,
        incorrectCount: 1,
        unansweredCount: 0,
        questionResults: [
          { questionId: 'q-phy-1', selectedOptionId: 'a', isCorrect: false, timeSpentSeconds: 60, marksAwarded: -1, lossReason: 'Formula Recall' },
        ],
      });
    expect(attemptRes.status).toBe(201);

    const mistakeRes = await request(app)
      .post('/api/mistakes')
      .send({
        attemptId: attemptRes.body.attempt.id,
        questionId: 'q-phy-1',
        subject: 'Physics',
        topic: 'Projectile Motion',
        questionPrompt: 'Compute range for 30 deg',
        yourAnswer: '10 sqrt(3)',
        correctAnswer: '20 sqrt(3)',
        lossReason: 'Formula Recall',
        diagnosisNote: 'Missed factor of 2 in sin(2theta)',
        fixRule: 'Write R = u^2 sin(2theta) / g first',
      });
    expect(mistakeRes.status).toBe(201);
    const mistakeId = mistakeRes.body.mistake.id;

    const patchRes = await request(app)
      .patch(`/api/mistakes/${mistakeId}`)
      .send({ status: 'Resolved' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.mistake.status).toBe('Resolved');
    expect(patchRes.body.mistake.reviewCount).toBe(1);

    const schedulesRes = await request(app).get('/api/revision-schedules');
    expect(schedulesRes.status).toBe(200);
    const createdSchedule = schedulesRes.body.schedules.find(
      (s: { mistakeId: string | null }) => s.mistakeId === mistakeId
    );
    expect(createdSchedule).toBeDefined();

    const completeRes = await request(app).post(
      `/api/revision-schedules/${createdSchedule.id}/complete`
    );
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.schedule.intervalDays).toBe(2);
  });

  it('handles AI provider retries, transient fallback, and missing provider errors', async () => {
    const mockSuccess = new MockAIProvider();

    const failingGemini: AIProvider = {
      name: 'gemini',
      isConfigured: () => true,
      getDefaultModel: () => 'gemini-2.5-flash',
      generateStructured: async () => {
        throw new TransientAIError('gemini', 'Rate limit simulated', 429);
      },
    };

    const groqBackup: AIProvider = {
      name: 'groq',
      isConfigured: () => true,
      getDefaultModel: () => 'openai/gpt-oss-20b',
      generateStructured: async (params) => {
        const res = await mockSuccess.generateStructured(params);
        return { ...res, provider: 'groq', modelId: 'openai/gpt-oss-20b' };
      },
    };

    const config = loadServerConfig({
      NODE_ENV: 'test',
      AI_SOURCE_PROVIDER: 'gemini',
      AI_FALLBACK_PROVIDER: 'groq',
      AI_ENABLE_FALLBACK: 'true',
      AI_MAX_RETRIES: '1',
    });

    const router = new AIRouter(config, {
      gemini: failingGemini,
      groq: groqBackup,
    });

    const fallbackResult = await router.execute({
      taskKind: 'source-heavy',
      schemaName: 'test_quiz',
      schema: generatedQuizSchema,
      systemPrompt: 'sys',
      userPrompt: 'usr',
      mockContext: { kind: 'generate', format: 'quiz', questionCount: 1 },
    });

    expect(fallbackResult.providerUsed).toBe('groq');
    expect(fallbackResult.fallbackUsed).toBe(true);

    // Without fallback, transient failure yields 504 AI_PROVIDER_UNAVAILABLE
    await expect(
      router.execute({
        taskKind: 'source-heavy',
        allowFallback: false,
        schemaName: 'test_quiz',
        schema: generatedQuizSchema,
        systemPrompt: 'sys',
        userPrompt: 'usr',
        mockContext: { kind: 'generate', format: 'quiz', questionCount: 1 },
      })
    ).rejects.toMatchObject({ statusCode: 504, code: 'AI_PROVIDER_UNAVAILABLE', retryable: true });

    // Unconfigured provider without fallback yields 503 AI_PROVIDER_NOT_CONFIGURED
    const unconfiguredGemini: AIProvider = {
      name: 'gemini',
      isConfigured: () => false,
      getDefaultModel: () => 'gemini-2.5-flash',
      generateStructured: async () => {
        throw new ProviderConfigError('gemini', 'Missing key');
      },
    };
    const noKeyRouter = new AIRouter(config, {
      gemini: unconfiguredGemini,
      groq: unconfiguredGemini,
    });
    await expect(
      noKeyRouter.execute({
        taskKind: 'source-heavy',
        preferredProvider: 'gemini',
        allowFallback: false,
        schemaName: 'test_quiz',
        schema: generatedQuizSchema,
        systemPrompt: 'sys',
        userPrompt: 'usr',
      })
    ).rejects.toMatchObject({ statusCode: 503, code: 'AI_PROVIDER_NOT_CONFIGURED' });
  });

  it('sanitizes XSS/prompt-injection payloads without breaking math inequalities and redacts secrets in logs', () => {
    const dirty = 'Check $k < -4$ and $k > 4$ <script>alert(1)</script> <img onerror=alert(2) src=x> javascript:evil()';
    const cleaned = sanitizeText(dirty);
    expect(cleaned).toContain('$k < -4$ and $k > 4$');
    expect(cleaned).not.toContain('<script>');
    expect(cleaned).not.toContain('<img');
    expect(cleaned).not.toContain('javascript:');

    const obj = sanitizeGeneratedPayload({
      title: 'Note <b>Title</b>',
      items: ['x < 10', '<svg onload=alert(1)>x</svg>'],
    });
    expect(obj.title).toBe('Note Title');
    expect(obj.items[0]).toBe('x < 10');
    expect(obj.items[1]).toBe('');

    const redacted = sanitizeLogMeta({
      apiKey: 'secret-123',
      authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig',
      note: 'Saw key AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz1234 and gsk_AbCdEfGhIjKlMnOpQrStUvWxYz',
      content: 'private uploaded document chunk',
    });
    expect(redacted.apiKey).toBe('[REDACTED]');
    expect(redacted.authorization).toBe('[REDACTED]');
    expect(redacted.content).toBe('[REDACTED]');
    expect(String(redacted.note)).not.toContain('AIzaSy');
    expect(String(redacted.note)).not.toContain('gsk_AbCd');
  });
});
