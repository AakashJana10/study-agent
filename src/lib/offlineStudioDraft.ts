import type { DifficultyLevel, Source, SubjectArea } from '../types';
import type { StudioDraft, StudioFormat } from './studioMappers';

export function buildOfflineStudioDraft(input: {
  source: Source;
  format: StudioFormat;
  exam: string;
  subject: SubjectArea;
  chapter: string;
  topic: string;
  language: string;
  difficulty: DifficultyLevel;
  itemCount: number;
}): StudioDraft {
  const count = Math.min(6, Math.max(1, input.itemCount));
  const chapter = input.chapter.trim() || input.source.topics[0] || input.source.title;
  const topic = input.topic.trim() || chapter;
  const summaryClean = (input.source.summary || '').trim();
  const meaningfulLen = summaryClean.replace(/\s+/g, '').length;
  const isInsufficient = meaningfulLen < 35;
  const groundingStatus = isInsufficient ? 'insufficient_source' : 'grounded';
  const insufficientReason = isInsufficient
    ? `Source "${input.source.title}" has very sparse text (${meaningfulLen} chars). Add fuller notes or upload a PDF/TXT/MD document rather than relying on incomplete summaries.`
    : '';
  const langTag = input.language !== 'English' ? ` [${input.language}]` : '';
  const chunkRefs = [
    {
      chunkIndex: 0,
      pageNumber: input.source.pageCount ? 1 : null,
      excerpt: summaryClean.slice(0, 140) || input.source.title,
    },
  ];

  let payload: Record<string, unknown>;

  if (input.format === 'quiz') {
    const qCount = isInsufficient ? 1 : count;
    payload = {
      title: `Generated Practice${langTag}: ${chapter}`,
      chapter,
      topic,
      description: `Offline ${input.difficulty} quiz (${input.exam}) grounded in "${input.source.title}".`,
      estimatedMinutes: Math.max(3, qCount * 2),
      groundingStatus,
      insufficientReason,
      chunkRefs,
      questions: Array.from({ length: qCount }, (_, idx) => ({
        id: `q-offline-${Date.now()}-${idx}`,
        sourceId: input.source.id,
        subject: input.subject,
        chapter,
        topic,
        difficulty: input.difficulty,
        prompt: isInsufficient
          ? `Source Check (${input.source.title}): What action prevents ungrounded guessing for ${chapter}?`
          : `Grounded Drill (${chapter}, Q${idx + 1}): Which verification rule directly prevents mark loss in "${summaryClean.slice(0, 80)}"?`,
        options: [
          { id: 'a', label: 'A', text: 'Skip domain and unit checks to save 5 seconds' },
          {
            id: 'b',
            label: 'B',
            text: isInsufficient
              ? 'Attach complete chapter notes or textbook text before drilling'
              : `Verify boundary conditions, sign conventions, and exact target quantity (${topic})`,
          },
          { id: 'c', label: 'C', text: 'Apply symmetry cancellation to constant terms too' },
          { id: 'd', label: 'D', text: 'Substitute values before checking preconditions' },
        ],
        correctOptionId: 'b',
        explanation: isInsufficient
          ? insufficientReason
          : `Grounded in Chunk #0 of "${input.source.title}": checking domain bounds and signs prevents negative marking.`,
        commonTrap: 'Stopping at an intermediate quantity like $x^2$ instead of solving for $x$.',
        typicalLossReason: idx % 2 === 0 ? 'Conceptual Gap' : 'Misread Prompt',
        marks: 4,
        negativeMarks: 1,
        estimatedSeconds: 60,
        sourceChunkIndex: 0,
        isDemo: false,
      })),
    };
  } else if (input.format === 'flashcards') {
    const cCount = isInsufficient ? 1 : count;
    payload = {
      title: `Flashcards${langTag}: ${chapter}`,
      chapter,
      topic,
      groundingStatus,
      insufficientReason,
      chunkRefs,
      cards: Array.from({ length: cCount }, (_, idx) => ({
        topic,
        front: `Card #${idx + 1} (${chapter}): What primary rule or boundary check governs ${topic}?`,
        back: `Verify units, factor-of-2 / 1/2 constants, and domain inequalities from "${input.source.title}".`,
        hint: 'Take 3 seconds for a boundary & unit audit.',
        formulaLatex: '\\text{Setup} \\to \\text{Units} \\to \\text{Boundary Check}',
        sourceChunkIndex: 0,
      })),
    };
  } else if (input.format === 'study_note') {
    const sCount = isInsufficient ? 1 : Math.min(4, count);
    payload = {
      title: `Study Site${langTag}: ${chapter}`,
      chapter,
      topic,
      summary: `Built offline for ${input.exam} from "${input.source.title}": ${summaryClean}`,
      readTimeMinutes: Math.max(2, sCount * 2),
      groundingStatus,
      insufficientReason,
      chunkRefs,
      definitions: [
        {
          term: topic,
          definition: `Key principle from "${input.source.title}": ${summaryClean || topic}.`,
        },
      ],
      keyFormulas: [
        {
          label: 'Verification Check',
          latex: '\\text{Check Units} \\;\\&\\; \\text{Boundary Conditions}',
        },
      ],
      commonMistakes: [
        {
          mistake: 'Dropping negative branches or trailing constant terms under time pressure.',
          correction: 'Test $x = 0$ and verify both tails of $k^2 > a^2$ before locking an answer.',
        },
      ],
      sections: Array.from({ length: sCount }, (_, idx) => ({
        title: `${idx + 1}. ${idx === 0 ? chapter : `${topic} Trap Checks`}`,
        body: `Synthesized offline from "${input.source.title}". Check sign conventions, denominator conditions, and symmetric bounds before locking your option.`,
        formulaLatex: idx === 0 ? '\\Delta_{\\text{distinct}} = b^2 - 4ac > 0' : '',
        trapWarning: 'Re-read the final question clause for qualifiers like "distinct", "maximum", or "given that".',
        sourceChunkIndex: 0,
      })),
    };
  } else if (input.format === 'slide_deck') {
    const sCount = isInsufficient ? 1 : count;
    payload = {
      title: `Revision Slides${langTag}: ${chapter}`,
      chapter,
      topic,
      subtitle: `Offline quick-scan deck (${input.exam}) from "${input.source.title}"`,
      estimatedMinutes: Math.max(2, sCount * 2),
      groundingStatus,
      insufficientReason,
      chunkRefs,
      slides: Array.from({ length: sCount }, (_, idx) => ({
        heading: `Slide ${idx + 1} · ${idx === 0 ? chapter : 'Trap Audit'}`,
        keyTakeaway:
          idx === 0
            ? `Write the governing equation and domain constraints for ${chapter} first.`
            : 'Match your computed value against the exact target asked in the prompt.',
        bulletPoints: [
          'Audit SI units and factor-of-2 constants.',
          'Check strict vs inclusive boundary conditions.',
        ],
        formulaLatex: idx === 0 ? '\\text{Principle} \\to \\text{Substitution} \\to \\text{Check}' : '',
        mistakeWatchout: 'Rushing arithmetic before checking sign rules costs -1 negative marks.',
        sourceChunkIndex: 0,
      })),
    };
  } else if (input.format === 'infographic') {
    const nCount = isInsufficient ? 2 : Math.max(2, Math.min(4, count));
    const nodes = [
      {
        title: 'Precondition Check',
        metric: 'Step 1',
        detail: `Verify domain, signs, and units for ${chapter}.`,
        formulaLatex: '\\text{LHS} = \\text{RHS}',
        tone: 'cobalt',
      },
      {
        title: 'Trap Guardrail',
        metric: 'Step 2',
        detail: 'Check square roots, negative branches, and final clause qualifiers.',
        formulaLatex: 'x^2 > a^2 \\iff |x| > a',
        tone: 'terracotta',
      },
      {
        title: 'Formula Anchor',
        metric: input.difficulty,
        detail: `Anchor calculations in "${input.source.title}".`,
        formulaLatex: '',
        tone: 'teal',
      },
      {
        title: 'Exam Check',
        metric: input.exam.split(' ')[0] || 'Exam',
        detail: 'Audit units before bubbling final choice.',
        formulaLatex: '',
        tone: 'amber',
      },
    ].slice(0, nCount);
    payload = {
      title: `Diagnostic Infographic${langTag}: ${chapter}`,
      chapter,
      topic,
      subtitle: `Visual concept map from "${input.source.title}"`,
      layoutType: 'comparison',
      callout: `Verify governing preconditions in ${chapter} before substituting numbers.`,
      leftColumnTitle: 'Disciplined Setup',
      rightColumnTitle: 'Common Exam Slip',
      groundingStatus,
      insufficientReason,
      chunkRefs,
      nodes,
      relationships: nodes.slice(0, -1).map((n, idx) => ({
        fromTitle: n.title,
        toTitle: nodes[idx + 1].title,
        label: 'leads to check',
      })),
      comparisonRows: [
        {
          criterion: 'Workflow',
          leftValue: 'Write full equation first',
          rightValue: 'Mental shortcut with dropped constants',
        },
      ],
    };
  } else if (input.format === 'concept_story') {
    const stages = ['Intuition', 'Formal Rule', 'Exam Twist', 'Takeaway'] as const;
    const cues = ['compass', 'scale', 'zap', 'shield'] as const;
    const pCount = isInsufficient ? 1 : Math.min(4, count);
    payload = {
      title: `Concept Comic${langTag}: ${chapter}`,
      chapter,
      topic,
      hook: `Why careful precondition checks beat rushed shortcuts in "${input.source.title}".`,
      readMinutes: Math.max(2, pCount),
      groundingStatus,
      insufficientReason,
      chunkRefs,
      chapters: Array.from({ length: pCount }, (_, idx) => ({
        stage: stages[idx % stages.length],
        title:
          idx === 0
            ? 'Physical & Logical Picture'
            : idx === 1
            ? 'Exact Condition'
            : idx === 2
            ? 'Where Marks Slip'
            : 'Repeatable Fix Rule',
        visualCue: cues[idx % cues.length],
        caption: `Panel ${idx + 1}: Check ${chapter} bounds before substituting.`,
        mnemonic: `AUDIT-${idx + 1}: Units, Signs, Bounds`,
        narrative: `Examine extreme cases and domain conditions in ${chapter} before crunching numbers.`,
        mathHighlight: idx === 1 ? 'b^2 - 4ac > 0' : '',
        trapCheck: 'Re-read the final question phrase word-for-word.',
      })),
    };
  } else {
    const rCount = isInsufficient ? 1 : Math.min(5, count);
    payload = {
      title: `Study-Summary Report${langTag}: ${chapter}`,
      exam: input.exam,
      chapter,
      topic,
      summary: `Offline study roadmap for ${input.exam} grounded in "${input.source.title}": ${summaryClean}`,
      groundingStatus,
      insufficientReason,
      chunkRefs,
      keyTopics: [
        {
          topic: chapter,
          importance: 'Core',
          summary: summaryClean || `Primary scope for ${chapter}`,
        },
        {
          topic: `${topic} Trap Checks`,
          importance: 'High-Yield',
          summary: 'Verify signs, boundary inequalities, and factor-of-2 constants.',
        },
      ],
      prerequisites: [
        `Core ${input.subject} definitions and SI unit conversions`,
        `Background from "${input.source.title}"`,
      ],
      revisionPriorities: Array.from({ length: rCount }, (_, idx) => ({
        priorityRank: idx + 1,
        topic: idx === 0 ? chapter : `${topic} — Practice #${idx + 1}`,
        reason:
          idx === 0
            ? 'Core source topic; establish formula & boundary checklist first.'
            : 'Targeted trap drill to prevent negative marking.',
        recommendedMinutes: 15 + idx * 5,
      })),
    };
  }

  return {
    sourceId: input.source.id,
    format: input.format,
    exam: input.exam,
    subject: input.subject,
    chapter,
    topic,
    language: input.language,
    difficulty: input.difficulty,
    providerUsed: 'mock',
    modelId: 'offline-local-mock',
    fallbackUsed: false,
    attempts: 1,
    groundingStatus,
    insufficientReason,
    chunkRefs,
    payload,
  };
}
