import { z } from 'zod';

export const SubjectSchema = z.enum([
  'Physics',
  'Chemistry',
  'Mathematics',
  'Biology',
]);

export const DifficultySchema = z.enum([
  'Foundation',
  'Standard',
  'Challenge',
]);

export const LossReasonSchema = z.enum([
  'Concept Gap',
  'Calculation Error',
  'Misread Question',
  'Time Shortage',
  'Guess',
  'Conceptual Gap',
  'Calculation Slip',
  'Misread Prompt',
  'Formula Recall',
  'Time Pressure',
]);

export const ProviderSelectionSchema = z.enum([
  'auto',
  'gemini',
  'groq',
  'mock',
]);

export const GenerateFormatSchema = z.enum([
  'quiz',
  'flashcards',
  'study_note',
  'slide_deck',
  'infographic',
  'concept_story',
  'study_report',
]);

export const GroundingStatusSchema = z.enum([
  'grounded',
  'insufficient_source',
]);

export const ChunkReferenceSchema = z.object({
  chunkIndex: z.number().int().min(0),
  pageNumber: z.number().int().min(1).nullable(),
  excerpt: z.string().min(1).max(240),
});

export const generateStudyArtifactRequestSchema = z.object({
  sourceId: z.string().min(1).max(128),
  format: GenerateFormatSchema,
  exam: z.string().trim().min(2).max(100).optional(),
  subject: SubjectSchema.optional(),
  chapter: z.string().trim().min(1).max(120).optional(),
  topic: z.string().trim().min(2).max(120).optional(),
  language: z.string().trim().min(2).max(40).default('English'),
  difficulty: DifficultySchema.optional(),
  itemCount: z.number().int().min(1).max(6).optional(),
  questionCount: z.number().int().min(1).max(6).optional(),
  provider: ProviderSelectionSchema.optional(),
  allowFallback: z.boolean().optional(),
  save: z.boolean().optional(),
  chunkIndices: z.array(z.number().int().min(0)).max(12).optional(),
});

export const diagnoseMistakeRequestSchema = z.object({
  subject: SubjectSchema,
  topic: z.string().trim().min(1).max(120),
  questionPrompt: z.string().trim().min(5).max(2000),
  yourAnswer: z.string().trim().min(1).max(500),
  correctAnswer: z.string().trim().min(1).max(500),
  provider: ProviderSelectionSchema.optional(),
  allowFallback: z.boolean().optional(),
});

// --- Structured AI Output Schemas (strict JSON Schema compatible; avoid optional keys) ---

export const generatedQuizSchema = z.object({
  title: z.string().min(3).max(160),
  chapter: z.string().min(1).max(120),
  topic: z.string().min(2).max(120),
  description: z.string().min(5).max(500),
  estimatedMinutes: z.number().int().min(1).max(60),
  groundingStatus: GroundingStatusSchema,
  insufficientReason: z.string().max(400),
  chunkRefs: z.array(ChunkReferenceSchema).min(1),
  questions: z
    .array(
      z.object({
        prompt: z.string().min(10).max(1200),
        chapter: z.string().min(1).max(120),
        topic: z.string().min(2).max(120),
        difficulty: DifficultySchema,
        options: z
          .array(
            z.object({
              id: z.enum(['a', 'b', 'c', 'd']),
              label: z.enum(['A', 'B', 'C', 'D']),
              text: z.string().min(1).max(400),
            })
          )
          .length(4),
        correctOptionId: z.enum(['a', 'b', 'c', 'd']),
        explanation: z.string().min(10).max(1600),
        commonTrap: z.string().min(5).max(600),
        typicalLossReason: LossReasonSchema,
        sourceChunkIndex: z.number().int().min(0),
      })
    )
    .min(1)
    .max(6),
});

export const generatedFlashcardsSchema = z.object({
  title: z.string().min(3).max(160),
  chapter: z.string().min(1).max(120),
  topic: z.string().min(2).max(120),
  groundingStatus: GroundingStatusSchema,
  insufficientReason: z.string().max(400),
  chunkRefs: z.array(ChunkReferenceSchema).min(1),
  cards: z
    .array(
      z.object({
        topic: z.string().min(2).max(120),
        front: z.string().min(5).max(500),
        back: z.string().min(5).max(800),
        hint: z.string().max(300),
        formulaLatex: z.string().max(300),
        sourceChunkIndex: z.number().int().min(0),
      })
    )
    .min(1)
    .max(6),
});

export const generatedStudyNoteSchema = z.object({
  title: z.string().min(3).max(180),
  chapter: z.string().min(1).max(120),
  topic: z.string().min(2).max(120),
  summary: z.string().min(10).max(600),
  readTimeMinutes: z.number().int().min(1).max(30),
  groundingStatus: GroundingStatusSchema,
  insufficientReason: z.string().max(400),
  chunkRefs: z.array(ChunkReferenceSchema).min(1),
  definitions: z
    .array(
      z.object({
        term: z.string().min(2).max(100),
        definition: z.string().min(5).max(400),
      })
    )
    .min(1)
    .max(6),
  keyFormulas: z
    .array(
      z.object({
        label: z.string().min(2).max(100),
        latex: z.string().min(1).max(300),
      })
    )
    .min(1)
    .max(6),
  commonMistakes: z
    .array(
      z.object({
        mistake: z.string().min(5).max(300),
        correction: z.string().min(5).max(300),
      })
    )
    .min(1)
    .max(5),
  sections: z
    .array(
      z.object({
        title: z.string().min(2).max(140),
        body: z.string().min(15).max(1600),
        formulaLatex: z.string().max(300),
        trapWarning: z.string().min(5).max(500),
        sourceChunkIndex: z.number().int().min(0),
      })
    )
    .min(1)
    .max(6),
});

export const generatedSlideDeckSchema = z.object({
  title: z.string().min(3).max(180),
  chapter: z.string().min(1).max(120),
  topic: z.string().min(2).max(120),
  subtitle: z.string().min(5).max(300),
  estimatedMinutes: z.number().int().min(1).max(30),
  groundingStatus: GroundingStatusSchema,
  insufficientReason: z.string().max(400),
  chunkRefs: z.array(ChunkReferenceSchema).min(1),
  slides: z
    .array(
      z.object({
        heading: z.string().min(3).max(140),
        keyTakeaway: z.string().min(5).max(300),
        bulletPoints: z.array(z.string().min(3).max(300)).min(2).max(5),
        formulaLatex: z.string().max(300),
        mistakeWatchout: z.string().min(5).max(400),
        sourceChunkIndex: z.number().int().min(0),
      })
    )
    .min(1)
    .max(6),
});

export const generatedInfographicSchema = z.object({
  title: z.string().min(3).max(180),
  chapter: z.string().min(1).max(120),
  topic: z.string().min(2).max(120),
  subtitle: z.string().min(5).max(300),
  layoutType: z.enum(['comparison', 'decision-flow', 'error-matrix']),
  callout: z.string().min(5).max(400),
  leftColumnTitle: z.string().min(2).max(100),
  rightColumnTitle: z.string().min(2).max(100),
  groundingStatus: GroundingStatusSchema,
  insufficientReason: z.string().max(400),
  chunkRefs: z.array(ChunkReferenceSchema).min(1),
  nodes: z
    .array(
      z.object({
        title: z.string().min(2).max(120),
        metric: z.string().min(1).max(80),
        detail: z.string().min(5).max(400),
        formulaLatex: z.string().max(300),
        tone: z.enum(['terracotta', 'teal', 'cobalt', 'amber']),
      })
    )
    .min(2)
    .max(6),
  relationships: z
    .array(
      z.object({
        fromTitle: z.string().min(2).max(120),
        toTitle: z.string().min(2).max(120),
        label: z.string().min(2).max(120),
      })
    )
    .min(1)
    .max(6),
  comparisonRows: z
    .array(
      z.object({
        criterion: z.string().min(2).max(100),
        leftValue: z.string().min(2).max(250),
        rightValue: z.string().min(2).max(250),
      })
    )
    .min(1)
    .max(6),
});

export const generatedConceptStorySchema = z.object({
  title: z.string().min(3).max(180),
  chapter: z.string().min(1).max(120),
  topic: z.string().min(2).max(120),
  hook: z.string().min(10).max(350),
  readMinutes: z.number().int().min(1).max(20),
  groundingStatus: GroundingStatusSchema,
  insufficientReason: z.string().max(400),
  chunkRefs: z.array(ChunkReferenceSchema).min(1),
  chapters: z
    .array(
      z.object({
        stage: z.enum(['Intuition', 'Formal Rule', 'Exam Twist', 'Takeaway']),
        title: z.string().min(3).max(140),
        visualCue: z.enum(['compass', 'scale', 'zap', 'shield', 'target']),
        caption: z.string().min(5).max(240),
        mnemonic: z.string().min(3).max(240),
        narrative: z.string().min(15).max(1000),
        mathHighlight: z.string().max(300),
        trapCheck: z.string().min(5).max(400),
      })
    )
    .min(1)
    .max(6),
});

export const generatedStudyReportSchema = z.object({
  title: z.string().min(3).max(180),
  exam: z.string().min(2).max(100),
  chapter: z.string().min(1).max(120),
  topic: z.string().min(2).max(120),
  summary: z.string().min(10).max(700),
  groundingStatus: GroundingStatusSchema,
  insufficientReason: z.string().max(400),
  chunkRefs: z.array(ChunkReferenceSchema).min(1),
  keyTopics: z
    .array(
      z.object({
        topic: z.string().min(2).max(120),
        importance: z.enum(['Core', 'High-Yield', 'Supporting']),
        summary: z.string().min(10).max(400),
      })
    )
    .min(1)
    .max(6),
  prerequisites: z.array(z.string().min(2).max(200)).min(1).max(6),
  revisionPriorities: z
    .array(
      z.object({
        priorityRank: z.number().int().min(1).max(6),
        topic: z.string().min(2).max(120),
        reason: z.string().min(5).max(350),
        recommendedMinutes: z.number().int().min(5).max(180),
      })
    )
    .min(1)
    .max(6),
});

export const mistakeDiagnosisOutputSchema = z.object({
  lossReason: LossReasonSchema,
  diagnosisNote: z.string().min(10).max(600),
  fixRule: z.string().min(10).max(400),
});

export type GenerateFormat = z.infer<typeof GenerateFormatSchema>;
export type ProviderSelection = z.infer<typeof ProviderSelectionSchema>;
