import type { ExtractedChunkInput } from '../../services/extraction.js';
import type { GenerateFormat } from '../schemas.js';
import {
  TransientAIError,
  type AIProvider,
  type ProviderGenerationResponse,
  type StructuredGenerateParams,
} from './types.js';

export interface MockProviderBehavior {
  failTimes?: number;
  alwaysFailTransient?: boolean;
  returnMalformedPayload?: boolean;
}

export class MockAIProvider implements AIProvider {
  public readonly name = 'mock' as const;
  private callCount = 0;
  private behavior: MockProviderBehavior;

  constructor(behavior: MockProviderBehavior = {}) {
    this.behavior = behavior;
  }

  public isConfigured(): boolean {
    return true;
  }

  public getDefaultModel(): string {
    return 'exammastery-mock-v1';
  }

  public setBehavior(behavior: MockProviderBehavior) {
    this.behavior = behavior;
    this.callCount = 0;
  }

  public async generateStructured<T>(
    params: StructuredGenerateParams<T>
  ): Promise<ProviderGenerationResponse<T>> {
    this.callCount += 1;

    if (params.signal.aborted) {
      throw new TransientAIError('mock', 'Mock provider request aborted.', 504);
    }

    if (
      this.behavior.alwaysFailTransient ||
      (this.behavior.failTimes && this.callCount <= this.behavior.failTimes)
    ) {
      throw new TransientAIError('mock', 'Simulated transient rate limit.', 429);
    }

    if (this.behavior.returnMalformedPayload) {
      const bad: unknown = { malformed: true };
      return {
        data: params.schema.parse(bad),
        provider: 'mock',
        modelId: this.getDefaultModel(),
      };
    }

    const ctx = (params.mockContext ?? {}) as {
      kind?: 'generate' | 'diagnose' | 'performance_summary';
      format?: GenerateFormat;
      sourceTitle?: string;
      exam?: string;
      subject?: string;
      chapter?: string;
      topic?: string;
      language?: string;
      difficulty?: 'Foundation' | 'Standard' | 'Challenge';
      itemCount?: number;
      questionCount?: number;
      chunks?: ExtractedChunkInput[];
      yourAnswer?: string;
      correctAnswer?: string;
      accuracyPct?: number;
      topWeakChapter?: string;
      openMistakes?: number;
    };

    if (ctx.kind === 'performance_summary') {
      const perf = {
        summary: `Based strictly on your recorded attempts (${ctx.accuracyPct ?? 0}% accuracy, ${ctx.openMistakes ?? 0} open mistakes), prioritize targeted error-pattern drills in ${ctx.topWeakChapter ?? 'your lowest-accuracy chapter'} before taking another full timed mock.`,
        coachingTip: `Run a 15-minute personalized mistake revision test on ${ctx.topWeakChapter ?? 'open mistakes'} and require two consecutive correct checks before marking each item mastered.`,
      };
      return {
        data: params.schema.parse(perf),
        provider: 'mock',
        modelId: this.getDefaultModel(),
      };
    }

    if (ctx.kind === 'diagnose') {
      const diag = {
        lossReason: 'Conceptual Gap',
        diagnosisNote: `Answered "${ctx.yourAnswer ?? 'unknown'}" instead of "${ctx.correctAnswer ?? 'expected'}", skipping a boundary or sign verification in ${ctx.topic ?? 'this concept'}.`,
        fixRule: `Verify domain conditions, units, and sign conventions for ${ctx.topic ?? 'this topic'} before locking your final choice.`,
      };
      return {
        data: params.schema.parse(diag),
        provider: 'mock',
        modelId: this.getDefaultModel(),
      };
    }

    const chunks = ctx.chunks ?? [
      {
        chunkIndex: 0,
        pageNumber: 1,
        charStart: 0,
        charEnd: 120,
        content: 'Core exam concept reference text.',
      },
    ];
    const primaryChunk = chunks[0];
    const secondaryChunk = chunks[1] ?? primaryChunk;
    const exam = ctx.exam || 'STEM Entrance & Mastery Prep';
    const chapter = ctx.chapter || ctx.topic || 'Core Chapter';
    const topic = ctx.topic || chapter;
    const language = ctx.language || 'English';
    const sourceTitle = ctx.sourceTitle || 'Uploaded Study Source';
    const difficulty = ctx.difficulty || 'Standard';
    const requestedCount = Math.min(
      6,
      Math.max(1, ctx.itemCount ?? ctx.questionCount ?? 2)
    );

    const combinedChars = chunks.reduce(
      (sum, c) => sum + c.content.replace(/\s+/g, '').length,
      0
    );
    const isInsufficient = combinedChars < 45;
    const groundingStatus = isInsufficient ? 'insufficient_source' : 'grounded';
    const insufficientReason = isInsufficient
      ? `The selected source ("${sourceTitle}") contains only ${combinedChars} non-whitespace characters, which is not enough grounded detail to build full ${chapter} material without inventing unverified facts.`
      : '';

    const langTag = language !== 'English' ? ` [${language}]` : '';

    const chunkRefs = chunks.slice(0, 3).map((c) => ({
      chunkIndex: c.chunkIndex,
      pageNumber: c.pageNumber,
      excerpt: c.content.slice(0, 140).replace(/\s+/g, ' ').trim() || topic,
    }));

    const snippet = primaryChunk.content
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 120);

    let payload: unknown;

    switch (ctx.format) {
      case 'quiz': {
        const count = isInsufficient ? 1 : requestedCount;
        const questions = Array.from({ length: count }, (_, idx) => {
          const refChunk = idx % 2 === 0 ? primaryChunk : secondaryChunk;
          const refSnippet = refChunk.content
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 90);
          return {
            prompt: isInsufficient
              ? `Source Sufficiency Check (${sourceTitle}): What is needed before generating ${chapter} questions?`
              : `${langTag ? `${langTag} ` : ''}Based on "${sourceTitle}" (${chapter}, Q${idx + 1}): Which check prevents the common trap highlighted in "${refSnippet}"?`,
            chapter,
            topic,
            difficulty,
            options: [
              { id: 'a', label: 'A', text: 'Skip unit and sign verification to save time' },
              {
                id: 'b',
                label: 'B',
                text: isInsufficient
                  ? 'Upload fuller chapter text or notes with complete derivations'
                  : `Verify boundary conditions and conserved quantities (${topic})`,
              },
              { id: 'c', label: 'C', text: 'Assume symmetric cancellation applies to constants too' },
              { id: 'd', label: 'D', text: 'Reverse products and reactants before applying exponents' },
            ],
            correctOptionId: 'b',
            explanation: isInsufficient
              ? insufficientReason
              : `Chunk #${refChunk.chunkIndex} emphasizes verifying governing conditions explicitly (${refSnippet}). Applying $R_1 R_4 = R_2 R_3$ or checking boundary signs avoids premature assumptions.`,
            commonTrap: 'Rushing past boundary conditions or sign checks under exam pressure.',
            typicalLossReason: idx % 2 === 0 ? 'Conceptual Gap' : 'Formula Recall',
            sourceChunkIndex: refChunk.chunkIndex,
          };
        });
        payload = {
          title: `Generated Practice${langTag}: ${chapter}`,
          chapter,
          topic,
          description: `Structured ${difficulty} quiz (${exam}) built from ${chunks.length} chunk(s) of "${sourceTitle}".`,
          estimatedMinutes: Math.max(3, count * 2),
          groundingStatus,
          insufficientReason,
          chunkRefs,
          questions,
        };
        break;
      }

      case 'flashcards': {
        const count = isInsufficient ? 1 : requestedCount;
        const cards = Array.from({ length: count }, (_, idx) => {
          const refChunk = idx % 2 === 0 ? primaryChunk : secondaryChunk;
          return {
            topic,
            front:
              idx === 0
                ? `${langTag ? `${langTag} ` : ''}From "${sourceTitle}" (${chapter}): What primary rule or boundary check governs ${topic}?`
                : `Trap Card #${idx + 1} (${chapter}): Which mark-loss slip commonly occurs in ${topic}?`,
            back:
              idx === 0
                ? `Grounded check: ${snippet}. Verify preconditions and units before substituting numbers.`
                : 'Dropping negative branches, constant offsets, or factor-of-2 multipliers under timed pressure.',
            hint: `Check Chunk #${refChunk.chunkIndex} boundary signs.`,
            formulaLatex: idx === 0 ? '\\text{Verify Setup} \\implies \\text{Check Units}' : '\\Delta > 0 \\iff b^2 - 4ac > 0',
            sourceChunkIndex: refChunk.chunkIndex,
          };
        });
        payload = {
          title: `Flashcards${langTag}: ${chapter}`,
          chapter,
          topic,
          groundingStatus,
          insufficientReason,
          chunkRefs,
          cards,
        };
        break;
      }

      case 'study_note': {
        const sectionCount = isInsufficient ? 1 : Math.min(4, requestedCount);
        const sections = Array.from({ length: sectionCount }, (_, idx) => {
          const refChunk = idx % 2 === 0 ? primaryChunk : secondaryChunk;
          return {
            title:
              idx === 0
                ? `1. Core Concepts — ${chapter}`
                : `${idx + 1}. Mark-Loss Prevention (${topic})`,
            body: `Extracted reference summary from Chunk #${refChunk.chunkIndex}: ${refChunk.content.slice(0, 180)}. Keep sign conventions and units explicit at every step.`,
            formulaLatex: idx === 0 ? '\\text{Boundary Check}: x \\in \\text{Domain}' : '',
            trapWarning: 'Do not apply shortcuts without verifying precondition equality and qualifiers.',
            sourceChunkIndex: refChunk.chunkIndex,
          };
        });
        payload = {
          title: `Study Site${langTag}: ${chapter}`,
          chapter,
          topic,
          summary: `Synthesized for ${exam} from "${sourceTitle}" across ${chunks.length} chunk(s): ${snippet}`,
          readTimeMinutes: Math.max(2, sectionCount * 2),
          groundingStatus,
          insufficientReason,
          chunkRefs,
          definitions: [
            {
              term: topic,
              definition: `Core concept grounded in "${sourceTitle}": ${snippet}`,
            },
          ],
          keyFormulas: [
            {
              label: `${topic} Verification`,
              latex: '\\text{LHS} = \\text{RHS} \\quad (\\text{Check Signs \\& Units})',
            },
          ],
          commonMistakes: [
            {
              mistake: 'Omitting negative branches or trailing constants during quick scans.',
              correction: 'Audit domain bounds and test $x = 0$ or boundary endpoints before selecting.',
            },
          ],
          sections,
        };
        break;
      }

      case 'slide_deck': {
        const slideCount = isInsufficient ? 1 : requestedCount;
        const slides = Array.from({ length: slideCount }, (_, idx) => {
          const refChunk = idx % 2 === 0 ? primaryChunk : secondaryChunk;
          return {
            heading:
              idx === 0
                ? `Slide 1 · Core Anchor (${chapter})`
                : `Slide ${idx + 1} · Trap Audit (${topic})`,
            keyTakeaway:
              idx === 0
                ? `Reference focus: ${snippet}`
                : 'Match every final answer against explicit constraints in the prompt.',
            bulletPoints: [
              'Verify units and edge conditions before plugging values.',
              'Write the governing formula explicitly to avoid factor-of-2 drops.',
            ],
            formulaLatex: idx === 0 ? '\\text{Principle} \\to \\text{Substitution} \\to \\text{Audit}' : '',
            mistakeWatchout: 'Negative marking turns one hasty guess into a 5-mark swing.',
            sourceChunkIndex: refChunk.chunkIndex,
          };
        });
        payload = {
          title: `Revision Slides${langTag}: ${chapter}`,
          chapter,
          topic,
          subtitle: `Built for ${exam} from "${sourceTitle}" (${chunks.length} chunks)`,
          estimatedMinutes: Math.max(2, slideCount * 2),
          groundingStatus,
          insufficientReason,
          chunkRefs,
          slides,
        };
        break;
      }

      case 'infographic': {
        const nodeCount = isInsufficient ? 2 : Math.max(2, Math.min(4, requestedCount));
        const nodes = [
          {
            title: 'Source Anchor',
            metric: `Chunk #${primaryChunk.chunkIndex}`,
            detail: snippet,
            formulaLatex: '\\text{Verify Domain}',
            tone: 'cobalt' as const,
          },
          {
            title: 'Pre-Submit Guardrail',
            metric: '5-Sec Audit',
            detail: 'Check units, signs, and square-root finishes before locking an option.',
            formulaLatex: 'x = \\sqrt{x^2}',
            tone: 'terracotta' as const,
          },
          {
            title: 'Boundary Condition',
            metric: difficulty,
            detail: `Separate strict inequalities and special cases in ${chapter}.`,
            formulaLatex: 'b^2 - 4ac > 0',
            tone: 'teal' as const,
          },
          {
            title: 'Exam Application',
            metric: exam.split(' ')[0] || 'Exam',
            detail: `Convert ${topic} mistakes into repeatable fix rules.`,
            formulaLatex: '',
            tone: 'amber' as const,
          },
        ].slice(0, nodeCount);

        const relationships = nodes.slice(0, -1).map((n, idx) => ({
          fromTitle: n.title,
          toTitle: nodes[idx + 1].title,
          label: idx === 0 ? 'guards against slips' : 'feeds into check',
        }));

        payload = {
          title: `Visual Breakdown${langTag}: ${chapter}`,
          chapter,
          topic,
          subtitle: `Diagnostic map synthesized from "${sourceTitle}"`,
          layoutType: 'comparison',
          callout: `Anchor every ${topic} problem in Chunk #${primaryChunk.chunkIndex} checks before calculating.`,
          leftColumnTitle: 'Disciplined Setup',
          rightColumnTitle: 'Common Exam Trap',
          groundingStatus,
          insufficientReason,
          chunkRefs,
          nodes,
          relationships,
          comparisonRows: [
            {
              criterion: 'Approach',
              leftValue: 'Verify precondition equality first',
              rightValue: 'Jump straight into formula substitution',
            },
            {
              criterion: 'Outcome',
              leftValue: 'Consistent accuracy under time limits',
              rightValue: 'Sign flips and negative marks',
            },
          ],
        };
        break;
      }

      case 'concept_story': {
        const stages = ['Intuition', 'Formal Rule', 'Exam Twist', 'Takeaway'] as const;
        const visualCues = ['compass', 'scale', 'zap', 'shield'] as const;
        const count = isInsufficient ? 1 : Math.min(4, Math.max(1, requestedCount));
        const chapters = Array.from({ length: count }, (_, idx) => ({
          stage: stages[idx % stages.length],
          title:
            idx === 0
              ? 'Seeing the Physical Picture'
              : idx === 1
              ? 'Writing the Exact Condition'
              : idx === 2
              ? 'How Exams Disguise This'
              : 'Repeatable 5-Second Habit',
          visualCue: visualCues[idx % visualCues.length],
          caption:
            idx === 0
              ? `Panel ${idx + 1}: Check Chunk #${primaryChunk.chunkIndex} before crunching numbers.`
              : `Panel ${idx + 1}: Audit every boundary in ${chapter}.`,
          mnemonic: `CHECK-${idx + 1}: Units, Signs, Bounds (${topic})`,
          narrative:
            idx === 0
              ? `Start from the core intuition in Chunk #${primaryChunk.chunkIndex}: ${snippet}`
              : `Keep assumptions explicit for ${chapter} so timed exam twists never force a sign or constant slip.`,
          mathHighlight: idx === 1 ? 'f(-x) = -f(x) \\quad \\text{vs} \\quad f(0) \\ne 0' : '',
          trapCheck: 'Re-read the final clause and test boundary conditions before submitting.',
        }));
        payload = {
          title: `Concept Comic${langTag}: Mastering ${chapter}`,
          chapter,
          topic,
          hook: `How reading "${sourceTitle}" carefully defeats the most common ${exam} trap.`,
          readMinutes: Math.max(2, count),
          groundingStatus,
          insufficientReason,
          chunkRefs,
          chapters,
        };
        break;
      }

      case 'study_report':
      default: {
        const priorityCount = isInsufficient ? 1 : Math.min(5, requestedCount);
        payload = {
          title: `Study-Summary Report${langTag}: ${chapter}`,
          exam,
          chapter,
          topic,
          summary: `Grounded study roadmap for ${exam} synthesized from "${sourceTitle}" (${chunks.length} chunk(s)): ${snippet}`,
          groundingStatus,
          insufficientReason,
          chunkRefs,
          keyTopics: [
            {
              topic: chapter,
              importance: 'Core',
              summary: `Primary extracted focus: ${snippet}`,
            },
            {
              topic: `${topic} Trap Checks`,
              importance: 'High-Yield',
              summary: 'Verify sign conventions, factor-of-2 constants, and domain boundaries.',
            },
          ],
          prerequisites: [
            `Core algebra & unit conversions for ${ctx.subject || 'STEM'}`,
            `Familiarity with foundational definitions in "${sourceTitle}"`,
          ],
          revisionPriorities: Array.from({ length: priorityCount }, (_, idx) => ({
            priorityRank: idx + 1,
            topic: idx === 0 ? chapter : `${topic} — Drill #${idx + 1}`,
            reason:
              idx === 0
                ? 'Directly anchored in Chunk #0; highest mark-yield per minute.'
                : 'Prevents negative marking from boundary or formula-recall slips.',
            recommendedMinutes: 15 + idx * 5,
          })),
        };
        break;
      }
    }

    return {
      data: params.schema.parse(payload),
      provider: 'mock',
      modelId: this.getDefaultModel(),
    };
  }
}
