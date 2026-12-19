import type { AIProviderName } from '../config/env.js';
import type { ExtractedChunkInput } from '../services/extraction.js';

export type SubjectName = 'Physics' | 'Chemistry' | 'Mathematics' | 'Biology';
export type DifficultyName = 'Foundation' | 'Standard' | 'Challenge';
export type LossReasonName =
  | 'Concept Gap'
  | 'Calculation Error'
  | 'Misread Question'
  | 'Time Shortage'
  | 'Guess'
  | 'Conceptual Gap'
  | 'Calculation Slip'
  | 'Misread Prompt'
  | 'Formula Recall'
  | 'Time Pressure';

export interface StoredSource {
  id: string;
  userId: string;
  title: string;
  kind: 'pdf' | 'txt' | 'markdown' | 'notes' | 'question-bank' | 'syllabus';
  subject: SubjectName;
  topics: string[];
  summary: string;
  mimeType: string | null;
  fileSizeBytes: number | null;
  storagePath: string | null;
  extractedTextLength: number;
  pageCount: number | null;
  chunkCount: number;
  selected: boolean;
  createdAt: string;
  isDemo: boolean;
}

export interface StoredChunk {
  id: string;
  userId: string;
  sourceId: string;
  chunkIndex: number;
  pageNumber: number | null;
  charStart: number;
  charEnd: number;
  content: string;
}

export interface ChunkRef {
  chunkIndex: number;
  pageNumber: number | null;
  excerpt: string;
}

export interface StoredGeneratedContent {
  id: string;
  userId: string;
  sourceId: string | null;
  contentType:
    | 'flashcards'
    | 'slide_deck'
    | 'study_note'
    | 'infographic'
    | 'concept_story'
    | 'study_report';
  subject: SubjectName;
  topic: string;
  title: string;
  provider: AIProviderName | 'demo';
  modelId: string;
  chunkRefs: ChunkRef[];
  payload: Record<string, unknown>;
  createdAt: string;
  isDemo: boolean;
}

export interface StoredQuizQuestion {
  id: string;
  sourceId: string | null;
  subject: SubjectName;
  chapter?: string;
  topic: string;
  difficulty: DifficultyName;
  prompt: string;
  options: { id: string; label: string; text: string }[];
  correctOptionId: string;
  explanation: string;
  commonTrap: string;
  typicalLossReason: LossReasonName;
  marks: number;
  negativeMarks: number;
  estimatedSeconds: number;
  sourceChunkIndex?: number;
  isDemo: boolean;
}

export interface StoredQuiz {
  id: string;
  userId: string;
  sourceId: string | null;
  title: string;
  subject: SubjectName;
  chapter?: string;
  topic: string;
  description: string;
  difficulty: DifficultyName;
  estimatedMinutes: number;
  provider: AIProviderName | 'demo';
  modelId: string;
  chunkRefs: ChunkRef[];
  questions: StoredQuizQuestion[];
  createdAt: string;
  isDemo: boolean;
}

export interface StoredQuestionResponse {
  id?: string;
  questionId: string;
  selectedOptionId: string | null;
  isCorrect: boolean;
  timeSpentSeconds: number;
  marksAwarded: number;
  confidence?: 'Confident' | 'Guessing';
  lossReason?: LossReasonName;
}

export interface StoredTestAttempt {
  id: string;
  userId: string;
  quizId: string | null;
  title: string;
  mode: 'practice' | 'mock';
  subject: SubjectName | 'Mixed';
  startedAt: string;
  completedAt: string;
  durationSeconds: number;
  totalMarks: number;
  scoredMarks: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  questionResults: StoredQuestionResponse[];
  createdAt: string;
  isDemo: boolean;
}

export interface StoredMistake {
  id: string;
  userId: string;
  attemptId: string | null;
  sourceId: string | null;
  questionId: string;
  subject: SubjectName;
  topic: string;
  questionPrompt: string;
  yourAnswer: string;
  correctAnswer: string;
  lossReason: LossReasonName;
  diagnosisNote: string;
  fixRule: string;
  status: 'Needs Review' | 'Improving' | 'Resolved';
  reviewCount: number;
  loggedAt: string;
  isDemo: boolean;
}

export interface StoredRevisionSchedule {
  id: string;
  userId: string;
  mistakeId: string | null;
  targetType: 'mistake' | 'flashcard' | 'study_note' | 'quiz';
  targetRefId: string;
  intervalDays: number;
  easeFactor: number;
  dueAt: string;
  lastReviewedAt: string | null;
  completed: boolean;
  createdAt: string;
}

export interface AuthContextUser {
  userId: string;
  email?: string;
  accessToken?: string;
}

export interface CreateSourceUploadInput {
  id: string;
  title: string;
  kind: 'pdf' | 'txt' | 'markdown';
  subject: SubjectName;
  topics: string[];
  summary: string;
  mimeType: string;
  fileSizeBytes: number;
  pageCount: number | null;
  extractedTextLength: number;
  fileBuffer: Buffer;
  safeFilename: string;
  chunks: ExtractedChunkInput[];
}

export interface StudyRepository {
  listSources(user: AuthContextUser): Promise<StoredSource[]>;
  getSourceWithChunks(
    user: AuthContextUser,
    sourceId: string
  ): Promise<{ source: StoredSource; chunks: StoredChunk[] } | null>;
  createSourceWithUpload(
    user: AuthContextUser,
    input: CreateSourceUploadInput
  ): Promise<{ source: StoredSource; chunks: StoredChunk[] }>;
  toggleSourceSelection(
    user: AuthContextUser,
    sourceId: string
  ): Promise<StoredSource | null>;
  deleteSource(user: AuthContextUser, sourceId: string): Promise<boolean>;

  saveGeneratedContent(
    user: AuthContextUser,
    input: Omit<StoredGeneratedContent, 'id' | 'userId' | 'createdAt' | 'isDemo'>
  ): Promise<StoredGeneratedContent>;
  updateGeneratedContent(
    user: AuthContextUser,
    contentId: string,
    patch: Partial<Pick<StoredGeneratedContent, 'title' | 'topic' | 'payload'>>
  ): Promise<StoredGeneratedContent | null>;
  deleteGeneratedContent(user: AuthContextUser, contentId: string): Promise<boolean>;
  listGeneratedContent(user: AuthContextUser): Promise<StoredGeneratedContent[]>;

  saveQuiz(
    user: AuthContextUser,
    input: Omit<StoredQuiz, 'id' | 'userId' | 'createdAt' | 'isDemo'>
  ): Promise<StoredQuiz>;
  updateQuiz(
    user: AuthContextUser,
    quizId: string,
    patch: Partial<Pick<StoredQuiz, 'title' | 'topic' | 'description' | 'questions'>>
  ): Promise<StoredQuiz | null>;
  deleteQuiz(user: AuthContextUser, quizId: string): Promise<boolean>;
  listQuizzes(user: AuthContextUser): Promise<StoredQuiz[]>;

  createAttempt(
    user: AuthContextUser,
    input: Omit<StoredTestAttempt, 'id' | 'userId' | 'createdAt' | 'isDemo'>
  ): Promise<StoredTestAttempt>;
  listAttempts(user: AuthContextUser): Promise<StoredTestAttempt[]>;

  createMistake(
    user: AuthContextUser,
    input: Omit<StoredMistake, 'id' | 'userId' | 'loggedAt' | 'reviewCount' | 'isDemo'>
  ): Promise<StoredMistake>;
  updateMistake(
    user: AuthContextUser,
    mistakeId: string,
    patch: Partial<Pick<StoredMistake, 'status' | 'lossReason' | 'diagnosisNote'>>
  ): Promise<StoredMistake | null>;
  listMistakes(user: AuthContextUser): Promise<StoredMistake[]>;

  createRevisionSchedule(
    user: AuthContextUser,
    input: Omit<StoredRevisionSchedule, 'id' | 'userId' | 'createdAt'>
  ): Promise<StoredRevisionSchedule>;
  completeRevisionSchedule(
    user: AuthContextUser,
    scheduleId: string
  ): Promise<StoredRevisionSchedule | null>;
  listRevisionSchedules(user: AuthContextUser): Promise<StoredRevisionSchedule[]>;
}
