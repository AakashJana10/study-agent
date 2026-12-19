import type {
  ConceptStory,
  Flashcard,
  Infographic,
  Mistake,
  Question,
  Quiz,
  SlideDeck,
  Source,
  StudyNote,
  StudyReport,
  TestAttempt,
} from '../types';

export const demoSources: Source[] = [
  {
    id: 'src-phy-mechanics',
    title: 'Demo: Mechanics & Conservation Formula Sheet (Ch. 3–6)',
    kind: 'syllabus',
    subject: 'Physics',
    topics: ['Projectile Motion', 'Work & Energy', 'Spring Mechanics'],
    pageCount: 14,
    addedAt: '2026-12-10',
    selected: true,
    summary:
      'High-yield kinematics, work-energy theorem, and spring compression derivations with sign-convention alerts.',
    isDemo: true,
  },
  {
    id: 'src-math-calculus',
    title: 'Demo: Definite Integration & Quadratics Problem Bank',
    kind: 'question-bank',
    subject: 'Mathematics',
    topics: ['Definite Integrals', 'Quadratic Equations', 'Bayes Theorem'],
    pageCount: 22,
    addedAt: '2026-12-12',
    selected: true,
    summary:
      'Curated entrance-level problems highlighting symmetry traps, discriminant domain boundaries, and conditional probability.',
    isDemo: true,
  },
  {
    id: 'src-chem-physical',
    title: 'Demo: Physical Chemistry Equilibrium & Kinetics Notes',
    kind: 'notes',
    subject: 'Chemistry',
    topics: ['Chemical Equilibrium', 'First-Order Kinetics'],
    pageCount: 9,
    addedAt: '2026-12-14',
    selected: true,
    summary:
      'Condensed reference notes covering Kp-Kc conversion, gas stoichiometry delta-n, and half-life decay intervals.',
    isDemo: true,
  },
  {
    id: 'src-phy-circuits',
    title: 'Demo: DC Circuits & Bridge Symmetry Reference PDF',
    kind: 'pdf',
    subject: 'Physics',
    topics: ['Wheatstone Bridge', 'Equivalent Resistance'],
    pageCount: 11,
    addedAt: '2026-12-16',
    selected: false,
    summary:
      'Pattern-recognition methods for balanced bridges and symmetric resistor networks without tedious mesh loops.',
    isDemo: true,
  },
];

export const demoQuestions: Question[] = [
  {
    id: 'q-phy-1',
    sourceId: 'src-phy-mechanics',
    subject: 'Physics',
    topic: 'Projectile Motion',
    difficulty: 'Foundation',
    prompt:
      'A ball is projected from ground level with speed $u = 20\\text{ m/s}$ at an angle $\\theta = 30^\\circ$ above the horizontal. Taking $g = 10\\text{ m/s}^2$, what is the horizontal range $R$?',
    options: [
      { id: 'a', label: 'A', text: '$10\\sqrt{3}\\text{ m}$' },
      { id: 'b', label: 'B', text: '$20\\sqrt{3}\\text{ m}$' },
      { id: 'c', label: 'C', text: '$40\\text{ m}$' },
      { id: 'd', label: 'D', text: '$20\\text{ m}$' },
    ],
    correctOptionId: 'b',
    explanation:
      'Use the ground-to-ground range formula $R = \\frac{u^2 \\sin(2\\theta)}{g}$. Substituting $u = 20\\text{ m/s}$, $2\\theta = 60^\\circ$, and $g = 10\\text{ m/s}^2$ gives $R = \\frac{400 \\cdot \\sin 60^\\circ}{10} = 40 \\cdot \\frac{\\sqrt{3}}{2} = 20\\sqrt{3}\\text{ m}$.',
    commonTrap:
      'Writing $\\frac{u^2 \\sin\\theta \\cos\\theta}{g}$ without the factor of $2$ produces $10\\sqrt{3}\\text{ m}$ (Option A).',
    typicalLossReason: 'Formula Recall',
    marks: 4,
    negativeMarks: 1,
    estimatedSeconds: 60,
    isDemo: true,
  },
  {
    id: 'q-phy-2',
    sourceId: 'src-phy-mechanics',
    subject: 'Physics',
    topic: 'Work & Energy',
    difficulty: 'Standard',
    prompt:
      'A $2\\text{ kg}$ block slides from rest down a frictionless track of vertical height $h = 5\\text{ m}$ and compresses a horizontal spring of constant $k = 800\\text{ N/m}$. Taking $g = 10\\text{ m/s}^2$, what is the maximum spring compression $x$?',
    options: [
      { id: 'a', label: 'A', text: '$0.25\\text{ m}$' },
      { id: 'b', label: 'B', text: '$0.5\\text{ m}$' },
      { id: 'c', label: 'C', text: '$1.0\\text{ m}$' },
      { id: 'd', label: 'D', text: '$0.125\\text{ m}$' },
    ],
    correctOptionId: 'b',
    explanation:
      'By conservation of mechanical energy, gravitational potential energy converts entirely into elastic potential energy at maximum compression: $mgh = \\frac{1}{2}kx^2$. Thus $2 \\times 10 \\times 5 = \\frac{1}{2}(800)x^2 \\implies 100 = 400x^2 \\implies x^2 = 0.25 \\implies x = 0.5\\text{ m}$.',
    commonTrap:
      'Stopping after computing $x^2 = 0.25$ and picking $0.25\\text{ m}$ instead of taking the square root.',
    typicalLossReason: 'Calculation Slip',
    marks: 4,
    negativeMarks: 1,
    estimatedSeconds: 75,
    isDemo: true,
  },
  {
    id: 'q-math-1',
    sourceId: 'src-math-calculus',
    subject: 'Mathematics',
    topic: 'Definite Integrals',
    difficulty: 'Standard',
    prompt:
      'Evaluate the definite integral $I = \\int_{-\\pi/2}^{\\pi/2} \\left(x^3 \\cos^2 x + 2\\right)\\,dx$.',
    options: [
      { id: 'a', label: 'A', text: '$0$' },
      { id: 'b', label: 'B', text: '$\\pi$' },
      { id: 'c', label: 'C', text: '$2\\pi$' },
      { id: 'd', label: 'D', text: '$4\\pi$' },
    ],
    correctOptionId: 'c',
    explanation:
      'Split the integral into $\\int_{-\\pi/2}^{\\pi/2} x^3 \\cos^2 x\\,dx + \\int_{-\\pi/2}^{\\pi/2} 2\\,dx$. Since $f(x) = x^3 \\cos^2 x$ is an odd function ($f(-x) = -f(x)$) integrated over a symmetric interval $[-\\pi/2, \\pi/2]$, the first integral vanishes to $0$. The second integral is $2 \\times (\\pi/2 - (-\\pi/2)) = 2\\pi$.',
    commonTrap:
      'Spotting $x^3$ and assuming the whole integrand is odd, leading straight to $0$ without checking the $+2$ term.',
    typicalLossReason: 'Misread Prompt',
    marks: 4,
    negativeMarks: 1,
    estimatedSeconds: 70,
    isDemo: true,
  },
  {
    id: 'q-math-2',
    sourceId: 'src-math-calculus',
    subject: 'Mathematics',
    topic: 'Quadratic Equations',
    difficulty: 'Standard',
    prompt:
      'For which set of real values of $k$ does the quadratic equation $x^2 - (k + 2)x + (k + 5) = 0$ have two distinct real roots?',
    options: [
      { id: 'a', label: 'A', text: '$k > 4$' },
      { id: 'b', label: 'B', text: '$-4 < k < 4$' },
      { id: 'c', label: 'C', text: '$k < -4 \\text{ or } k > 4$' },
      { id: 'd', label: 'D', text: '$k \\le -4 \\text{ or } k \\ge 4$' },
    ],
    correctOptionId: 'c',
    explanation:
      'Two distinct real roots require strictly positive discriminant: $\\Delta = b^2 - 4ac > 0$. Here $(k+2)^2 - 4(1)(k+5) = k^2 + 4k + 4 - 4k - 20 = k^2 - 16 > 0$. Solving $k^2 > 16$ gives $k < -4$ or $k > 4$.',
    commonTrap:
      'Taking square roots of $k^2 > 16$ as only $k > 4$, dropping the negative branch $k < -4$, or using $\\ge$ which permits equal roots.',
    typicalLossReason: 'Conceptual Gap',
    marks: 4,
    negativeMarks: 1,
    estimatedSeconds: 80,
    isDemo: true,
  },
  {
    id: 'q-chem-1',
    sourceId: 'src-chem-physical',
    subject: 'Chemistry',
    topic: 'Chemical Equilibrium',
    difficulty: 'Foundation',
    prompt:
      'For the gas-phase equilibrium $\\text{N}_2(g) + 3\\text{H}_2(g) \\rightleftharpoons 2\\text{NH}_3(g)$, how are $K_p$ and $K_c$ related at temperature $T$?',
    options: [
      { id: 'a', label: 'A', text: '$K_p = K_c (RT)^2$' },
      { id: 'b', label: 'B', text: '$K_p = K_c (RT)^{-2}$' },
      { id: 'c', label: 'C', text: '$K_p = K_c (RT)^{-1}$' },
      { id: 'd', label: 'D', text: '$K_p = K_c$' },
    ],
    correctOptionId: 'b',
    explanation:
      'Using $K_p = K_c (RT)^{\\Delta n_g}$, compute $\\Delta n_g = n_{\\text{gaseous products}} - n_{\\text{gaseous reactants}} = 2 - (1 + 3) = -2$. Therefore, $K_p = K_c (RT)^{-2}$.',
    commonTrap:
      'Reversing the subtraction order to reactants minus products ($4 - 2 = +2$) and choosing $(RT)^2$.',
    typicalLossReason: 'Formula Recall',
    marks: 4,
    negativeMarks: 1,
    estimatedSeconds: 45,
    isDemo: true,
  },
  {
    id: 'q-chem-2',
    sourceId: 'src-chem-physical',
    subject: 'Chemistry',
    topic: 'First-Order Kinetics',
    difficulty: 'Foundation',
    prompt:
      'A first-order reaction has half-life $t_{1/2} = 20\\text{ min}$. Starting at $[A]_0 = 0.8\\text{ M}$, how much time is needed for $[A]$ to drop to $0.1\\text{ M}$?',
    options: [
      { id: 'a', label: 'A', text: '$40\\text{ min}$' },
      { id: 'b', label: 'B', text: '$60\\text{ min}$' },
      { id: 'c', label: 'C', text: '$80\\text{ min}$' },
      { id: 'd', label: 'D', text: '$160\\text{ min}$' },
    ],
    correctOptionId: 'b',
    explanation:
      'The remaining fraction is $\\frac{[A]}{[A]_0} = \\frac{0.1}{0.8} = \\frac{1}{8} = \\left(\\frac{1}{2}\\right)^3$, which corresponds to $n = 3$ half-lives ($0.8 \\to 0.4 \\to 0.2 \\to 0.1\\text{ M}$). Total time $= 3 \\times 20\\text{ min} = 60\\text{ min}$.',
    commonTrap:
      'Dividing $0.8 / 0.1 = 8$ and multiplying $8 \\times 20 = 160\\text{ min}$ instead of counting powers of $2$.',
    typicalLossReason: 'Time Pressure',
    marks: 4,
    negativeMarks: 1,
    estimatedSeconds: 50,
    isDemo: true,
  },
  {
    id: 'q-phy-3',
    sourceId: 'src-phy-circuits',
    subject: 'Physics',
    topic: 'Wheatstone Bridge',
    difficulty: 'Standard',
    prompt:
      'Four identical resistors of resistance $R = 12\\,\\Omega$ form a Wheatstone bridge, with a fifth resistor $R_5 = 24\\,\\Omega$ connected across the central bridge branch. What is the equivalent resistance across the input-output terminals?',
    options: [
      { id: 'a', label: 'A', text: '$8\\,\\Omega$' },
      { id: 'b', label: 'B', text: '$12\\,\\Omega$' },
      { id: 'c', label: 'C', text: '$24\\,\\Omega$' },
      { id: 'd', label: 'D', text: '$6\\,\\Omega$' },
    ],
    correctOptionId: 'b',
    explanation:
      'Check the bridge balance condition first: $\\frac{R_1}{R_2} = \\frac{12}{12} = 1 = \\frac{R_3}{R_4}$. Because the bridge is balanced, both ends of $R_5$ are at equal potential and zero current passes through it. Two parallel arms of $12 + 12 = 24\\,\\Omega$ each give $R_{\\text{eq}} = \\frac{24 \\times 24}{24 + 24} = 12\\,\\Omega$.',
    commonTrap:
      'Including $R_5$ in parallel or forcing delta-wye algebra when the bridge is already balanced.',
    typicalLossReason: 'Conceptual Gap',
    marks: 4,
    negativeMarks: 1,
    estimatedSeconds: 65,
    isDemo: true,
  },
  {
    id: 'q-math-3',
    sourceId: 'src-math-calculus',
    subject: 'Mathematics',
    topic: 'Bayes Theorem',
    difficulty: 'Challenge',
    prompt:
      'In a cohort, $40\\%$ of students solved Mock Set A and $60\\%$ solved Mock Set B. The pass rate is $80\\%$ for Set A and $50\\%$ for Set B. Given that a randomly selected student passed, what is the probability they solved Mock Set A?',
    options: [
      { id: 'a', label: 'A', text: '$\\frac{8}{25}$' },
      { id: 'b', label: 'B', text: '$\\frac{16}{31}$' },
      { id: 'c', label: 'C', text: '$\\frac{15}{31}$' },
      { id: 'd', label: 'D', text: '$\\frac{4}{5}$' },
    ],
    correctOptionId: 'b',
    explanation:
      'By the law of total probability, $P(\\text{Pass}) = 0.4(0.8) + 0.6(0.5) = 0.32 + 0.30 = 0.62$. By Bayes’ theorem, $P(A \\mid \\text{Pass}) = \\frac{P(A \\cap \\text{Pass})}{P(\\text{Pass})} = \\frac{0.32}{0.62} = \\frac{16}{31}$.',
    commonTrap:
      'Reporting the joint probability $P(A \\cap \\text{Pass}) = 0.32 = \\frac{8}{25}$ without dividing by $P(\\text{Pass})$.',
    typicalLossReason: 'Conceptual Gap',
    marks: 4,
    negativeMarks: 1,
    estimatedSeconds: 90,
    isDemo: true,
  },
];

export const demoQuizzes: Quiz[] = [
  {
    id: 'quiz-demo-core',
    title: 'Demo Quick Diagnostic Set (Mixed STEM)',
    subject: 'Physics',
    topic: 'High-Trap Essentials',
    description:
      'Sample 4-question diagnostic set designed to test instant answer checking, KaTeX solutions, and mark-loss tagging without any API keys.',
    difficulty: 'Standard',
    questionIds: ['q-phy-1', 'q-phy-2', 'q-math-1', 'q-chem-1'],
    estimatedMinutes: 6,
    isDemo: true,
  },
  {
    id: 'quiz-demo-math',
    title: 'Demo Mathematics Accuracy Drill',
    subject: 'Mathematics',
    topic: 'Calculus, Quadratics & Bayes',
    description:
      'Focused problem set targeting sign errors, discriminant intervals, and conditional denominators.',
    difficulty: 'Challenge',
    questionIds: ['q-math-1', 'q-math-2', 'q-math-3'],
    estimatedMinutes: 5,
    isDemo: true,
  },
  {
    id: 'quiz-demo-phy-chem',
    title: 'Demo Physics & Chemistry Speed Check',
    subject: 'Chemistry',
    topic: 'Equilibrium, Kinetics & Circuits',
    description:
      'Rapid formula recall and conceptual balance checks across kinetics, equilibrium, and bridge circuits.',
    difficulty: 'Foundation',
    questionIds: ['q-chem-1', 'q-chem-2', 'q-phy-3'],
    estimatedMinutes: 4,
    isDemo: true,
  },
];

export const demoFlashcards: Flashcard[] = [
  {
    id: 'fc-1',
    sourceId: 'src-phy-mechanics',
    subject: 'Physics',
    topic: 'Projectile Motion',
    front: 'What is the horizontal range $R$ on level ground for launch speed $u$ and angle $\\theta$?',
    back: 'Range doubles the $\\sin\\theta\\cos\\theta$ product via $\\sin(2\\theta)$: maximum range occurs at $\\theta = 45^\\circ$.',
    hint: 'Never drop the factor of 2 inside $2\\sin\\theta\\cos\\theta$.',
    formulaLatex: 'R = \\frac{u^2 \\sin(2\\theta)}{g}',
    confidence: 'shaky',
    nextReviewLabel: 'Due Today',
    isDemo: true,
  },
  {
    id: 'fc-2',
    sourceId: 'src-math-calculus',
    subject: 'Mathematics',
    topic: 'Definite Integrals',
    front: 'When does $\\int_{-a}^{a} f(x)\\,dx = 0$ hold true, and what is the common exam trap?',
    back: 'Only when the ENTIRE integrand satisfies $f(-x) = -f(x)$ and is integrable on $[-a, a]$. Split constants or even terms separately before cancelling!',
    hint: 'Check each additive term individually for $f(-x) = -f(x)$.',
    formulaLatex: '\\int_{-a}^{a} \\bigl(g_{\\text{odd}}(x) + c\\bigr)\\,dx = 2ac',
    confidence: 'new',
    nextReviewLabel: 'New Card',
    isDemo: true,
  },
  {
    id: 'fc-3',
    sourceId: 'src-chem-physical',
    subject: 'Chemistry',
    topic: 'Chemical Equilibrium',
    front: 'How do you compute $\\Delta n_g$ in $K_p = K_c(RT)^{\\Delta n_g}$?',
    back: 'Always take gaseous products minus gaseous reactants. Pure solids and pure liquids are excluded from $\\Delta n_g$.',
    hint: 'Products minus Reactants (P - R), gases only.',
    formulaLatex: '\\Delta n_g = \\sum n_{\\text{products}(g)} - \\sum n_{\\text{reactants}(g)}',
    confidence: 'got-it',
    nextReviewLabel: 'In 2 days',
    isDemo: true,
  },
  {
    id: 'fc-4',
    sourceId: 'src-math-calculus',
    subject: 'Mathematics',
    topic: 'Bayes Theorem',
    front: 'What distinguishes $P(A \\mid B)$ from $P(A \\cap B)$ in word problems?',
    back: '$P(A \\cap B)$ is the joint share of the total population; $P(A \\mid B)$ divides that joint share by $P(B)$ because the sample space shrinks to event $B$.',
    hint: 'Read phrases like "Given that..." as changing your denominator.',
    formulaLatex: 'P(A \\mid B) = \\frac{P(A \\cap B)}{P(B)}',
    confidence: 'shaky',
    nextReviewLabel: 'Due Today',
    isDemo: true,
  },
  {
    id: 'fc-5',
    sourceId: 'src-phy-circuits',
    subject: 'Physics',
    topic: 'Wheatstone Bridge',
    front: 'When can you remove the central bridge resistor $R_5$ without altering $R_{\\text{eq}}$?',
    back: 'Whenever the cross-products of opposite arms are equal ($R_1 R_4 = R_2 R_3$). Equal node potentials ensure zero current in $R_5$.',
    hint: 'Check ratio equality before touching mesh or delta-wye formulas.',
    formulaLatex: '\\frac{R_1}{R_2} = \\frac{R_3}{R_4} \\implies I_{\\text{bridge}} = 0',
    confidence: 'mastered',
    nextReviewLabel: 'In 6 days',
    isDemo: true,
  },
];

export const demoSlideDecks: SlideDeck[] = [
  {
    id: 'deck-mark-savers',
    title: 'Demo: High-Trap Formula & Symmetry Checklist',
    subject: 'Physics',
    topic: 'Mechanics & Circuits',
    subtitle: '4 concise revision slides targeting the top mark-loss triggers',
    estimatedMinutes: 4,
    isDemo: true,
    slides: [
      {
        id: 's-1',
        heading: 'Slide 1 · Projectile Range Factor-of-Two Alert',
        keyTakeaway: 'Horizontal distance uses $2\\theta$ inside sine, never $\\sin\\theta$ alone.',
        bulletPoints: [
          'Flight time $T = \\frac{2u\\sin\\theta}{g}$ doubles the ascent time.',
          'Horizontal speed remains constant at $u\\cos\\theta$ (zero horizontal acceleration).',
          'Multiplying gives $R = \\frac{2u^2\\sin\\theta\\cos\\theta}{g} = \\frac{u^2\\sin(2\\theta)}{g}$.',
        ],
        formulaLatex: 'R = \\frac{u^2\\sin(2\\theta)}{g}, \\quad H_{\\max} = \\frac{u^2\\sin^2\\theta}{2g}',
        mistakeWatchout: 'Verify angle $2\\theta$ before plugging into $\\sin(60^\\circ) = \\sqrt{3}/2$.',
      },
      {
        id: 's-2',
        heading: 'Slide 2 · Spring Energy Square-Root Finish',
        keyTakeaway: 'Always verify whether the prompt asks for $x$ or $x^2$, and include $\\frac{1}{2}$ in elastic PE.',
        bulletPoints: [
          'Equate initial energy + work by non-conservative forces to final energy.',
          'Solve symbolically for $x = \\sqrt{\\frac{2mgh}{k}}$ before substituting numbers.',
          'Check units: $\\sqrt{\\text{J}/(\\text{N/m})} = \\sqrt{\\text{m}^2} = \\text{m}$.',
        ],
        formulaLatex: 'x_{\\max} = \\sqrt{\\frac{2mgh}{k}}',
        mistakeWatchout: 'Option A traps often equal $x^2$ numerically ($0.25$ vs $0.5$).',
      },
      {
        id: 's-3',
        heading: 'Slide 3 · Balanced Wheatstone Shortcut',
        keyTakeaway: 'Spend 3 seconds checking $\\frac{R_1}{R_2} = \\frac{R_3}{R_4}$ before drawing loops.',
        bulletPoints: [
          'If balanced, remove the center resistor completely (open circuit).',
          'Sum top series pair and bottom series pair independently.',
          'Combine the two resulting parallel branches.',
        ],
        formulaLatex: 'R_1 R_4 = R_2 R_3 \\implies R_{\\text{eq}} = \\frac{(R_1+R_2)(R_3+R_4)}{R_1+R_2+R_3+R_4}',
        mistakeWatchout: 'Do not apply this shortcut if $\\frac{R_1}{R_2} \\ne \\frac{R_3}{R_4}$!',
      },
      {
        id: 's-4',
        heading: 'Slide 4 · Rapid 10-Second Pre-Submit Audit',
        keyTakeaway: 'Catching one calculation slip per test recovers up to 5 net marks (+4 gained, -1 saved).',
        bulletPoints: [
          'Re-read the final question clause ("distinct", "maximum", "given that").',
          'Sanity-check sign and order of magnitude.',
          'Tag any error immediately in Mistake Notebook with its exact root cause.',
        ],
        mistakeWatchout: 'Negative marking turns careless slips into 5-mark swings.',
      },
    ],
  },
  {
    id: 'deck-math-chem',
    title: 'Demo: Symmetry, Discriminants & Equilibrium',
    subject: 'Mathematics',
    topic: 'Algebra, Calculus & Equilibrium',
    subtitle: '3 focused slides for rapid pre-test revision',
    estimatedMinutes: 3,
    isDemo: true,
    slides: [
      {
        id: 's-mc-1',
        heading: 'Slide 1 · Split Odd and Even Terms in Symmetric Integrals',
        keyTakeaway: 'An odd polynomial term only zeroes itself—not added constants.',
        bulletPoints: [
          'Check $f(-x) = -f(x)$ term by term on $[-a, a]$.',
          'Keep constants and even functions such as $\\cos x$ or $x^2$.',
          'Double the integral over $[0, a]$ for even terms.',
        ],
        formulaLatex: '\\int_{-a}^{a} \\bigl(f_{\\text{odd}}(x) + f_{\\text{even}}(x)\\bigr)\\,dx = 2\\int_0^a f_{\\text{even}}(x)\\,dx',
        mistakeWatchout: 'Never cancel the entire integral just because the leading term is odd.',
      },
      {
        id: 's-mc-2',
        heading: 'Slide 2 · Two-Sided Inequalities for $k^2 > a^2$',
        keyTakeaway: 'Quadratic inequalities outside roots split into two open rays.',
        bulletPoints: [
          'Strict inequality ("distinct real roots") requires $\\Delta > 0$, not $\\Delta \\ge 0$.',
          'Factor $k^2 - 16 = (k-4)(k+4) > 0$ and test intervals.',
          'Confirm both $k < -4$ and $k > 4$ satisfy $\\Delta > 0$.',
        ],
        formulaLatex: 'k^2 > a^2 \\iff k \\in (-\\infty, -a) \\cup (a, \\infty)',
        mistakeWatchout: 'Writing $k > 4$ alone omits half the valid solution set.',
      },
      {
        id: 's-mc-3',
        heading: 'Slide 3 · Equilibrium $\\Delta n_g$ & Half-Life Powers',
        keyTakeaway: 'Count gaseous moles as Products minus Reactants; count half-lives in powers of $2$.',
        bulletPoints: [
          'For ammonia synthesis, $2 - 4 = -2$, so $K_p = K_c(RT)^{-2}$.',
          'Concentration $\\frac{1}{8} = (1/2)^3$ means $3$ half-lives, never $8$.',
        ],
        formulaLatex: '\\frac{[A]}{[A]_0} = \\left(\\frac{1}{2}\\right)^{t / t_{1/2}}',
        mistakeWatchout: 'Under time pressure, verify exponent vs ratio directly.',
      },
    ],
  },
];

export const demoStudyNotes: StudyNote[] = [
  {
    id: 'note-mechanics-calculus',
    title: 'Demo Study Site: Avoiding Top-5 Quantitative Exam Traps',
    subject: 'Mathematics',
    topic: 'Integrals, Quadratics & Probability',
    summary:
      'Structured study sheet combining clean definitions, worked trap warnings, and ready-to-scan formula blocks.',
    readTimeMinutes: 5,
    updatedAt: '2026-12-16',
    isDemo: true,
    definitions: [
      {
        term: 'Odd Function Parity',
        definition: 'A function satisfying $f(-x) = -f(x)$; its definite integral over any symmetric interval $[-a, a]$ equals $0$.',
      },
      {
        term: 'Strict Discriminant',
        definition: 'For $ax^2 + bx + c = 0$ with real coefficients, two distinct real roots require $\\Delta = b^2 - 4ac > 0$ strictly.',
      },
    ],
    commonMistakes: [
      {
        mistake: 'Assuming $x^3\\cos^2 x + 2$ integrates to $0$ over $[-\\pi/2, \\pi/2]$.',
        correction: 'Evaluate $f(0) = 2 \\ne 0$ and integrate the constant $+2$ over width $\\pi$ to get $2\\pi$.',
      },
      {
        mistake: 'Solving $k^2 > 16$ as only $k > 4$.',
        correction: 'Include both tails: $k < -4$ or $k > 4$.',
      },
    ],
    keyFormulas: [
      { label: 'Symmetric Interval Split', latex: '\\int_{-a}^{a} f(x)\\,dx = \\int_{-a}^{a} f_{\\text{even}}(x)\\,dx' },
      { label: 'Distinct Roots Condition', latex: '\\Delta = b^2 - 4ac > 0' },
      { label: 'Bayes Normalization', latex: 'P(A \\mid B) = \\frac{P(B \\mid A)P(A)}{P(B)}' },
    ],
    sections: [
      {
        id: 'sec-1',
        title: '1. Definite Integration on Symmetric Bounds',
        body: 'Before applying the odd-function cancellation rule, decompose the integrand into sums of pure odd and pure even components. If any constant $c \\ne 0$ sits inside the brackets, its contribution over $[-a, a]$ is $2ac$.',
        formulaLatex: '\\int_{-\\pi/2}^{\\pi/2} (x^3\\cos^2 x + 2)\\,dx = 0 + 2(\\pi) = 2\\pi',
        trapWarning:
          'Exam setters routinely pair a complicated odd expression like $x^3\\cos^2 x$ with a simple $+2$ so rushed students pick $0$.',
      },
      {
        id: 'sec-2',
        title: '2. Boundary Conditions in Discriminant Inequalities',
        body: 'Phrases like "distinct real roots" enforce strict inequality ($\\Delta > 0$), whereas "real roots" allows equal roots ($\\Delta \\ge 0$). Whenever simplifying leads to $k^2 > a^2$, factor $(k-a)(k+a) > 0$ so you never drop the negative tail.',
        formulaLatex: 'k^2 - 16 > 0 \\implies k \\in (-\\infty, -4) \\cup (4, \\infty)',
        trapWarning: 'Watch out for "equal roots" vs "distinct real roots" when choosing bracket endpoints.',
      },
      {
        id: 'sec-3',
        title: '3. Conditional Probability Denominators',
        body: 'Whenever a question says "Given that X occurred", restrict your total probability denominator strictly to $P(X)$ computed across all mutually exclusive pathways.',
        formulaLatex: 'P(A \\mid \\text{Pass}) = \\frac{P(A)P(\\text{Pass}\\mid A)}{P(A)P(\\text{Pass}\\mid A) + P(B)P(\\text{Pass}\\mid B)}',
        trapWarning: 'Do not stop at the numerator $P(A \\cap \\text{Pass})$.',
      },
    ],
  },
  {
    id: 'note-phy-chem-core',
    title: 'Demo Study Site: Conservation, Bridges & Equilibrium Essentials',
    subject: 'Physics',
    topic: 'Energy, Circuits & Equilibrium',
    summary:
      'High-yield checklist uniting energy conservation, circuit symmetry, and gas-phase equilibrium constants.',
    readTimeMinutes: 4,
    updatedAt: '2026-12-17',
    isDemo: true,
    definitions: [
      {
        term: 'Odd Function Parity',
        definition: 'A function satisfying $f(-x) = -f(x)$; its definite integral over any symmetric interval $[-a, a]$ equals $0$.',
      },
      {
        term: 'Strict Discriminant',
        definition: 'For $ax^2 + bx + c = 0$ with real coefficients, two distinct real roots require $\\Delta = b^2 - 4ac > 0$ strictly.',
      },
    ],
    commonMistakes: [
      {
        mistake: 'Assuming $x^3\\cos^2 x + 2$ integrates to $0$ over $[-\\pi/2, \\pi/2]$.',
        correction: 'Evaluate $f(0) = 2 \\ne 0$ and integrate the constant $+2$ over width $\\pi$ to get $2\\pi$.',
      },
      {
        mistake: 'Solving $k^2 > 16$ as only $k > 4$.',
        correction: 'Include both tails: $k < -4$ or $k > 4$.',
      },
    ],
    keyFormulas: [
      { label: 'Spring Compression', latex: 'mgh = \\frac{1}{2}kx^2' },
      { label: 'Kp vs Kc', latex: 'K_p = K_c(RT)^{\\Delta n_g}' },
      { label: 'First-Order Decay', latex: '[A] = [A]_0 \\left(\\frac{1}{2}\\right)^n' },
    ],
    sections: [
      {
        id: 'sec-pc-1',
        title: '1. Work-Energy Transfer to Springs',
        body: 'On frictionless tracks, intermediate path curvature does not affect speed or final compression. Only vertical drop $h$ and spring constant $k$ determine $x_{\\max}$.',
        formulaLatex: 'x_{\\max} = \\sqrt{\\frac{2mgh}{k}}',
        trapWarning: 'Remember both the factor of $1/2$ and taking the square root of $x^2$.',
      },
      {
        id: 'sec-pc-2',
        title: '2. Gas Equilibrium Stoichiometry Sign',
        body: 'Compute $\\Delta n_g$ strictly as gaseous moles on the right minus gaseous moles on the left. Negative $\\Delta n_g$ places $(RT)$ in the denominator of $K_p$.',
        formulaLatex: '\\text{N}_2 + 3\\text{H}_2 \\rightleftharpoons 2\\text{NH}_3 \\implies \\Delta n_g = 2 - 4 = -2',
        trapWarning: 'Verify arrow direction and state symbols $(g)$ vs $(s)/(l)$.',
      },
    ],
  },
];

export const demoInfographics: Infographic[] = [
  {
    id: 'info-loss-taxonomy',
    title: 'Demo Visual Map: Why Marks Actually Slip in Exams',
    subject: 'Physics',
    topic: 'Mark-Loss Diagnostics',
    subtitle: 'Identify the exact failure mode before deciding how to revise',
    layoutType: 'error-matrix',
    callout:
      'Re-reading full chapters rarely fixes Calculation Slips or Misread Prompts. Match your fix to the exact mark-loss category.',
    isDemo: true,
    relationships: [
      {
        fromTitle: 'Conceptual Gap',
        toTitle: 'Formula Recall',
        label: 'unclear boundary triggers formula slip',
      },
      {
        fromTitle: 'Formula Recall',
        toTitle: 'Calculation Slip',
        label: 'rushed recall leaves unfinished roots',
      },
      {
        fromTitle: 'Calculation Slip',
        toTitle: 'Misread Prompt / Time Pressure',
        label: 'time loss compounds final-clause errors',
      },
    ],
    nodes: [
      {
        id: 'n-1',
        title: 'Conceptual Gap',
        metric: '~35% of losses',
        detail: 'Applied the wrong physical principle or missed a validity boundary (e.g., $\\Delta > 0$ vs $\\Delta \\ge 0$).',
        formulaLatex: 'R_1 R_4 = R_2 R_3',
        tone: 'terracotta',
      },
      {
        id: 'n-2',
        title: 'Formula Recall',
        metric: '~24% of losses',
        detail: 'Dropped a factor of $2$ or $1/2$, or inverted $\\Delta n_g$ sign under recall pressure.',
        formulaLatex: 'R = \\frac{u^2 \\sin(2\\theta)}{g}',
        tone: 'cobalt',
      },
      {
        id: 'n-3',
        title: 'Calculation Slip',
        metric: '~22% of losses',
        detail: 'Correct setup, wrong arithmetic finish—such as reporting $x^2 = 0.25$ instead of $x = 0.5$.',
        formulaLatex: 'x^2 = 0.25 \\implies x = 0.5',
        tone: 'amber',
      },
      {
        id: 'n-4',
        title: 'Misread Prompt / Time Pressure',
        metric: '~19% of losses',
        detail: 'Skipped a trailing $+2$ term or miscounted $1/8$ decay steps in the final minutes.',
        formulaLatex: '\\frac{1}{8} = \\left(\\frac{1}{2}\\right)^3',
        tone: 'teal',
      },
    ],
  },
  {
    id: 'info-kp-vs-kinetics',
    title: 'Demo Comparison: Equilibrium vs First-Order Kinetics',
    subject: 'Chemistry',
    topic: 'Physical Chemistry Decisions',
    subtitle: 'Side-by-side mental model so formulas never cross-wire in mixed tests',
    layoutType: 'comparison',
    leftColumnTitle: 'Equilibrium ($K_p$ & $K_c$)',
    rightColumnTitle: 'First-Order Kinetics ($t_{1/2}$)',
    callout:
      'Equilibrium tracks final extent via $\\Delta n_g$; kinetics tracks time rate via constant $t_{1/2}$.',
    isDemo: true,
    relationships: [
      {
        fromTitle: 'Equilibrium Core',
        toTitle: 'Kinetics Core',
        label: 'tracks extent vs time rate',
      },
    ],
    nodes: [
      {
        id: 'nk-1',
        title: 'Equilibrium Core',
        metric: 'Thermodynamic Ratio',
        detail: 'Depends on temperature $T$ and net gaseous mole change $\\Delta n_g$.',
        formulaLatex: 'K_p = K_c(RT)^{\\Delta n_g}',
        tone: 'cobalt',
      },
      {
        id: 'nk-2',
        title: 'Kinetics Core',
        metric: 'Time Progression',
        detail: 'Half-life is completely independent of initial concentration $[A]_0$.',
        formulaLatex: 't_{1/2} = \\frac{\\ln 2}{k}',
        tone: 'teal',
      },
    ],
    comparisonRows: [
      {
        criterion: 'Primary Question',
        leftValue: 'How far does reaction proceed at balance?',
        rightValue: 'How fast does $[A]$ decay over time $t$?',
      },
      {
        criterion: 'Exponent / Multiplier',
        leftValue: 'Stoichiometric $\\Delta n_g = n_P - n_R$',
        rightValue: 'Number of half-lives $n = t / t_{1/2}$',
      },
      {
        criterion: 'Classic Trap',
        leftValue: 'Reversing $n_P - n_R$ sign',
        rightValue: 'Multiplying $t_{1/2}$ by concentration ratio instead of $\\log_2$',
      },
    ],
  },
];

export const demoConceptStories: ConceptStory[] = [
  {
    id: 'story-symmetry-trap',
    title: 'Demo Story: The Disappearing Integral That Kept Its Constant',
    subject: 'Mathematics',
    topic: 'Definite Integrals',
    hook: 'Why a 3-second symmetry check fooled 60% of test-takers into picking Option A ($0$).',
    readMinutes: 3,
    isDemo: true,
    chapters: [
      {
        id: 'ch-1',
        stage: 'Intuition',
        title: 'The Visual Balance Scale',
        visualCue: 'scale',
        caption: 'Panel 1: An odd curve balances around zero—until a +2 lift shifts every point up.',
        mnemonic: 'ODD + CONSTANT = CHECK f(0)',
        narrative:
          'Picture the curve $y = x^3 \\cos^2 x$ over $[-\\pi/2, \\pi/2]$. Every positive area on the right has an exact mirror negative area on the left—so their net signed area cancels to zero. Now lift the entire curve upward by $+2$ units.',
        trapCheck: 'Lifting a balanced see-saw by $+2$ across a width of $\\pi$ adds a rectangle of area $2\\pi$!',
      },
      {
        id: 'ch-2',
        stage: 'Formal Rule',
        title: 'Linearity Separates Odd from Even',
        visualCue: 'compass',
        caption: 'Panel 2: Split every sum inside [-a, a] before applying symmetry.',
        mnemonic: 'SPLIT BEFORE CANCEL',
        narrative:
          'By linearity of integration, split any sum before checking parity. Only terms where $g(-x) = -g(x)$ vanish on $[-a, a]$. Constants satisfy $h(-x) = 2 = h(x)$, making them even.',
        mathHighlight: '\\int_{-\\pi/2}^{\\pi/2} x^3\\cos^2 x\\,dx + \\int_{-\\pi/2}^{\\pi/2} 2\\,dx = 0 + 2\\pi',
        trapCheck: 'Never evaluate parity on only the first term of a bracket.',
      },
      {
        id: 'ch-3',
        stage: 'Exam Twist',
        title: 'Disguised Constants & Mixed Powers',
        narrative:
          'Exam setters also hide $+\\cos x$ or $+x^2$ beside scary odd terms like $x^5 \\sin^4 x$. Always scan from the leftmost term to the closing parenthesis.',
        trapCheck: 'Circle every additive $+$/$-$ separator inside symmetric bounds.',
      },
      {
        id: 'ch-4',
        stage: 'Takeaway',
        title: '2-Second Verification Habit',
        narrative:
          'Before bubbling $0$ on a symmetric integral, test $x = 0$: if $f(0) \\ne 0$, the integrand cannot be purely odd (since any odd continuous function must satisfy $f(0) = 0$)!',
        mathHighlight: 'f(0) = 0^3\\cos^2(0) + 2 = 2 \\ne 0 \\implies \\text{not odd!}',
        trapCheck: 'Plugging $x = 0$ instantly defeats constant-offset traps.',
      },
    ],
  },
  {
    id: 'story-wheatstone-balance',
    title: 'Demo Story: Why the Center Resistor Does Zero Work',
    subject: 'Physics',
    topic: 'Wheatstone Bridge',
    hook: 'How equal potential turns a messy 5-resistor network into mental math in 5 seconds.',
    readMinutes: 3,
    isDemo: true,
    chapters: [
      {
        id: 'ch-w-1',
        stage: 'Intuition',
        title: 'Water at Equal Height Never Flows',
        visualCue: 'scale',
        caption: 'Panel 1: Equal divider ratios put both bridge nodes at the same voltage height.',
        mnemonic: 'EQUAL RATIO = ZERO BRIDGE CURRENT',
        narrative:
          'Think of voltage as water elevation. Current only flows across the middle bridge resistor $R_5$ if one side sits higher than the other. When top and bottom dividers split total voltage identically, both middle nodes sit at the exact same height.',
        trapCheck: 'Equal potential difference = zero current, regardless of whether $R_5$ is $24\\,\\Omega$ or $2400\\,\\Omega$.',
      },
      {
        id: 'ch-w-2',
        stage: 'Formal Rule',
        title: 'The Ratio Test',
        narrative:
          'Compare the ratio of the left and right resistors in the upper branch to the lower branch. When $R_1/R_2 = R_3/R_4$, remove $R_5$ and treat top and bottom as independent series pairs in parallel.',
        mathHighlight: '\\frac{12}{12} = \\frac{12}{12} \\implies R_{\\text{eq}} = (12+12) \\parallel (12+12) = 12\\,\\Omega',
        trapCheck: 'Always verify which terminal pair is the input/output before applying symmetry.',
      },
      {
        id: 'ch-w-3',
        stage: 'Exam Twist',
        title: 'Bent Diamond Drawings',
        narrative:
          'Questions frequently draw the same 5-resistor bridge as a flattened rectangle or slanted diamond to hide the middle branch. Trace the two junction nodes explicitly.',
        trapCheck: 'Label nodes $A, B, C, D$ whenever a 5-resistor mesh looks unfamiliar.',
      },
      {
        id: 'ch-w-4',
        stage: 'Takeaway',
        title: 'Check Symmetry First, Algebra Second',
        narrative:
          'Spending 4 seconds checking bridge balance prevents three minutes of error-prone delta-wye conversions.',
        trapCheck: 'Add "Check Bridge Ratio" to your circuit problem checklist.',
      },
    ],
  },
];

export const demoAttempts: TestAttempt[] = [
  {
    id: 'att-demo-1',
    title: 'Demo Baseline Diagnostic (Mixed STEM)',
    mode: 'mock',
    subject: 'Mixed',
    startedAt: '2026-12-15T10:00:00Z',
    completedAt: '2026-12-15T10:08:20Z',
    durationSeconds: 500,
    totalMarks: 24,
    scoredMarks: 10,
    correctCount: 3,
    incorrectCount: 2,
    unansweredCount: 1,
    isDemo: true,
    questionResults: [
      {
        questionId: 'q-phy-1',
        selectedOptionId: 'a',
        isCorrect: false,
        timeSpentSeconds: 65,
        marksAwarded: -1,
        lossReason: 'Formula Recall',
      },
      {
        questionId: 'q-phy-2',
        selectedOptionId: 'b',
        isCorrect: true,
        timeSpentSeconds: 82,
        marksAwarded: 4,
      },
      {
        questionId: 'q-math-1',
        selectedOptionId: 'a',
        isCorrect: false,
        timeSpentSeconds: 55,
        marksAwarded: -1,
        lossReason: 'Misread Prompt',
      },
      {
        questionId: 'q-chem-1',
        selectedOptionId: 'b',
        isCorrect: true,
        timeSpentSeconds: 48,
        marksAwarded: 4,
      },
      {
        questionId: 'q-chem-2',
        selectedOptionId: 'b',
        isCorrect: true,
        timeSpentSeconds: 52,
        marksAwarded: 4,
      },
      {
        questionId: 'q-math-3',
        selectedOptionId: null,
        isCorrect: false,
        timeSpentSeconds: 198,
        marksAwarded: 0,
        lossReason: 'Time Pressure',
      },
    ],
  },
  {
    id: 'att-demo-2',
    title: 'Demo Follow-up Practice: Algebra & Circuits',
    mode: 'practice',
    subject: 'Mixed',
    startedAt: '2026-12-17T16:15:00Z',
    completedAt: '2026-12-17T16:21:10Z',
    durationSeconds: 370,
    totalMarks: 12,
    scoredMarks: 7,
    correctCount: 2,
    incorrectCount: 1,
    unansweredCount: 0,
    isDemo: true,
    questionResults: [
      {
        questionId: 'q-math-2',
        selectedOptionId: 'a',
        isCorrect: false,
        timeSpentSeconds: 115,
        marksAwarded: -1,
        lossReason: 'Conceptual Gap',
      },
      {
        questionId: 'q-phy-3',
        selectedOptionId: 'b',
        isCorrect: true,
        timeSpentSeconds: 70,
        marksAwarded: 4,
      },
      {
        questionId: 'q-math-3',
        selectedOptionId: 'b',
        isCorrect: true,
        timeSpentSeconds: 185,
        marksAwarded: 4,
      },
    ],
  },
];

export const demoMistakes: Mistake[] = [
  {
    id: 'mist-1',
    questionId: 'q-phy-1',
    attemptId: 'att-demo-1',
    subject: 'Physics',
    topic: 'Projectile Motion',
    questionPrompt:
      'Horizontal range $R$ for $u = 20\\text{ m/s}$ at $\\theta = 30^\\circ$ ($g = 10\\text{ m/s}^2$).',
    yourAnswer: '$10\\sqrt{3}\\text{ m}$ (dropped factor of $2$)',
    correctAnswer: '$20\\sqrt{3}\\text{ m}$',
    lossReason: 'Formula Recall',
    diagnosisNote:
      'Recalled $\\sin\\theta\\cos\\theta$ without the factor of $2$ from flight time $T = 2u\\sin\\theta/g$.',
    fixRule: 'Always write $R = \\frac{u^2 \\sin(2\\theta)}{g}$ before substituting values.',
    status: 'Needs Review',
    reviewCount: 1,
    loggedAt: '2026-12-15',
    isDemo: true,
  },
  {
    id: 'mist-2',
    questionId: 'q-math-1',
    attemptId: 'att-demo-1',
    subject: 'Mathematics',
    topic: 'Definite Integrals',
    questionPrompt:
      'Evaluate $\\int_{-\\pi/2}^{\\pi/2} (x^3\\cos^2 x + 2)\\,dx$.',
    yourAnswer: '$0$ (ignored the $+2$ term)',
    correctAnswer: '$2\\pi$',
    lossReason: 'Misread Prompt',
    diagnosisNote:
      'Focused on $x^3\\cos^2 x$ being odd and prematurely picked $0$ without checking $f(0) = 2$.',
    fixRule: 'Split every additive term on symmetric intervals and test $f(0)$ first.',
    status: 'Improving',
    reviewCount: 2,
    loggedAt: '2026-12-15',
    isDemo: true,
  },
  {
    id: 'mist-3',
    questionId: 'q-math-2',
    attemptId: 'att-demo-2',
    subject: 'Mathematics',
    topic: 'Quadratic Equations',
    questionPrompt:
      'Values of $k$ for $x^2 - (k+2)x + (k+5) = 0$ to have two distinct real roots.',
    yourAnswer: '$k > 4$',
    correctAnswer: '$k < -4 \\text{ or } k > 4$',
    lossReason: 'Conceptual Gap',
    diagnosisNote:
      'Solved $k^2 > 16$ as only positive $k > 4$, omitting the negative branch $k < -4$.',
    fixRule: 'Factor $k^2 - a^2 > 0$ into $(k-a)(k+a) > 0$ and plot both critical points.',
    status: 'Needs Review',
    reviewCount: 0,
    loggedAt: '2026-12-17',
    isDemo: true,
  },
];

export const demoStudyReports: StudyReport[] = [
  {
    id: 'report-demo-1',
    sourceId: 'src-phy-mechanics',
    title: 'Demo Study-Summary Report: Mechanics & Calculus High-Trap Priorities',
    exam: 'STEM Entrance & Mastery Prep',
    subject: 'Physics',
    chapter: 'Mechanics, Energy & Definite Integration',
    topic: 'High-Yield Revision Priorities',
    summary:
      'Diagnostic roadmap built from demonstration syllabus sheets emphasizing formula factors, energy-to-compression roots, and symmetric integration bounds.',
    keyTopics: [
      {
        topic: 'Projectile Range & Flight Time',
        importance: 'Core',
        summary: 'Relate $R = u^2 \\sin(2\\theta)/g$ cleanly without dropping the factor of $2$.',
      },
      {
        topic: 'Spring Compression Conservation',
        importance: 'High-Yield',
        summary: 'Convert $mgh = \\frac{1}{2}kx^2$ and finish with the square root for $x$.',
      },
      {
        topic: 'Symmetric Integrals & Roots',
        importance: 'Supporting',
        summary: 'Separate constant terms from odd functions and include both branches of $k^2 > a^2$.',
      },
    ],
    prerequisites: [
      'Trigonometric double-angle identity $\\sin(2\\theta) = 2\\sin\\theta\\cos\\theta$',
      'Work-energy theorem & SI unit consistency',
      'Even/odd parity checks at $x = 0$',
    ],
    revisionPriorities: [
      {
        priorityRank: 1,
        topic: 'Projectile Motion Formula Checks',
        reason: 'Recent Formula Recall slip cost -5 net swing; fast 10-minute drill recovers full marks.',
        recommendedMinutes: 15,
      },
      {
        priorityRank: 2,
        topic: 'Discriminant Inequality Tails',
        reason: 'Conceptual Gap on $k^2 > 16$ negative branch recurs in algebra problems.',
        recommendedMinutes: 20,
      },
      {
        priorityRank: 3,
        topic: 'Symmetric Bounds Integration Split',
        reason: 'Testing $f(0)$ catches constant offsets in under 3 seconds.',
        recommendedMinutes: 10,
      },
    ],
    createdAt: '2026-12-17',
    isDemo: true,
  },
];
