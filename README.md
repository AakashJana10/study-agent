# ExamMastery

ExamMastery is a responsive exam-preparation web application focused on **active problem practice**, **pinpointing why marks were lost**, and **structured mistake revision**. It operates completely offline out of the box using clearly labelled demonstration data—with **zero audio lectures, video lectures, or live classes**.

## Tech Stack

- **Frontend:** React 19, Vite, TypeScript, Tailwind CSS v4, React Router
- **Visualization & Learning Tools:** Recharts, KaTeX, Framer Motion, Embla Carousel, Lucide React
- **Testing:** Vitest, React Testing Library, jsdom

## Routes

- `/` — Home (ExamMastery 3-step revision loop & workspace hub)
- `/dashboard` — Readiness & Mark-Loss Dashboard
- `/sources` — Syllabus & Question Sources
- `/ai-studio` — Text & Visual Study Studio
- `/practice` — Practice Quiz with instant answer checking, KaTeX explanations & mistake logging
- `/mock-tests` — Timed Mock Tests with negative marking & question navigator
- `/results` — Attempt Results & Mark-Loss Review
- `/flashcards` — Active Recall Flashcards
- `/revision-slides` — Embla Carousel Revision Slide Decks
- `/notes` — Notes / Study Sites with formula box
- `/infographics` — Diagnostic Infographics & live mark-loss footprint
- `/concept-stories` — Intuition-first Concept Stories
- `/mistakes` — Mistake Notebook (filter by root loss cause & track resolution)
- `/reports` — Mark-Loss & Mastery Reports
- `/settings` — Preferences, Environment Config readout & Demo Reset

## Environment Configuration

Copy `.env.example` to `.env.local` if you want to override defaults. No API key is required for demonstration mode.

```bash
cp .env.example .env.local
```

## Commands

```bash
npm install
npm run dev
npm run build
npm test
```
