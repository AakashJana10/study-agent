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
              'Curated entrance-level problems highlighting symmetry traps, discriminant domain boundaries, and conditional probability.',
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
          {
            id: 'src-chem-physical',
            userId,
            title: 'Demo: Physical Chemistry Equilibrium & Kinetics Notes',
            kind: 'notes',
            subject: 'Chemistry',
            topics: ['Chemical Equilibrium', 'First-Order Kinetics'],
            summary:
              'Condensed reference notes covering Kp-Kc conversion, gas stoichiometry delta-n, and half-life decay intervals.',
            mimeType: 'text/plain',
            fileSizeBytes: 580,
            storagePath: null,
            extractedTextLength: 580,
            pageCount: 9,
            chunkCount: 1,
            selected: true,
            createdAt: '2026-12-14T09:00:00.000Z',
            isDemo: true,
          },
          {
            id: 'src-phy-circuits',
            userId,
            title: 'Demo: DC Circuits & Bridge Symmetry Reference PDF',
            kind: 'pdf',
            subject: 'Physics',
            topics: ['Wheatstone Bridge', 'Equivalent Resistance'],
            summary:
              'Pattern-recognition methods for balanced bridges and symmetric resistor networks without tedious mesh loops.',
            mimeType: 'application/pdf',
            fileSizeBytes: 610,
            storagePath: null,
            extractedTextLength: 610,
            pageCount: 11,
            chunkCount: 1,
            selected: false,
            createdAt: '2026-12-16T09:00:00.000Z',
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
          {
            id: 'chk-chem-0',
            userId,
            sourceId: 'src-chem-physical',
            chunkIndex: 0,
            pageNumber: 1,
            charStart: 0,
            charEnd: 270,
            content:
              'Gas-phase equilibrium: Kp = Kc * (R*T)^(delta_n_g), where delta_n_g = gaseous product moles minus gaseous reactant moles. First-order decay: fraction remaining is (1/2)^n after n half-lives.',
          },
          {
            id: 'chk-circuits-0',
            userId,
            sourceId: 'src-phy-circuits',
            chunkIndex: 0,
            pageNumber: 1,
            charStart: 0,
            charEnd: 250,
            content:
              'Balanced Wheatstone bridge check: when R1*R4 = R2*R3, the central bridge nodes are at equal potential and zero current flows through the center resistor, so remove it before combining parallel arms.',
          },
        ]
      : [];

  const seedMistakes: StoredMistake[] =
    userId === 'demo-user'
      ? [
          {
            id: 'mist-1',
            userId,
            attemptId: 'att-demo-1',
            sourceId: 'src-phy-mechanics',
            questionId: 'q-phy-1',
            subject: 'Physics',
            topic: 'Projectile Motion',
            questionPrompt:
              'A ball is projected from ground level with speed $u = 20\\text{ m/s}$ at an angle $\\theta = 30^\\circ$ above the horizontal. Taking $g = 10\\text{ m/s}^2$, what is the horizontal range $R$?',
            yourAnswer: '$10\\sqrt{3}\\text{ m}$ (Option A)',
            correctAnswer: '$20\\sqrt{3}\\text{ m}$ (Option B)',
            lossReason: 'Formula Recall',
            diagnosisNote:
              'Used $\\frac{u^2 \\sin\\theta \\cos\\theta}{g}$ instead of $\\frac{u^2 \\sin(2\\theta)}{g}$, dropping the factor of $2$.',
            fixRule: 'Always write $R = \\frac{u^2 \\sin(2\\theta)}{g}$ before substituting values.',
            status: 'Needs Review',
            reviewCount: 1,
            loggedAt: '2026-12-15',
            isDemo: true,
          },
          {
            id: 'mist-2',
            userId,
            attemptId: 'att-demo-1',
            sourceId: 'src-math-calculus',
            questionId: 'q-math-1',
            subject: 'Mathematics',
            topic: 'Definite Integrals',
            questionPrompt:
              'Evaluate the definite integral $I = \\int_{-\\pi/2}^{\\pi/2} \\left(x^3 \\cos^2 x + 2\\right)\\,dx$.',
            yourAnswer: '$0$ (Option A)',
            correctAnswer: '$2\\pi$ (Option C)',
            lossReason: 'Misread Prompt',
            diagnosisNote:
              'Applied the odd-function shortcut to the entire integral without separating the constant $+2$.',
            fixRule: 'Split every sum inside $[-a, a]$ into odd, even, and constant parts first.',
            status: 'Improving',
            reviewCount: 2,
            loggedAt: '2026-12-15',
            isDemo: true,
          },
          {
            id: 'mist-3',
            userId,
            attemptId: 'att-demo-2',
            sourceId: 'src-math-calculus',
            questionId: 'q-math-2',
            subject: 'Mathematics',
            topic: 'Quadratic Equations',
            questionPrompt:
              'For which set of real values of $k$ does $x^2 - (k + 2)x + (k + 5) = 0$ have two distinct real roots?',
            yourAnswer: '$k > 4$ (Option A)',
            correctAnswer: '$k < -4 \\text{ or } k > 4$ (Option C)',
            lossReason: 'Conceptual Gap',
            diagnosisNote:
              'Dropped the negative interval when solving $k^2 > 16$.',
            fixRule: 'Rewrite $k^2 > a^2$ immediately as $|k| > a \\iff k < -a \\text{ or } k > a$.',
            status: 'Needs Review',
            reviewCount: 0,
            loggedAt: '2026-12-17',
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
            mistakeId: 'mist-1',
            targetType: 'mistake',
            targetRefId: 'mist-1',
            intervalDays: 1,
            easeFactor: 2.5,
            dueAt: now,
            lastReviewedAt: null,
            completed: false,
            createdAt: now,
          },
          {
            id: 'sched-demo-2',
            userId,
            mistakeId: 'mist-3',
            targetType: 'mistake',
            targetRefId: 'mist-3',
            intervalDays: 2,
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

  public async updateGeneratedContent(
    user: AuthContextUser,
    contentId: string,
    patch: Partial<Pick<StoredGeneratedContent, 'title' | 'topic' | 'payload'>>
  ): Promise<StoredGeneratedContent | null> {
    const store = this.getStore(user.userId);
    const target = store.generatedContent.find(
      (c) => c.id === contentId && c.userId === user.userId
    );
    if (!target) return null;
    if (patch.title !== undefined) target.title = patch.title;
    if (patch.topic !== undefined) target.topic = patch.topic;
    if (patch.payload !== undefined) target.payload = patch.payload;
    return target;
  }

  public async deleteGeneratedContent(
    user: AuthContextUser,
    contentId: string
  ): Promise<boolean> {
    const store = this.getStore(user.userId);
    const idx = store.generatedContent.findIndex(
      (c) => c.id === contentId && c.userId === user.userId
    );
    if (idx === -1) return false;
    store.generatedContent.splice(idx, 1);
    return true;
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

  public async updateQuiz(
    user: AuthContextUser,
    quizId: string,
    patch: Partial<Pick<StoredQuiz, 'title' | 'topic' | 'description' | 'questions'>>
  ): Promise<StoredQuiz | null> {
    const store = this.getStore(user.userId);
    const target = store.quizzes.find(
      (q) => q.id === quizId && q.userId === user.userId
    );
    if (!target) return null;
    if (patch.title !== undefined) target.title = patch.title;
    if (patch.topic !== undefined) target.topic = patch.topic;
    if (patch.description !== undefined) target.description = patch.description;
    if (patch.questions !== undefined) target.questions = patch.questions;
    return target;
  }

  public async deleteQuiz(user: AuthContextUser, quizId: string): Promise<boolean> {
    const store = this.getStore(user.userId);
    const idx = store.quizzes.findIndex(
      (q) => q.id === quizId && q.userId === user.userId
    );
    if (idx === -1) return false;
    store.quizzes.splice(idx, 1);
    return true;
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
