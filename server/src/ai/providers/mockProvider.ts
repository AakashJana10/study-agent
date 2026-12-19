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
      kind?: 'generate' | 'diagnose';
      format?: GenerateFormat;
      sourceTitle?: string;
      subject?: string;
      topic?: string;
      difficulty?: 'Foundation' | 'Standard' | 'Challenge';
      questionCount?: number;
      chunks?: ExtractedChunkInput[];
      yourAnswer?: string;
      correctAnswer?: string;
    };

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
    const topic = ctx.topic || 'Source Mastery Check';
    const sourceTitle = ctx.sourceTitle || 'Uploaded Study Source';
    const difficulty = ctx.difficulty || 'Standard';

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
        const count = Math.min(4, Math.max(1, ctx.questionCount ?? 2));
        const questions = Array.from({ length: count }, (_, idx) => {
          const refChunk = idx % 2 === 0 ? primaryChunk : secondaryChunk;
          const refSnippet = refChunk.content
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 90);
          return {
            prompt: `Based on "${sourceTitle}" (${topic}, Q${idx + 1}): Which check prevents the common trap highlighted in "${refSnippet}"?`,
            topic,
            difficulty,
            options: [
              { id: 'a', label: 'A', text: 'Skip unit and sign verification to save time' },
              {
                id: 'b',
                label: 'B',
                text: `Verify boundary conditions and conserved quantities (${topic})`,
              },
              { id: 'c', label: 'C', text: 'Assume symmetric cancellation applies to constants too' },
              { id: 'd', label: 'D', text: 'Reverse products and reactants before applying exponents' },
            ],
            correctOptionId: 'b',
            explanation: `Chunk #${refChunk.chunkIndex} emphasizes verifying governing conditions explicitly (${refSnippet}). Applying $R_1 R_4 = R_2 R_3$ or checking boundary signs avoids premature assumptions.`,
            commonTrap: 'Rushing past boundary conditions or sign checks under exam pressure.',
            typicalLossReason: idx % 2 === 0 ? 'Conceptual Gap' : 'Formula Recall',
            sourceChunkIndex: refChunk.chunkIndex,
          };
        });
        payload = {
          title: `Generated Practice: ${topic}`,
          topic,
          description: `Structured practice quiz built from ${chunks.length} extracted chunk(s) of "${sourceTitle}".`,
          estimatedMinutes: Math.max(3, count * 2),
          chunkRefs,
          questions,
        };
        break;
      }

      case 'flashcards': {
        payload = {
          topic,
          chunkRefs,
          cards: [
            {
              topic,
              front: `From "${sourceTitle}": What primary rule or boundary check governs ${topic}?`,
              back: `Key excerpt check: ${snippet}. Always verify assumptions before substituting numerical values.`,
              hint: `Check Chunk #${primaryChunk.chunkIndex} for boundary signs.`,
              formulaLatex: '\\text{Verify Setup} \\implies \\text{Check Units}',
              sourceChunkIndex: primaryChunk.chunkIndex,
            },
            {
              topic,
              front: `Which mark-loss trap commonly occurs when revising ${topic}?`,
              back: 'Dropping negative branches, constant offsets, or factor-of-2 multipliers in standard equations.',
              hint: 'Audit each term separately.',
              formulaLatex: '\\Delta > 0 \\iff b^2 - 4ac > 0',
              sourceChunkIndex: secondaryChunk.chunkIndex,
            },
          ],
        };
        break;
      }

      case 'study_note': {
        payload = {
          title: `Study Site: ${topic}`,
          topic,
          summary: `Synthesized from "${sourceTitle}" across ${chunks.length} chunk(s): ${snippet}`,
          readTimeMinutes: 4,
          chunkRefs,
          keyFormulas: [
            {
              label: `${topic} Verification`,
              latex: '\\text{LHS} = \\text{RHS} \\quad (\\text{Check Signs \\& Units})',
            },
          ],
          sections: [
            {
              title: `1. Core Concepts from ${sourceTitle}`,
              body: `Extracted reference summary: ${snippet}. Keep assumptions explicit at every algebraic step.`,
              formulaLatex: '\\text{Boundary Check}: x \\in \\text{Domain}',
              trapWarning: 'Do not apply shortcuts without verifying precondition equality.',
              sourceChunkIndex: primaryChunk.chunkIndex,
            },
            {
              title: '2. High-Frequency Mark-Loss Prevention',
              body: `Review Chunk #${secondaryChunk.chunkIndex} carefully before solving timed problems to eliminate sign flips and misread constraints.`,
              formulaLatex: '',
              trapWarning: 'Re-read qualifiers such as "distinct", "maximum", or "given that".',
              sourceChunkIndex: secondaryChunk.chunkIndex,
            },
          ],
        };
        break;
      }

      case 'slide_deck': {
        payload = {
          title: `Revision Slides: ${topic}`,
          topic,
          subtitle: `Built from "${sourceTitle}" (${chunks.length} chunks)`,
          estimatedMinutes: 4,
          chunkRefs,
          slides: [
            {
              heading: `Slide 1 · Core Anchor (${topic})`,
              keyTakeaway: `Reference focus: ${snippet}`,
              bulletPoints: [
                'Verify units and edge conditions first.',
                'Write the complete governing equation before substituting numbers.',
              ],
              formulaLatex: '\\text{Principle} \\to \\text{Substitution} \\to \\text{Audit}',
              mistakeWatchout: 'Skipping symbolic simplification causes avoidable arithmetic slips.',
              sourceChunkIndex: primaryChunk.chunkIndex,
            },
            {
              heading: 'Slide 2 · 10-Second Trap Audit',
              keyTakeaway: 'Match every final answer against constraints in the prompt.',
              bulletPoints: [
                'Check whether the question asks for $x$ or $x^2$.',
                'Check negative roots and excluded domain endpoints.',
              ],
              formulaLatex: '',
              mistakeWatchout: 'Negative marking turns one hasty guess into a 5-mark swing.',
              sourceChunkIndex: secondaryChunk.chunkIndex,
            },
          ],
        };
        break;
      }

      case 'infographic': {
        payload = {
          title: `Visual Breakdown: ${topic}`,
          topic,
          subtitle: `Diagnostic map synthesized from "${sourceTitle}"`,
          layoutType: 'comparison',
          callout: `Anchor every ${topic} problem in Chunk #${primaryChunk.chunkIndex} checks before calculating.`,
          leftColumnTitle: 'Standard Setup',
          rightColumnTitle: 'Common Exam Trap',
          chunkRefs,
          nodes: [
            {
              title: 'Primary Concept',
              metric: `Chunk #${primaryChunk.chunkIndex}`,
              detail: snippet,
              formulaLatex: '\\text{Verify Domain}',
              tone: 'cobalt',
            },
            {
              title: 'Error Guardrail',
              metric: 'Pre-Submit Check',
              detail: 'Audit units, signs, and square-root finishes before locking an option.',
              formulaLatex: 'x = \\sqrt{x^2}',
              tone: 'terracotta',
            },
          ],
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

      case 'concept_story':
      default: {
        payload = {
          title: `Concept Story: Mastering ${topic}`,
          topic,
          hook: `How reading "${sourceTitle}" carefully defeats the most common exam trap.`,
          readMinutes: 3,
          chunkRefs,
          chapters: [
            {
              stage: 'Intuition',
              title: 'Seeing the Physical / Logical Picture',
              narrative: `Start from the core intuition in Chunk #${primaryChunk.chunkIndex}: ${snippet}`,
              mathHighlight: '',
              trapCheck: 'Ask what happens at extreme or boundary values.',
            },
            {
              stage: 'Formal Rule',
              title: 'Writing the Exact Condition',
              narrative: `Translate the intuition into an exact equation or inequality without dropping constants.`,
              mathHighlight: 'f(-x) = -f(x) \\quad \\text{vs} \\quad f(0) \\ne 0',
              trapCheck: 'Check every additive term separately.',
            },
            {
              stage: 'Exam Twist',
              title: 'How Questions Disguise This',
              narrative: 'Timed exams embed trailing constants or reversed ratios to catch rushed reading.',
              mathHighlight: '',
              trapCheck: 'Re-read the final clause before selecting an option.',
            },
            {
              stage: 'Takeaway',
              title: 'Repeatable 5-Second Habit',
              narrative: `Log any slip in Mistake Notebook with a concrete prevention rule tied to ${topic}.`,
              mathHighlight: '\\text{Check} \\to \\text{Confirm} \\to \\text{Submit}',
              trapCheck: 'One prevention rule prevents repeating the same mark loss.',
            },
          ],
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
