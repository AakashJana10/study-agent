export type SubjectArea = 'Physics' | 'Chemistry' | 'Mathematics' | 'Biology';

export type DifficultyLevel = 'Foundation' | 'Standard' | 'Challenge';

export type LossReason =
  | 'Conceptual Gap'
  | 'Calculation Slip'
  | 'Misread Prompt'
  | 'Formula Recall'
  | 'Time Pressure';

export type SourceKind =
  | 'pdf'
  | 'txt'
  | 'markdown'
  | 'notes'
  | 'question-bank'
  | 'syllabus';

export interface ChunkRef {
  chunkIndex: number;
  pageNumber: number | null;
  excerpt: string;
}

export interface SourceChunk {
  id: string;
  sourceId: string;
  chunkIndex: number;
  pageNumber: number | null;
  charStart: number;
  charEnd: number;
  content: string;
}

export interface Source {
  id: string;
  title: string;
  kind: SourceKind;
  subject: SubjectArea;
  topics: string[];
  pageCount?: number | null;
  chunkCount?: number;
  extractedTextLength?: number;
  fileSizeBytes?: number | null;
  addedAt: string;
  selected: boolean;
  summary: string;
  isDemo: boolean;
}

export interface QuestionOption {
  id: string;
  label: string;
  text: string;
}

export interface Question {
  id: string;
  sourceId: string;
  subject: SubjectArea;
  topic: string;
  difficulty: DifficultyLevel;
  prompt: string;
  options: QuestionOption[];
  correctOptionId: string;
  explanation: string;
  commonTrap: string;
  typicalLossReason: LossReason;
  marks: number;
  negativeMarks: number;
  estimatedSeconds: number;
  sourceChunkIndex?: number;
  isDemo: boolean;
}

export interface Quiz {
  id: string;
  title: string;
  subject: SubjectArea;
  topic: string;
  description: string;
  difficulty: DifficultyLevel;
  questionIds: string[];
  estimatedMinutes: number;
  provider?: string;
  modelId?: string;
  chunkRefs?: ChunkRef[];
  isDemo: boolean;
}

export type FlashcardConfidence = 'new' | 'shaky' | 'got-it' | 'mastered';

export interface Flashcard {
  id: string;
  sourceId: string;
  subject: SubjectArea;
  topic: string;
  front: string;
  back: string;
  hint?: string;
  formulaLatex?: string;
  confidence: FlashcardConfidence;
  nextReviewLabel: string;
  sourceChunkIndex?: number;
  isDemo: boolean;
}

export interface SlideItem {
  id: string;
  heading: string;
  keyTakeaway: string;
  bulletPoints: string[];
  formulaLatex?: string;
  mistakeWatchout: string;
  sourceChunkIndex?: number;
}

export interface SlideDeck {
  id: string;
  title: string;
  subject: SubjectArea;
  topic: string;
  subtitle: string;
  estimatedMinutes: number;
  slides: SlideItem[];
  chunkRefs?: ChunkRef[];
  provider?: string;
  isDemo: boolean;
}

export interface StudyNoteSection {
  id: string;
  title: string;
  body: string;
  formulaLatex?: string;
  trapWarning?: string;
  sourceChunkIndex?: number;
}

export interface StudyNote {
  id: string;
  title: string;
  subject: SubjectArea;
  topic: string;
  summary: string;
  readTimeMinutes: number;
  updatedAt: string;
  sections: StudyNoteSection[];
  keyFormulas: { label: string; latex: string }[];
  chunkRefs?: ChunkRef[];
  provider?: string;
  isDemo: boolean;
}

export interface InfographicNode {
  id: string;
  title: string;
  metric?: string;
  detail: string;
  formulaLatex?: string;
  tone: 'terracotta' | 'teal' | 'cobalt' | 'amber';
}

export interface InfographicComparisonRow {
  criterion: string;
  leftValue: string;
  rightValue: string;
}

export interface Infographic {
  id: string;
  title: string;
  subject: SubjectArea;
  topic: string;
  subtitle: string;
  layoutType: 'comparison' | 'decision-flow' | 'error-matrix';
  callout: string;
  leftColumnTitle?: string;
  rightColumnTitle?: string;
  nodes: InfographicNode[];
  comparisonRows?: InfographicComparisonRow[];
  chunkRefs?: ChunkRef[];
  provider?: string;
  isDemo: boolean;
}

export interface ConceptStoryChapter {
  id: string;
  stage: 'Intuition' | 'Formal Rule' | 'Exam Twist' | 'Takeaway';
  title: string;
  narrative: string;
  mathHighlight?: string;
  trapCheck: string;
}

export interface ConceptStory {
  id: string;
  title: string;
  subject: SubjectArea;
  topic: string;
  hook: string;
  readMinutes: number;
  chapters: ConceptStoryChapter[];
  chunkRefs?: ChunkRef[];
  provider?: string;
  isDemo: boolean;
}

export interface AttemptQuestionResult {
  questionId: string;
  selectedOptionId: string | null;
  isCorrect: boolean;
  timeSpentSeconds: number;
  marksAwarded: number;
  lossReason?: LossReason;
}

export interface TestAttempt {
  id: string;
  title: string;
  mode: 'practice' | 'mock';
  subject: SubjectArea | 'Mixed';
  startedAt: string;
  completedAt: string;
  durationSeconds: number;
  totalMarks: number;
  scoredMarks: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  questionResults: AttemptQuestionResult[];
  isDemo: boolean;
}

export type MistakeStatus = 'Needs Review' | 'Improving' | 'Resolved';

export interface Mistake {
  id: string;
  questionId: string;
  attemptId?: string;
  subject: SubjectArea;
  topic: string;
  questionPrompt: string;
  yourAnswer: string;
  correctAnswer: string;
  lossReason: LossReason;
  diagnosisNote: string;
  fixRule: string;
  status: MistakeStatus;
  reviewCount: number;
  loggedAt: string;
  isDemo: boolean;
}

export interface RevisionSchedule {
  id: string;
  mistakeId: string | null;
  targetType: 'mistake' | 'flashcard' | 'study_note' | 'quiz';
  targetRefId: string;
  intervalDays: number;
  easeFactor: number;
  dueAt: string;
  lastReviewedAt: string | null;
  completed: boolean;
}
