import { randomUUID } from 'node:crypto';
import { Router, type RequestHandler } from 'express';
import type { ZodType } from 'zod';
import type { AIRouter } from '../ai/aiRouter.js';
import {
  SYSTEM_SECURITY_BOUNDARY,
  buildMistakeDiagnosisPrompt,
  buildStudyGenerationPrompt,
} from '../ai/promptBuilder.js';
import {
  diagnoseMistakeRequestSchema,
  generateStudyArtifactRequestSchema,
  generatedConceptStorySchema,
  generatedFlashcardsSchema,
  generatedInfographicSchema,
  generatedQuizSchema,
  generatedSlideDeckSchema,
  generatedStudyNoteSchema,
  mistakeDiagnosisOutputSchema,
  type GenerateFormat,
} from '../ai/schemas.js';
import type { StudyRepository } from '../persistence/types.js';
import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

const FORMAT_SCHEMA_MAP: Record<GenerateFormat, ZodType<unknown>> = {
  quiz: generatedQuizSchema,
  flashcards: generatedFlashcardsSchema,
  study_note: generatedStudyNoteSchema,
  slide_deck: generatedSlideDeckSchema,
  infographic: generatedInfographicSchema,
  concept_story: generatedConceptStorySchema,
};

const SOURCE_HEAVY_FORMATS = new Set<GenerateFormat>([
  'quiz',
  'study_note',
  'slide_deck',
  'infographic',
  'concept_story',
]);

export function createAIRouter(
  aiRouter: AIRouter,
  repository: StudyRepository,
  aiLimiter: RequestHandler
): Router {
  const router = Router();

  router.post('/generate', aiLimiter, async (req, res) => {
    const input = generateStudyArtifactRequestSchema.parse(req.body ?? {});
    const found = await repository.getSourceWithChunks(req.auth!, input.sourceId);

    if (!found) {
      throw new AppError(404, 'SOURCE_NOT_FOUND', 'Study source not found.');
    }

    const selectedChunks =
      input.chunkIndices && input.chunkIndices.length > 0
        ? found.chunks.filter((c) => input.chunkIndices!.includes(c.chunkIndex))
        : found.chunks;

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

    const subject = input.subject ?? found.source.subject;
    const topic =
      input.topic || found.source.topics[0] || found.source.title;
    const difficulty = input.difficulty ?? 'Standard';
    const questionCount = input.questionCount ?? 3;

    const userPrompt = buildStudyGenerationPrompt({
      format: input.format,
      sourceTitle: found.source.title,
      subject,
      topic,
      difficulty,
      questionCount,
      chunks: usableChunks,
    });

    const isSourceHeavy =
      SOURCE_HEAVY_FORMATS.has(input.format) || usableChunks.length > 2;

    const routed = await aiRouter.execute({
      taskKind: isSourceHeavy ? 'source-heavy' : 'fast',
      preferredProvider: input.provider,
      allowFallback: input.allowFallback,
      schemaName: `exammastery_${input.format}`,
      schema: FORMAT_SCHEMA_MAP[input.format],
      systemPrompt: SYSTEM_SECURITY_BOUNDARY,
      userPrompt,
      mockContext: {
        kind: 'generate',
        format: input.format,
        sourceTitle: found.source.title,
        subject,
        topic,
        difficulty,
        questionCount,
        chunks: usableChunks,
      },
    });

    logger.info('ai.generated', {
      userId: req.auth!.userId,
      sourceId: found.source.id,
      format: input.format,
      providerUsed: routed.providerUsed,
      modelId: routed.modelId,
      fallbackUsed: routed.fallbackUsed,
      chunkCount: usableChunks.length,
    });

    if (input.format === 'quiz') {
      const quizData = generatedQuizSchema.parse(routed.data);
      const savedQuiz = await repository.saveQuiz(req.auth!, {
        sourceId: found.source.id,
        title: quizData.title,
        subject,
        topic: quizData.topic,
        description: quizData.description,
        difficulty,
        estimatedMinutes: quizData.estimatedMinutes,
        provider: routed.providerUsed,
        modelId: routed.modelId,
        chunkRefs: quizData.chunkRefs,
        questions: quizData.questions.map((q) => ({
          id: `q-${randomUUID().slice(0, 8)}`,
          sourceId: found.source.id,
          subject,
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

      res.status(201).json({
        format: 'quiz',
        item: savedQuiz,
        meta: {
          providerUsed: routed.providerUsed,
          modelId: routed.modelId,
          fallbackUsed: routed.fallbackUsed,
          attempts: routed.attempts,
          chunkRefs: quizData.chunkRefs,
        },
      });
      return;
    }

    const payloadRecord = routed.data as Record<string, unknown>;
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

    const savedContent = await repository.saveGeneratedContent(req.auth!, {
      sourceId: found.source.id,
      contentType: input.format,
      subject,
      topic:
        typeof payloadRecord.topic === 'string' ? payloadRecord.topic : topic,
      title,
      provider: routed.providerUsed,
      modelId: routed.modelId,
      chunkRefs,
      payload: payloadRecord,
    });

    res.status(201).json({
      format: input.format,
      item: savedContent,
      meta: {
        providerUsed: routed.providerUsed,
        modelId: routed.modelId,
        fallbackUsed: routed.fallbackUsed,
        attempts: routed.attempts,
        chunkRefs,
      },
    });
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

  return router;
}
