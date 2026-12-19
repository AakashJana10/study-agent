import { randomUUID } from 'node:crypto';
import { Router, type RequestHandler } from 'express';
import { z, type ZodType } from 'zod';
import type { AIRouter } from '../ai/aiRouter.js';
import {
  SYSTEM_SECURITY_BOUNDARY,
  buildMistakeDiagnosisPrompt,
  buildStudyGenerationPrompt,
  selectRelevantChunks,
} from '../ai/promptBuilder.js';
import {
  DifficultySchema,
  GenerateFormatSchema,
  SubjectSchema,
  diagnoseMistakeRequestSchema,
  generateStudyArtifactRequestSchema,
  generatedConceptStorySchema,
  generatedFlashcardsSchema,
  generatedInfographicSchema,
  generatedQuizSchema,
  generatedSlideDeckSchema,
  generatedStudyNoteSchema,
  generatedStudyReportSchema,
  mistakeDiagnosisOutputSchema,
  type GenerateFormat,
} from '../ai/schemas.js';
import type { StudyRepository } from '../persistence/types.js';
import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { sanitizeGeneratedPayload } from '../utils/sanitize.js';

const FORMAT_SCHEMA_MAP: Record<GenerateFormat, ZodType<unknown>> = {
  quiz: generatedQuizSchema,
  flashcards: generatedFlashcardsSchema,
  study_note: generatedStudyNoteSchema,
  slide_deck: generatedSlideDeckSchema,
  infographic: generatedInfographicSchema,
  concept_story: generatedConceptStorySchema,
  study_report: generatedStudyReportSchema,
};

const SOURCE_HEAVY_FORMATS = new Set<GenerateFormat>([
  'quiz',
  'study_note',
  'slide_deck',
  'infographic',
  'concept_story',
  'study_report',
]);

const saveStudioDraftSchema = z.object({
  sourceId: z.string().min(1).max(128).nullable().optional(),
  format: GenerateFormatSchema,
  subject: SubjectSchema,
  difficulty: DifficultySchema.default('Standard'),
  provider: z.enum(['gemini', 'groq', 'mock', 'demo']).default('mock'),
  modelId: z.string().min(1).max(120).default('exammastery-mock-v1'),
  payload: z.record(z.unknown()),
});

const performanceSummaryRequestSchema = z.object({
  totalAttempts: z.number().int().min(0).max(5000),
  accuracyPct: z.number().min(0).max(100),
  openMistakes: z.number().int().min(0).max(5000),
  resolvedMistakes: z.number().int().min(0).max(5000),
  topWeakChapter: z.string().trim().max(120).optional(),
  topLossReason: z.string().trim().max(80).optional(),
  provider: z.enum(['auto', 'gemini', 'groq', 'mock']).optional(),
});

const performanceSummaryOutputSchema = z.object({
  summary: z.string().min(10).max(600),
  coachingTip: z.string().min(10).max(350),
});

export function createAIRouter(
  aiRouter: AIRouter,
  repository: StudyRepository,
  aiLimiter: RequestHandler
): Router {
  const router = Router();

  router.post('/generate', aiLimiter, async (req, res) => {
    const reqAbort = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) {
        reqAbort.abort();
      }
    });

    const input = generateStudyArtifactRequestSchema.parse(req.body ?? {});
    const found = await repository.getSourceWithChunks(req.auth!, input.sourceId);

    if (!found) {
      throw new AppError(404, 'SOURCE_NOT_FOUND', 'Study source not found.');
    }

    const subject = input.subject ?? found.source.subject;
    const chapter =
      input.chapter || input.topic || found.source.topics[0] || found.source.title;
    const topic = input.topic || chapter;
    const exam = input.exam || 'STEM Entrance & Mastery Prep';
    const language = input.language || 'English';
    const difficulty = input.difficulty ?? 'Standard';
    const itemCount = input.itemCount ?? input.questionCount ?? 3;

    const selectedChunks =
      input.chunkIndices && input.chunkIndices.length > 0
        ? found.chunks.filter((c) => input.chunkIndices!.includes(c.chunkIndex))
        : selectRelevantChunks(found.chunks, { subject, chapter, topic });

    const usableChunks =
      selectedChunks.length > 0
        ? selectedChunks
        : [
            {
              id: 'summary-fallback',
              userId: req.auth!.userId,
              sourceId: found.source.id,
              chunkIndex: 0,
              pageNumber: null,
              charStart: 0,
              charEnd: found.source.summary.length,
              content: found.source.summary || found.source.title,
            },
          ];

    const userPrompt = buildStudyGenerationPrompt({
      format: input.format,
      sourceTitle: found.source.title,
      exam,
      subject,
      chapter,
      topic,
      language,
      difficulty,
      itemCount,
      chunks: usableChunks,
    });

    const isSourceHeavy =
      SOURCE_HEAVY_FORMATS.has(input.format) || usableChunks.length > 2;

    const routed = await aiRouter.execute({
      taskKind: isSourceHeavy ? 'source-heavy' : 'fast',
      preferredProvider: input.provider,
      allowFallback: input.allowFallback,
      abortSignal: reqAbort.signal,
      schemaName: `exammastery_${input.format}`,
      schema: FORMAT_SCHEMA_MAP[input.format],
      systemPrompt: SYSTEM_SECURITY_BOUNDARY,
      userPrompt,
      mockContext: {
        kind: 'generate',
        format: input.format,
        sourceTitle: found.source.title,
        exam,
        subject,
        chapter,
        topic,
        language,
        difficulty,
        itemCount,
        questionCount: itemCount,
        chunks: usableChunks,
      },
    });

    if (reqAbort.signal.aborted) {
      return;
    }

    const payloadRecord = routed.data as Record<string, unknown>;
    const groundingStatus =
      payloadRecord.groundingStatus === 'insufficient_source'
        ? 'insufficient_source'
        : 'grounded';
    const insufficientReason =
      typeof payloadRecord.insufficientReason === 'string'
        ? payloadRecord.insufficientReason
        : '';

    logger.info('ai.generated', {
      userId: req.auth!.userId,
      sourceId: found.source.id,
      format: input.format,
      providerUsed: routed.providerUsed,
      modelId: routed.modelId,
      fallbackUsed: routed.fallbackUsed,
      chunkCount: usableChunks.length,
      groundingStatus,
      saved: input.save !== false,
    });

    if (input.format === 'quiz') {
      const quizData = generatedQuizSchema.parse(routed.data);
      const draftQuiz = {
        sourceId: found.source.id,
        title: quizData.title,
        subject,
        chapter: quizData.chapter,
        topic: quizData.topic,
        description: quizData.description,
        difficulty,
        estimatedMinutes: quizData.estimatedMinutes,
        provider: routed.providerUsed,
        modelId: routed.modelId,
        chunkRefs: quizData.chunkRefs,
        groundingStatus: quizData.groundingStatus,
        insufficientReason: quizData.insufficientReason,
        questions: quizData.questions.map((q) => ({
          id: `q-${randomUUID().slice(0, 8)}`,
          sourceId: found.source.id,
          subject,
          chapter: q.chapter,
          topic: q.topic,
          difficulty: q.difficulty,
          prompt: q.prompt,
          options: q.options,
          correctOptionId: q.correctOptionId,
          explanation: q.explanation,
          commonTrap: q.commonTrap,
          typicalLossReason: q.typicalLossReason,
          marks: 4,
          negativeMarks: 1,
          estimatedSeconds: 60,
          sourceChunkIndex: q.sourceChunkIndex,
          isDemo: false,
        })),
      };

      const meta = {
        providerUsed: routed.providerUsed,
        modelId: routed.modelId,
        fallbackUsed: routed.fallbackUsed,
        attempts: routed.attempts,
        chunkRefs: quizData.chunkRefs,
        groundingStatus: quizData.groundingStatus,
        insufficientReason: quizData.insufficientReason,
      };

      if (input.save === false) {
        res.status(200).json({ format: 'quiz', draft: draftQuiz, meta });
        return;
      }

      const savedQuiz = await repository.saveQuiz(req.auth!, draftQuiz);
      res.status(201).json({ format: 'quiz', item: savedQuiz, meta });
      return;
    }

    const chunkRefs = Array.isArray(payloadRecord.chunkRefs)
      ? (payloadRecord.chunkRefs as {
          chunkIndex: number;
          pageNumber: number | null;
          excerpt: string;
        }[])
      : [];
    const title =
      typeof payloadRecord.title === 'string'
        ? payloadRecord.title
        : `${topic} (${input.format})`;

    const draftContent = {
      sourceId: found.source.id,
      contentType: input.format,
      subject,
      topic: typeof payloadRecord.topic === 'string' ? payloadRecord.topic : topic,
      title,
      provider: routed.providerUsed,
      modelId: routed.modelId,
      chunkRefs,
      payload: payloadRecord,
    };

    const meta = {
      providerUsed: routed.providerUsed,
      modelId: routed.modelId,
      fallbackUsed: routed.fallbackUsed,
      attempts: routed.attempts,
      chunkRefs,
      groundingStatus,
      insufficientReason,
    };

    if (input.save === false) {
      res.status(200).json({ format: input.format, draft: draftContent, meta });
      return;
    }

    const savedContent = await repository.saveGeneratedContent(req.auth!, draftContent);
    res.status(201).json({ format: input.format, item: savedContent, meta });
  });

  router.post('/save', async (req, res) => {
    const input = saveStudioDraftSchema.parse(req.body ?? {});
    if (input.sourceId) {
      const ownedSource = await repository.getSourceWithChunks(
        req.auth!,
        input.sourceId
      );
      if (!ownedSource) {
        throw new AppError(404, 'SOURCE_NOT_FOUND', 'Study source not found.');
      }
    }
    const sanitizedPayload = sanitizeGeneratedPayload(input.payload);

    if (input.format === 'quiz') {
      const parsedQuiz = generatedQuizSchema.parse(sanitizedPayload);
      const sourceId = input.sourceId ?? null;
      const savedQuiz = await repository.saveQuiz(req.auth!, {
        sourceId,
        title: parsedQuiz.title,
        subject: input.subject,
        chapter: parsedQuiz.chapter,
        topic: parsedQuiz.topic,
        description: parsedQuiz.description,
        difficulty: input.difficulty,
        estimatedMinutes: parsedQuiz.estimatedMinutes,
        provider: input.provider,
        modelId: input.modelId,
        chunkRefs: parsedQuiz.chunkRefs,
        questions: parsedQuiz.questions.map((q) => ({
          id: `q-${randomUUID().slice(0, 8)}`,
          sourceId,
          subject: input.subject,
          chapter: q.chapter,
          topic: q.topic,
          difficulty: q.difficulty,
          prompt: q.prompt,
          options: q.options,
          correctOptionId: q.correctOptionId,
          explanation: q.explanation,
          commonTrap: q.commonTrap,
          typicalLossReason: q.typicalLossReason,
          marks: 4,
          negativeMarks: 1,
          estimatedSeconds: 60,
          sourceChunkIndex: q.sourceChunkIndex,
          isDemo: false,
        })),
      });
      res.status(201).json({ format: 'quiz', item: savedQuiz });
      return;
    }

    const validatedPayload = FORMAT_SCHEMA_MAP[input.format].parse(
      sanitizedPayload
    ) as Record<string, unknown>;
    const chunkRefs = Array.isArray(validatedPayload.chunkRefs)
      ? (validatedPayload.chunkRefs as {
          chunkIndex: number;
          pageNumber: number | null;
          excerpt: string;
        }[])
      : [];
    const savedContent = await repository.saveGeneratedContent(req.auth!, {
      sourceId: input.sourceId ?? null,
      contentType: input.format,
      subject: input.subject,
      topic:
        typeof validatedPayload.topic === 'string'
          ? validatedPayload.topic
          : 'Study Synthesis',
      title:
        typeof validatedPayload.title === 'string'
          ? validatedPayload.title
          : 'Generated Study Content',
      provider: input.provider,
      modelId: input.modelId,
      chunkRefs,
      payload: validatedPayload,
    });
    res.status(201).json({ format: input.format, item: savedContent });
  });

  router.post('/diagnose-mistake', aiLimiter, async (req, res) => {
    const input = diagnoseMistakeRequestSchema.parse(req.body ?? {});
    const routed = await aiRouter.execute({
      taskKind: 'fast',
      preferredProvider: input.provider,
      allowFallback: input.allowFallback,
      schemaName: 'exammastery_mistake_diagnosis',
      schema: mistakeDiagnosisOutputSchema,
      systemPrompt: SYSTEM_SECURITY_BOUNDARY,
      userPrompt: buildMistakeDiagnosisPrompt(input),
      mockContext: {
        kind: 'diagnose',
        subject: input.subject,
        topic: input.topic,
        yourAnswer: input.yourAnswer,
        correctAnswer: input.correctAnswer,
      },
    });

    res.json({
      diagnosis: routed.data,
      meta: {
        providerUsed: routed.providerUsed,
        modelId: routed.modelId,
        fallbackUsed: routed.fallbackUsed,
      },
    });
  });

  router.post('/performance-summary', aiLimiter, async (req, res) => {
    const input = performanceSummaryRequestSchema.parse(req.body ?? {});
    const prompt = [
      'Write a concise, grounded 2-sentence reflection and 1 coaching tip using ONLY the code-calculated student statistics below.',
      'Do NOT invent or modify any numbers.',
      `Attempts: ${input.totalAttempts}, Accuracy: ${input.accuracyPct}%, Open Mistakes: ${input.openMistakes}, Resolved Mistakes: ${input.resolvedMistakes}, Weakest Chapter: ${input.topWeakChapter || 'N/A'}, Top Mistake Tag: ${input.topLossReason || 'N/A'}.`,
    ].join('\n');

    const routed = await aiRouter.execute({
      taskKind: 'fast',
      preferredProvider: input.provider,
      allowFallback: true,
      schemaName: 'exammastery_performance_summary',
      schema: performanceSummaryOutputSchema,
      systemPrompt: SYSTEM_SECURITY_BOUNDARY,
      userPrompt: prompt,
      mockContext: {
        kind: 'performance_summary',
        accuracyPct: input.accuracyPct,
        openMistakes: input.openMistakes,
        topWeakChapter: input.topWeakChapter,
      },
    });

    res.json({
      result: routed.data,
      meta: {
        providerUsed: routed.providerUsed,
        modelId: routed.modelId,
        fallbackUsed: routed.fallbackUsed,
      },
    });
  });

  return router;
}
