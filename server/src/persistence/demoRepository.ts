import { randomUUID } from 'node:crypto';
import type {
  AuthContextUser,
  CreateSourceUploadInput,
  StoredChunk,
  StoredGeneratedContent,
  StoredMistake,
  StoredQuiz,
  StoredRevisionSchedule,
  StoredSource,
  StoredTestAttempt,
  StudyRepository,
} from './types.js';

interface DemoUserStore {
  sources: StoredSource[];
  chunks: StoredChunk[];
  generatedContent: StoredGeneratedContent[];
  quizzes: StoredQuiz[];
  attempts: StoredTestAttempt[];
  mistakes: StoredMistake[];
  revisionSchedules: StoredRevisionSchedule[];
  files: Map<string, Buffer>;
}

function createInitialDemoStore(userId: string): DemoUserStore {
  const now = new Date().toISOString();
  const seedSources: StoredSource[] =
    userId === 'demo-user'
      ? [
          {
            id: 'src-phy-mechanics',
            userId,
            title: 'Demo: Mechanics & Conservation Formula Sheet (Ch. 3–6)',
            kind: 'syllabus',
            subject: 'Physics',
            topics: ['Projectile Motion', 'Work & Energy', 'Spring Mechanics'],
            summary:
              'High-yield kinematics, work-energy theorem, and spring compression derivations with sign-convention alerts.',
            mimeType: 'text/plain',
            fileSizeBytes: 640,
            storagePath: null,
            extractedTextLength: 640,
            pageCount: 14,
            chunkCount: 1,
            selected: true,
            createdAt: '2026-12-10T09:00:00.000Z',
            isDemo: true,
          },
          {
            id: 'src-math-calculus',
            userId,
            title: 'Demo: Definite Integration & Quadratics Problem Bank',
            kind: 'question-bank',
            subject: 'Mathematics',
            topics: ['Definite Integrals', 'Quadratic Equations', 'Bayes Theorem'],
            summary:
              'Curated entrance-level problems highlighting symmetry traps, discriminant boundaries, and conditional denominators.',
            mimeType: 'text/plain',
            fileSizeBytes: 720,
            storagePath: null,
            extractedTextLength: 720,
            pageCount: 22,
            chunkCount: 1,
            selected: true,
            createdAt: '2026-12-12T09:00:00.000Z',
            isDemo: true,
          },
        ]
      : [];

  const seedChunks: StoredChunk[] =
    userId === 'demo-user'
      ? [
          {
            id: 'chk-phy-0',
            userId,
            sourceId: 'src-phy-mechanics',
            chunkIndex: 0,
            pageNumber: 1,
            charStart: 0,
            charEnd: 290,
            content:
              'Horizontal range on ground level: R = (u^2 * sin(2*theta)) / g. Mechanical energy conservation for spring compression: m*g*h = 0.5*k*x^2, so always take the square root when solving for compression x.',
          },
          {
            id: 'chk-math-0',
            userId,
            sourceId: 'src-math-calculus',
            chunkIndex: 0,
            pageNumber: 1,
            charStart: 0,
            charEnd: 310,
            content:
              'On symmetric intervals [-a, a], odd terms satisfy f(-x) = -f(x) and integrate to 0, while constants c integrate to 2*a*c. For distinct real roots of a quadratic, require b^2 - 4*a*c > 0 strictly.',
          },
        ]
      : [];

  const seedMistakes: StoredMistake[] =
    userId === 'demo-user'
      ? [
          {
            id: 'mist-demo-1',
            userId,
            attemptId: null,
            sourceId: 'src-phy-mechanics',
            questionId: 'q-phy-1',
            subject: 'Physics',
            topic: 'Projectile Motion',
            questionPrompt:
              'Horizontal range $R$ for $u = 20\\text{ m/s}$ at $\\theta = 30^\\circ$ ($g = 10\\text{ m/s}^2$).',
            yourAnswer: '$10\\sqrt{3}\\text{ m}$ (dropped factor of $2$)',
            correctAnswer: '$20\\sqrt{3}\\text{ m}$',
            lossReason: 'Formula Recall',
            diagnosisNote:
              'Recalled $\\sin\\theta\\cos\\theta$ without the factor of $2$ from flight time.',
            fixRule: 'Always write $R = \\frac{u^2 \\sin(2\\theta)}{g}$ before substituting values.',
            status: 'Needs Review',
            reviewCount: 1,
            loggedAt: now.slice(0, 10),
            isDemo: true,
          },
        ]
      : [];

  const seedSchedules: StoredRevisionSchedule[] =
    userId === 'demo-user'
      ? [
          {
            id: 'sched-demo-1',
            userId,
            mistakeId: 'mist-demo-1',
            targetType: 'mistake',
            targetRefId: 'mist-demo-1',
            intervalDays: 1,
            easeFactor: 2.5,
            dueAt: now,
            lastReviewedAt: null,
            completed: false,
            createdAt: now,
          },
        ]
      : [];

  return {
    sources: seedSources,
    chunks: seedChunks,
    generatedContent: [],
    quizzes: [],
    attempts: [],
    mistakes: seedMistakes,
    revisionSchedules: seedSchedules,
    files: new Map<string, Buffer>(),
  };
}

export class DemoStudyRepository implements StudyRepository {
  private readonly stores = new Map<string, DemoUserStore>();

  private getStore(userId: string): DemoUserStore {
    let store = this.stores.get(userId);
    if (!store) {
      store = createInitialDemoStore(userId);
      this.stores.set(userId, store);
    }
    return store;
  }

  public async listSources(user: AuthContextUser): Promise<StoredSource[]> {
    return [...this.getStore(user.userId).sources];
  }

  public async getSourceWithChunks(
    user: AuthContextUser,
    sourceId: string
  ): Promise<{ source: StoredSource; chunks: StoredChunk[] } | null> {
    const store = this.getStore(user.userId);
    const source = store.sources.find(
      (s) => s.id === sourceId && s.userId === user.userId
    );
    if (!source) return null;
    const chunks = store.chunks
      .filter((c) => c.sourceId === sourceId && c.userId === user.userId)
      .sort((a, b) => a.chunkIndex - b.chunkIndex);
    return { source, chunks };
  }

  public async createSourceWithUpload(
    user: AuthContextUser,
    input: CreateSourceUploadInput
  ): Promise<{ source: StoredSource; chunks: StoredChunk[] }> {
    const store = this.getStore(user.userId);
    const storagePath = `${user.userId}/${input.id}/${input.safeFilename}`;
    store.files.set(storagePath, input.fileBuffer);

    const source: StoredSource = {
      id: input.id,
      userId: user.userId,
      title: input.title,
      kind: input.kind,
      subject: input.subject,
      topics: input.topics,
      summary: input.summary,
      mimeType: input.mimeType,
      fileSizeBytes: input.fileSizeBytes,
      storagePath,
      extractedTextLength: input.extractedTextLength,
      pageCount: input.pageCount,
      chunkCount: input.chunks.length,
      selected: true,
      createdAt: new Date().toISOString(),
      isDemo: false,
    };

    const chunks: StoredChunk[] = input.chunks.map((c) => ({
      id: randomUUID(),
      userId: user.userId,
      sourceId: input.id,
      chunkIndex: c.chunkIndex,
      pageNumber: c.pageNumber,
      charStart: c.charStart,
      charEnd: c.charEnd,
      content: c.content,
    }));

    store.sources.unshift(source);
    store.chunks.push(...chunks);

    return { source, chunks };
  }

  public async toggleSourceSelection(
    user: AuthContextUser,
    sourceId: string
  ): Promise<StoredSource | null> {
    const store = this.getStore(user.userId);
    const target = store.sources.find(
      (s) => s.id === sourceId && s.userId === user.userId
    );
    if (!target) return null;
    target.selected = !target.selected;
    return target;
  }

  public async deleteSource(
    user: AuthContextUser,
    sourceId: string
  ): Promise<boolean> {
    const store = this.getStore(user.userId);
    const idx = store.sources.findIndex(
      (s) => s.id === sourceId && s.userId === user.userId
    );
    if (idx === -1) return false;
    const [removed] = store.sources.splice(idx, 1);
    if (removed.storagePath) {
      store.files.delete(removed.storagePath);
    }
    store.chunks = store.chunks.filter((c) => c.sourceId !== sourceId);
    return true;
  }

  public async saveGeneratedContent(
    user: AuthContextUser,
    input: Omit<StoredGeneratedContent, 'id' | 'userId' | 'createdAt' | 'isDemo'>
  ): Promise<StoredGeneratedContent> {
    const store = this.getStore(user.userId);
    const item: StoredGeneratedContent = {
      ...input,
      id: randomUUID(),
      userId: user.userId,
      createdAt: new Date().toISOString(),
      isDemo: false,
    };
    store.generatedContent.unshift(item);
    return item;
  }

  public async listGeneratedContent(
    user: AuthContextUser
  ): Promise<StoredGeneratedContent[]> {
    return [...this.getStore(user.userId).generatedContent];
  }

  public async saveQuiz(
    user: AuthContextUser,
    input: Omit<StoredQuiz, 'id' | 'userId' | 'createdAt' | 'isDemo'>
  ): Promise<StoredQuiz> {
    const store = this.getStore(user.userId);
    const item: StoredQuiz = {
      ...input,
      id: randomUUID(),
      userId: user.userId,
      createdAt: new Date().toISOString(),
      isDemo: false,
    };
    store.quizzes.unshift(item);
    return item;
  }

  public async listQuizzes(user: AuthContextUser): Promise<StoredQuiz[]> {
    return [...this.getStore(user.userId).quizzes];
  }

  public async createAttempt(
    user: AuthContextUser,
    input: Omit<StoredTestAttempt, 'id' | 'userId' | 'createdAt' | 'isDemo'>
  ): Promise<StoredTestAttempt> {
    const store = this.getStore(user.userId);
    const attempt: StoredTestAttempt = {
      ...input,
      id: randomUUID(),
      userId: user.userId,
      createdAt: new Date().toISOString(),
      isDemo: false,
    };
    store.attempts.unshift(attempt);
    return attempt;
  }

  public async listAttempts(user: AuthContextUser): Promise<StoredTestAttempt[]> {
    return [...this.getStore(user.userId).attempts];
  }

  public async createMistake(
    user: AuthContextUser,
    input: Omit<StoredMistake, 'id' | 'userId' | 'loggedAt' | 'reviewCount' | 'isDemo'>
  ): Promise<StoredMistake> {
    const store = this.getStore(user.userId);
    const created: StoredMistake = {
      ...input,
      id: randomUUID(),
      userId: user.userId,
      reviewCount: 0,
      loggedAt: new Date().toISOString().slice(0, 10),
      isDemo: false,
    };
    store.mistakes.unshift(created);

    // Automatically schedule next mistake revision
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    store.revisionSchedules.unshift({
      id: randomUUID(),
      userId: user.userId,
      mistakeId: created.id,
      targetType: 'mistake',
      targetRefId: created.id,
      intervalDays: 1,
      easeFactor: 2.5,
      dueAt: tomorrow,
      lastReviewedAt: null,
      completed: false,
      createdAt: new Date().toISOString(),
    });

    return created;
  }

  public async updateMistake(
    user: AuthContextUser,
    mistakeId: string,
    patch: Partial<Pick<StoredMistake, 'status' | 'lossReason' | 'diagnosisNote'>>
  ): Promise<StoredMistake | null> {
    const store = this.getStore(user.userId);
    const target = store.mistakes.find(
      (m) => m.id === mistakeId && m.userId === user.userId
    );
    if (!target) return null;
    if (patch.status) {
      target.status = patch.status;
      target.reviewCount += 1;
    }
    if (patch.lossReason) target.lossReason = patch.lossReason;
    if (patch.diagnosisNote !== undefined) target.diagnosisNote = patch.diagnosisNote;
    return target;
  }

  public async listMistakes(user: AuthContextUser): Promise<StoredMistake[]> {
    return [...this.getStore(user.userId).mistakes];
  }

  public async createRevisionSchedule(
    user: AuthContextUser,
    input: Omit<StoredRevisionSchedule, 'id' | 'userId' | 'createdAt'>
  ): Promise<StoredRevisionSchedule> {
    const store = this.getStore(user.userId);
    const item: StoredRevisionSchedule = {
      ...input,
      id: randomUUID(),
      userId: user.userId,
      createdAt: new Date().toISOString(),
    };
    store.revisionSchedules.unshift(item);
    return item;
  }

  public async completeRevisionSchedule(
    user: AuthContextUser,
    scheduleId: string
  ): Promise<StoredRevisionSchedule | null> {
    const store = this.getStore(user.userId);
    const target = store.revisionSchedules.find(
      (s) => s.id === scheduleId && s.userId === user.userId
    );
    if (!target) return null;
    const now = new Date();
    const nextInterval = Math.min(30, target.intervalDays * 2);
    target.intervalDays = nextInterval;
    target.lastReviewedAt = now.toISOString();
    target.dueAt = new Date(
      now.getTime() + nextInterval * 24 * 60 * 60 * 1000
    ).toISOString();
    target.completed = nextInterval >= 16;
    return target;
  }

  public async listRevisionSchedules(
    user: AuthContextUser
  ): Promise<StoredRevisionSchedule[]> {
    return [...this.getStore(user.userId).revisionSchedules];
  }
}
