import { Router } from 'express';
import { z } from 'zod';
import { LossReasonSchema, SubjectSchema } from '../ai/schemas.js';
import type { StudyRepository } from '../persistence/types.js';
import { AppError } from '../utils/errors.js';
import { sanitizeGeneratedPayload, sanitizeText } from '../utils/sanitize.js';

const createAttemptSchema = z.object({
  quizId: z.string().nullable().optional(),
  title: z.string().trim().min(2).max(200),
  mode: z.enum(['practice', 'mock']),
  subject: z.union([SubjectSchema, z.literal('Mixed')]),
  startedAt: z.string().min(4).max(64),
  completedAt: z.string().min(4).max(64),
  durationSeconds: z.number().int().min(0).max(86400),
  totalMarks: z.number().min(0).max(1000),
  scoredMarks: z.number().min(-500).max(1000),
  correctCount: z.number().int().min(0).max(500),
  incorrectCount: z.number().int().min(0).max(500),
  unansweredCount: z.number().int().min(0).max(500),
  questionResults: z
    .array(
      z.object({
        questionId: z.string().min(1).max(128),
        selectedOptionId: z.string().nullable(),
        isCorrect: z.boolean(),
        timeSpentSeconds: z.number().int().min(0).max(3600),
        marksAwarded: z.number().min(-20).max(20),
        confidence: z.enum(['Confident', 'Guessing']).optional(),
        lossReason: LossReasonSchema.optional(),
      })
    )
    .max(200),
});

const createMistakeSchema = z.object({
  attemptId: z.string().nullable().optional(),
  sourceId: z.string().nullable().optional(),
  questionId: z.string().min(1).max(128),
  subject: SubjectSchema,
  topic: z.string().trim().min(1).max(120),
  questionPrompt: z.string().trim().min(2).max(1200),
  yourAnswer: z.string().trim().min(1).max(400),
  correctAnswer: z.string().trim().min(1).max(400),
  lossReason: LossReasonSchema,
  diagnosisNote: z.string().trim().min(1).max(800),
  fixRule: z.string().trim().min(1).max(500),
  status: z.enum(['Needs Review', 'Improving', 'Resolved']).default('Needs Review'),
});

const updateMistakeSchema = z.object({
  status: z.enum(['Needs Review', 'Improving', 'Resolved']).optional(),
  lossReason: LossReasonSchema.optional(),
  diagnosisNote: z.string().trim().min(1).max(800).optional(),
});

const createScheduleSchema = z.object({
  mistakeId: z.string().nullable().optional(),
  targetType: z.enum(['mistake', 'flashcard', 'study_note', 'quiz']),
  targetRefId: z.string().min(1).max(128),
  intervalDays: z.number().int().min(1).max(90).default(1),
});

const updateGeneratedContentSchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  topic: z.string().trim().min(2).max(120).optional(),
  payload: z.record(z.unknown()).optional(),
});

const updateQuizSchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  topic: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).optional(),
  questions: z
    .array(
      z.object({
        id: z.string().min(1).max(128),
        sourceId: z.string().nullable(),
        subject: SubjectSchema,
        chapter: z.string().max(120).optional(),
        topic: z.string().min(1).max(120),
        difficulty: z.enum(['Foundation', 'Standard', 'Challenge']),
        prompt: z.string().min(5).max(1200),
        options: z
          .array(
            z.object({
              id: z.string().min(1).max(10),
              label: z.string().min(1).max(10),
              text: z.string().min(1).max(400),
            })
          )
          .length(4),
        correctOptionId: z.string().min(1).max(10),
        explanation: z.string().min(5).max(1600),
        commonTrap: z.string().min(1).max(600),
        typicalLossReason: LossReasonSchema,
        marks: z.number().min(1).max(20),
        negativeMarks: z.number().min(0).max(10),
        estimatedSeconds: z.number().int().min(10).max(600),
        sourceChunkIndex: z.number().int().min(0).optional(),
        isDemo: z.boolean(),
      })
    )
    .min(1)
    .max(8)
    .optional(),
});

export function createStudyRouter(repository: StudyRepository): Router {
  const router = Router();

  router.get('/workspace', async (req, res) => {
    const user = req.auth!;
    const [
      sources,
      generatedContent,
      quizzes,
      attempts,
      mistakes,
      revisionSchedules,
    ] = await Promise.all([
      repository.listSources(user),
      repository.listGeneratedContent(user),
      repository.listQuizzes(user),
      repository.listAttempts(user),
      repository.listMistakes(user),
      repository.listRevisionSchedules(user),
    ]);

    res.json({
      sources,
      generatedContent,
      quizzes,
      attempts,
      mistakes,
      revisionSchedules,
    });
  });

  router.get('/quizzes', async (req, res) => {
    const quizzes = await repository.listQuizzes(req.auth!);
    res.json({ quizzes });
  });

  router.patch('/quizzes/:id', async (req, res) => {
    const parsed = updateQuizSchema.parse(req.body ?? {});
    const updated = await repository.updateQuiz(
      req.auth!,
      String(req.params.id),
      {
        title: parsed.title !== undefined ? sanitizeText(parsed.title) : undefined,
        topic: parsed.topic !== undefined ? sanitizeText(parsed.topic) : undefined,
        description:
          parsed.description !== undefined
            ? sanitizeText(parsed.description)
            : undefined,
        questions:
          parsed.questions !== undefined
            ? sanitizeGeneratedPayload(parsed.questions)
            : undefined,
      }
    );
    if (!updated) {
      throw new AppError(404, 'QUIZ_NOT_FOUND', 'Quiz not found.');
    }
    res.json({ quiz: updated });
  });

  router.delete('/quizzes/:id', async (req, res) => {
    const removed = await repository.deleteQuiz(req.auth!, String(req.params.id));
    if (!removed) {
      throw new AppError(404, 'QUIZ_NOT_FOUND', 'Quiz not found.');
    }
    res.status(204).send();
  });

  router.get('/generated-content', async (req, res) => {
    const items = await repository.listGeneratedContent(req.auth!);
    res.json({ items });
  });

  router.patch('/generated-content/:id', async (req, res) => {
    const parsed = updateGeneratedContentSchema.parse(req.body ?? {});
    const updated = await repository.updateGeneratedContent(
      req.auth!,
      String(req.params.id),
      {
        title: parsed.title !== undefined ? sanitizeText(parsed.title) : undefined,
        topic: parsed.topic !== undefined ? sanitizeText(parsed.topic) : undefined,
        payload:
          parsed.payload !== undefined
            ? sanitizeGeneratedPayload(parsed.payload)
            : undefined,
      }
    );
    if (!updated) {
      throw new AppError(404, 'CONTENT_NOT_FOUND', 'Generated study item not found.');
    }
    res.json({ item: updated });
  });

  router.delete('/generated-content/:id', async (req, res) => {
    const removed = await repository.deleteGeneratedContent(
      req.auth!,
      String(req.params.id)
    );
    if (!removed) {
      throw new AppError(404, 'CONTENT_NOT_FOUND', 'Generated study item not found.');
    }
    res.status(204).send();
  });

  router.get('/attempts', async (req, res) => {
    const attempts = await repository.listAttempts(req.auth!);
    res.json({ attempts });
  });

  router.post('/attempts', async (req, res) => {
    const parsed = createAttemptSchema.parse(req.body ?? {});
    const created = await repository.createAttempt(req.auth!, {
      quizId: parsed.quizId ?? null,
      title: sanitizeText(parsed.title),
      mode: parsed.mode,
      subject: parsed.subject,
      startedAt: parsed.startedAt,
      completedAt: parsed.completedAt,
      durationSeconds: parsed.durationSeconds,
      totalMarks: parsed.totalMarks,
      scoredMarks: parsed.scoredMarks,
      correctCount: parsed.correctCount,
      incorrectCount: parsed.incorrectCount,
      unansweredCount: parsed.unansweredCount,
      questionResults: parsed.questionResults,
    });
    res.status(201).json({ attempt: created });
  });

  router.get('/mistakes', async (req, res) => {
    const mistakes = await repository.listMistakes(req.auth!);
    res.json({ mistakes });
  });

  router.post('/mistakes', async (req, res) => {
    const parsed = createMistakeSchema.parse(req.body ?? {});
    const created = await repository.createMistake(req.auth!, {
      attemptId: parsed.attemptId ?? null,
      sourceId: parsed.sourceId ?? null,
      questionId: parsed.questionId,
      subject: parsed.subject,
      topic: sanitizeText(parsed.topic),
      questionPrompt: sanitizeText(parsed.questionPrompt),
      yourAnswer: sanitizeText(parsed.yourAnswer),
      correctAnswer: sanitizeText(parsed.correctAnswer),
      lossReason: parsed.lossReason,
      diagnosisNote: sanitizeText(parsed.diagnosisNote),
      fixRule: sanitizeText(parsed.fixRule),
      status: parsed.status,
    });
    res.status(201).json({ mistake: created });
  });

  router.patch('/mistakes/:id', async (req, res) => {
    const parsed = updateMistakeSchema.parse(req.body ?? {});
    const updated = await repository.updateMistake(
      req.auth!,
      String(req.params.id),
      {
        status: parsed.status,
        lossReason: parsed.lossReason,
        diagnosisNote:
          parsed.diagnosisNote !== undefined
            ? sanitizeText(parsed.diagnosisNote)
            : undefined,
      }
    );
    if (!updated) {
      throw new AppError(404, 'MISTAKE_NOT_FOUND', 'Mistake entry not found.');
    }
    res.json({ mistake: updated });
  });

  router.get('/revision-schedules', async (req, res) => {
    const schedules = await repository.listRevisionSchedules(req.auth!);
    res.json({ schedules });
  });

  router.post('/revision-schedules', async (req, res) => {
    const parsed = createScheduleSchema.parse(req.body ?? {});
    const dueAt = new Date(
      Date.now() + parsed.intervalDays * 24 * 60 * 60 * 1000
    ).toISOString();
    const created = await repository.createRevisionSchedule(req.auth!, {
      mistakeId: parsed.mistakeId ?? null,
      targetType: parsed.targetType,
      targetRefId: parsed.targetRefId,
      intervalDays: parsed.intervalDays,
      easeFactor: 2.5,
      dueAt,
      lastReviewedAt: null,
      completed: false,
    });
    res.status(201).json({ schedule: created });
  });

  router.post('/revision-schedules/:id/complete', async (req, res) => {
    const updated = await repository.completeRevisionSchedule(
      req.auth!,
      String(req.params.id)
    );
    if (!updated) {
      throw new AppError(
        404,
        'SCHEDULE_NOT_FOUND',
        'Revision schedule entry not found.'
      );
    }
    res.json({ schedule: updated });
  });

  return router;
}
