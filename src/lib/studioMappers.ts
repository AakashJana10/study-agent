import type {
  ChunkRef,
  ConceptStory,
  DifficultyLevel,
  Flashcard,
  Infographic,
  Question,
  Quiz,
  SlideDeck,
  StudyNote,
  StudyReport,
  SubjectArea,
} from '../types';

export type StudioFormat =
  | 'quiz'
  | 'flashcards'
  | 'study_note'
  | 'slide_deck'
  | 'infographic'
  | 'concept_story'
  | 'study_report';

export type StudioProviderChoice = 'auto' | 'gemini' | 'groq' | 'mock';

export interface StudioDraft {
  editingSavedId?: string;
  sourceId: string | null;
  format: StudioFormat;
  exam: string;
  subject: SubjectArea;
  chapter: string;
  topic: string;
  language: string;
  difficulty: DifficultyLevel;
  providerUsed: string;
  modelId: string;
  fallbackUsed: boolean;
  attempts: number;
  groundingStatus: 'grounded' | 'insufficient_source';
  insufficientReason: string;
  chunkRefs: ChunkRef[];
  payload: Record<string, unknown>;
}

export function mapQuizRecord(
  item: Record<string, unknown>,
  subjectFallback: SubjectArea
): { quiz: Quiz; questions: Question[] } {
  const itemSubject = (item.subject as SubjectArea) || subjectFallback;
  const chunkRefs = Array.isArray(item.chunkRefs) ? (item.chunkRefs as ChunkRef[]) : [];
  const provider = typeof item.provider === 'string' ? item.provider : 'mock';
  const rawQuestions = Array.isArray(item.questions) ? (item.questions as Question[]) : [];

  const quiz: Quiz = {
    id: String(item.id || `quiz-${Date.now()}`),
    sourceId: item.sourceId ? String(item.sourceId) : null,
    title: String(item.title || 'Generated Quiz'),
    subject: itemSubject,
    chapter: item.chapter ? String(item.chapter) : undefined,
    topic: String(item.topic || 'Source Quiz'),
    description: String(item.description || ''),
    difficulty: (item.difficulty as DifficultyLevel) || 'Standard',
    questionIds: rawQuestions.map((q) => q.id),
    estimatedMinutes: Number(item.estimatedMinutes ?? 5),
    provider,
    modelId: typeof item.modelId === 'string' ? item.modelId : undefined,
    chunkRefs,
    groundingStatus:
      item.groundingStatus === 'insufficient_source' ? 'insufficient_source' : 'grounded',
    insufficientReason:
      typeof item.insufficientReason === 'string' ? item.insufficientReason : undefined,
    isDemo: Boolean(item.isDemo),
  };

  return { quiz, questions: rawQuestions };
}

export interface MappedContentOutput {
  flashcards?: Flashcard[];
  studyNotes?: StudyNote[];
  slideDecks?: SlideDeck[];
  infographics?: Infographic[];
  conceptStories?: ConceptStory[];
  studyReports?: StudyReport[];
}

export function mapGeneratedContentRecord(
  format: Exclude<StudioFormat, 'quiz'>,
  item: Record<string, unknown>,
  sourceIdFallback: string,
  subjectFallback: SubjectArea
): MappedContentOutput {
  const itemId = String(item.id || `gen-${Date.now()}`);
  const sourceId = item.sourceId ? String(item.sourceId) : sourceIdFallback;
  const itemSubject = (item.subject as SubjectArea) || subjectFallback;
  const chunkRefs = Array.isArray(item.chunkRefs) ? (item.chunkRefs as ChunkRef[]) : [];
  const provider = typeof item.provider === 'string' ? item.provider : 'mock';
  const payload = (item.payload ?? item) as Record<string, unknown>;
  const title = String(item.title || payload.title || 'Generated Study Item');
  const topic = String(item.topic || payload.topic || 'Study Synthesis');
  const chapter = payload.chapter ? String(payload.chapter) : undefined;
  const groundingStatus =
    payload.groundingStatus === 'insufficient_source' ? 'insufficient_source' : 'grounded';
  const insufficientReason =
    typeof payload.insufficientReason === 'string' ? payload.insufficientReason : undefined;

  if (format === 'flashcards') {
    const cardsRaw = Array.isArray(payload.cards)
      ? (payload.cards as Array<Record<string, unknown>>)
      : [];
    const cards: Flashcard[] = cardsRaw.map((c, idx) => ({
      id: `${itemId}-fc-${idx}`,
      contentId: itemId,
      sourceId,
      subject: itemSubject,
      topic: String(c.topic || topic),
      front: String(c.front || ''),
      back: String(c.back || ''),
      hint: c.hint ? String(c.hint) : undefined,
      formulaLatex: c.formulaLatex ? String(c.formulaLatex) : undefined,
      confidence: 'new',
      nextReviewLabel: 'New Card',
      sourceChunkIndex: typeof c.sourceChunkIndex === 'number' ? c.sourceChunkIndex : undefined,
      provider,
      chunkRefs,
      isDemo: Boolean(item.isDemo),
    }));
    return { flashcards: cards };
  }

  if (format === 'study_note') {
    const sectionsRaw = Array.isArray(payload.sections)
      ? (payload.sections as Array<Record<string, unknown>>)
      : [];
    const keyFormulas = Array.isArray(payload.keyFormulas)
      ? (payload.keyFormulas as { label: string; latex: string }[])
      : [];
    const definitions = Array.isArray(payload.definitions)
      ? (payload.definitions as StudyNote['definitions'])
      : undefined;
    const commonMistakes = Array.isArray(payload.commonMistakes)
      ? (payload.commonMistakes as StudyNote['commonMistakes'])
      : undefined;
    const createdAt = typeof item.createdAt === 'string' ? item.createdAt.slice(0, 10) : null;
    const note: StudyNote = {
      id: itemId,
      sourceId,
      title,
      subject: itemSubject,
      chapter,
      topic,
      summary: String(payload.summary || ''),
      readTimeMinutes: Number(payload.readTimeMinutes ?? 4),
      updatedAt: createdAt || new Date().toISOString().slice(0, 10),
      definitions,
      commonMistakes,
      keyFormulas,
      sections: sectionsRaw.map((s, idx) => ({
        id: `${itemId}-sec-${idx}`,
        title: String(s.title || `Section ${idx + 1}`),
        body: String(s.body || ''),
        formulaLatex: s.formulaLatex ? String(s.formulaLatex) : undefined,
        trapWarning: s.trapWarning ? String(s.trapWarning) : undefined,
        sourceChunkIndex:
          typeof s.sourceChunkIndex === 'number' ? s.sourceChunkIndex : undefined,
      })),
      chunkRefs,
      provider,
      groundingStatus,
      insufficientReason,
      isDemo: Boolean(item.isDemo),
    };
    return { studyNotes: [note] };
  }

  if (format === 'slide_deck') {
    const slidesRaw = Array.isArray(payload.slides)
      ? (payload.slides as Array<Record<string, unknown>>)
      : [];
    const deck: SlideDeck = {
      id: itemId,
      sourceId,
      title,
      subject: itemSubject,
      chapter,
      topic,
      subtitle: String(payload.subtitle || ''),
      estimatedMinutes: Number(payload.estimatedMinutes ?? 4),
      slides: slidesRaw.map((s, idx) => ({
        id: `${itemId}-slide-${idx}`,
        heading: String(s.heading || `Slide ${idx + 1}`),
        keyTakeaway: String(s.keyTakeaway || ''),
        bulletPoints: Array.isArray(s.bulletPoints) ? s.bulletPoints.map(String) : [],
        formulaLatex: s.formulaLatex ? String(s.formulaLatex) : undefined,
        mistakeWatchout: String(s.mistakeWatchout || ''),
        sourceChunkIndex:
          typeof s.sourceChunkIndex === 'number' ? s.sourceChunkIndex : undefined,
      })),
      chunkRefs,
      provider,
      groundingStatus,
      insufficientReason,
      isDemo: Boolean(item.isDemo),
    };
    return { slideDecks: [deck] };
  }

  if (format === 'infographic') {
    const nodesRaw = Array.isArray(payload.nodes)
      ? (payload.nodes as Array<Record<string, unknown>>)
      : [];
    const board: Infographic = {
      id: itemId,
      sourceId,
      title,
      subject: itemSubject,
      chapter,
      topic,
      subtitle: String(payload.subtitle || ''),
      layoutType: (payload.layoutType as Infographic['layoutType']) || 'comparison',
      callout: String(payload.callout || ''),
      leftColumnTitle: payload.leftColumnTitle ? String(payload.leftColumnTitle) : undefined,
      rightColumnTitle: payload.rightColumnTitle ? String(payload.rightColumnTitle) : undefined,
      nodes: nodesRaw.map((n, idx) => ({
        id: `${itemId}-node-${idx}`,
        title: String(n.title || ''),
        metric: n.metric ? String(n.metric) : undefined,
        detail: String(n.detail || ''),
        formulaLatex: n.formulaLatex ? String(n.formulaLatex) : undefined,
        tone: (n.tone as Infographic['nodes'][0]['tone']) || 'cobalt',
      })),
      relationships: Array.isArray(payload.relationships)
        ? (payload.relationships as Infographic['relationships'])
        : undefined,
      comparisonRows: Array.isArray(payload.comparisonRows)
        ? (payload.comparisonRows as Infographic['comparisonRows'])
        : undefined,
      chunkRefs,
      provider,
      groundingStatus,
      insufficientReason,
      isDemo: Boolean(item.isDemo),
    };
    return { infographics: [board] };
  }

  if (format === 'study_report') {
    const createdAt = typeof item.createdAt === 'string' ? item.createdAt.slice(0, 10) : null;
    const report: StudyReport = {
      id: itemId,
      sourceId,
      title,
      exam: String(payload.exam || 'Exam Prep'),
      subject: itemSubject,
      chapter: chapter || topic,
      topic,
      summary: String(payload.summary || ''),
      keyTopics: Array.isArray(payload.keyTopics)
        ? (payload.keyTopics as StudyReport['keyTopics'])
        : [],
      prerequisites: Array.isArray(payload.prerequisites)
        ? payload.prerequisites.map(String)
        : [],
      revisionPriorities: Array.isArray(payload.revisionPriorities)
        ? (payload.revisionPriorities as StudyReport['revisionPriorities'])
        : [],
      chunkRefs,
      provider,
      groundingStatus,
      insufficientReason,
      createdAt: createdAt || new Date().toISOString().slice(0, 10),
      isDemo: Boolean(item.isDemo),
    };
    return { studyReports: [report] };
  }

  const chaptersRaw = Array.isArray(payload.chapters)
    ? (payload.chapters as Array<Record<string, unknown>>)
    : [];
  const story: ConceptStory = {
    id: itemId,
    sourceId,
    title,
    subject: itemSubject,
    chapter,
    topic,
    hook: String(payload.hook || ''),
    readMinutes: Number(payload.readMinutes ?? 3),
    chapters: chaptersRaw.map((c, idx) => ({
      id: `${itemId}-ch-${idx}`,
      stage: (c.stage as ConceptStory['chapters'][0]['stage']) || 'Intuition',
      title: String(c.title || ''),
      visualCue: c.visualCue as ConceptStory['chapters'][0]['visualCue'],
      caption: c.caption ? String(c.caption) : undefined,
      mnemonic: c.mnemonic ? String(c.mnemonic) : undefined,
      narrative: String(c.narrative || ''),
      mathHighlight: c.mathHighlight ? String(c.mathHighlight) : undefined,
      trapCheck: String(c.trapCheck || ''),
    })),
    chunkRefs,
    provider,
    groundingStatus,
    insufficientReason,
    isDemo: Boolean(item.isDemo),
  };
  return { conceptStories: [story] };
}
