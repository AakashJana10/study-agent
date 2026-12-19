import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  BookMarked,
  BookOpenText,
  CheckCircle2,
  Layers,
  Network,
  NotebookPen,
  Presentation,
  ShieldCheck,
  Sparkles,
  Target,
  Timer,
} from 'lucide-react';
import { DemoBadge, PageHeader, StatCard } from '../components/States';
import { useStudy } from '../context/StudyContext';

export function HomePage() {
  const { questions, mistakes, flashcards, attempts } = useStudy();
  const unresolvedMistakes = mistakes.filter((m) => m.status !== 'Resolved').length;
  const dueFlashcards = flashcards.filter(
    (fc) => fc.confidence === 'new' || fc.confidence === 'shaky'
  ).length;
  const latestAttempt = attempts[0];

  const studioTools = [
    {
      to: '/practice',
      title: 'Instant Practice Quiz',
      desc: 'Check answers immediately with step-by-step KaTeX explanations and trap warnings.',
      icon: Target,
      badge: 'Core Loop',
    },
    {
      to: '/mistakes',
      title: 'Mistake Notebook',
      desc: 'Categorise marks lost by Conceptual Gap, Calculation Slip, Formula Recall, or Time Pressure.',
      icon: BookMarked,
      badge: `${unresolvedMistakes} open`,
    },
    {
      to: '/mock-tests',
      title: 'Timed Mock Tests',
      desc: 'Simulate exam pacing with negative marking and automatic mark-loss breakdown.',
      icon: Timer,
      badge: 'Timed',
    },
    {
      to: '/flashcards',
      title: 'Active Recall Flashcards',
      desc: 'Flip high-yield formula cards and track confidence from Shaky to Mastered.',
      icon: Layers,
      badge: `${dueFlashcards} due`,
    },
    {
      to: '/revision-slides',
      title: 'Revision Slide Decks',
      desc: 'Swipeable concise visual checklists designed for final-hour formula review.',
      icon: Presentation,
      badge: 'Carousel',
    },
    {
      to: '/notes',
      title: 'Notes & Study Sites',
      desc: 'Structured equation sheets and exam-trap callouts organized for rapid scanning.',
      icon: NotebookPen,
      badge: 'Structured',
    },
    {
      to: '/infographics',
      title: 'Diagnostic Infographics',
      desc: 'Compare paired concepts and visualise where marks slip across question types.',
      icon: Network,
      badge: 'Visual',
    },
    {
      to: '/concept-stories',
      title: 'Concept Stories',
      desc: 'Intuition-first narrative walkthroughs showing why common exam traps work.',
      icon: BookOpenText,
      badge: 'Walkthrough',
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="ExamMastery Workspace"
        title="Turn every lost mark into a repeatable exam edge."
        description="A calm, focused study desk built purely for active problem practice, root-cause mark-loss diagnosis, and structured mistake revision—with zero video lectures or passive streams."
        actions={
          <>
            <Link
              to="/practice"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#D95D39] px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#B84422]"
            >
              <span>Start Demo Practice</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/mistakes"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E4DFD3] bg-white px-4 py-2.5 text-sm font-semibold text-[#141B29] transition hover:bg-[#F3EFE6]"
            >
              <BookMarked className="h-4 w-4 text-[#D95D39]" aria-hidden="true" />
              <span>Review Mistakes ({unresolvedMistakes})</span>
            </Link>
          </>
        }
      />

      {/* Editorial Hero Three-Step Loop */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        aria-label="ExamMastery 3-step method"
        className="rounded-3xl border border-[#E4DFD3] bg-white p-6 shadow-xs sm:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEAE0] pb-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[#13795B]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#141B29]">
              The ExamMastery 3-Step Revision Loop
            </h2>
          </div>
          <DemoBadge label="Works Without API Keys" />
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-[#E4DFD3] bg-[#FAF8F4] p-5">
            <span className="font-mono text-xs font-bold text-[#D95D39]">01 / PRACTISE</span>
            <h3 className="mt-2 text-lg font-bold text-[#141B29]">
              Solve & Check Instantly
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#525C6E]">
              Attempt curated demonstration problems with real exam marking and instant
              step-by-step KaTeX explanations.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E4DFD3] bg-[#FAF8F4] p-5">
            <span className="font-mono text-xs font-bold text-[#2B59C3]">
              02 / DIAGNOSE
            </span>
            <h3 className="mt-2 text-lg font-bold text-[#141B29]">
              Pinpoint Why Marks Dropped
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#525C6E]">
              Tag every error as a Conceptual Gap, Calculation Slip, Formula Recall lapse,
              Misread Prompt, or Time Pressure.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E4DFD3] bg-[#FAF8F4] p-5">
            <span className="font-mono text-xs font-bold text-[#13795B]">03 / REVISE</span>
            <h3 className="mt-2 text-lg font-bold text-[#141B29]">
              Close Leaks Permanently
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#525C6E]">
              Convert weak points into targeted flashcards, slides, concept stories, and
              fixed rules inside your Mistake Notebook.
            </p>
          </div>
        </div>
      </motion.section>

      {/* Quick Telemetry */}
      <section aria-label="Study snapshot metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Demo Questions Ready"
          value={questions.length}
          hint="Physics, Mathematics & Chemistry"
          icon={<CheckCircle2 className="h-4 w-4 text-[#13795B]" />}
          tone="teal"
        />
        <StatCard
          label="Open Mistakes to Fix"
          value={unresolvedMistakes}
          hint="Tagged with root loss causes"
          icon={<BookMarked className="h-4 w-4 text-[#D95D39]" />}
          tone="terracotta"
        />
        <StatCard
          label="Flashcards Due"
          value={dueFlashcards}
          hint="Active recall queue"
          icon={<Layers className="h-4 w-4 text-[#2B59C3]" />}
          tone="cobalt"
        />
        <StatCard
          label="Latest Attempt Score"
          value={
            latestAttempt
              ? `${latestAttempt.scoredMarks}/${latestAttempt.totalMarks}`
              : '—'
          }
          hint={latestAttempt ? latestAttempt.title : 'Take your first quiz'}
          icon={<BarChart3 className="h-4 w-4 text-[#141B29]" />}
        />
      </section>

      {/* Tool Grid */}
      <section aria-label="Study workspaces">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-[#141B29]">
              All Practice & Revision Workspaces
            </h2>
            <p className="text-sm text-[#525C6E]">
              Text, math, visual diagnostics, and active drills—built for rapid exam prep.
            </p>
          </div>
          <Link
            to="/ai-studio"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2B59C3] hover:underline"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>Open AI Studio</span>
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {studioTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <Link
                key={tool.to}
                to={tool.to}
                className="study-card group flex flex-col justify-between p-5 transition hover:-translate-y-0.5 hover:border-[#141B29]/30 hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F3EFE6] text-[#141B29] transition group-hover:bg-[#141B29] group-hover:text-white">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span className="rounded-full bg-[#FAF8F4] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#525C6E] border border-[#E4DFD3]">
                      {tool.badge}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-[#141B29]">
                    {tool.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#525C6E]">
                    {tool.desc}
                  </p>
                </div>
                <div className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#D95D39]">
                  <span>Open workspace</span>
                  <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
