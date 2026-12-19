# ExamMastery

ExamMastery is a full-stack, text-and-diagram exam-preparation web application built around **active problem practice**, **diagnosing mark-loss patterns**, and **spaced mistake revision**—with **zero audio lectures, video lectures, or live classes**.

It works completely out of the box in offline demonstration mode, or backed by the Express API server, Supabase Auth + Postgres (with Row-Level Security), Gemini, and Groq.

---

## Key Capabilities

- **Sources & Document Ingestion (`/sources`):** Upload PDF, TXT, or Markdown study material (`MAX_UPLOAD_BYTES`, default 5 MB), inspect bounded extracted text chunks, detect empty/scanned PDFs (`SCANNED_PDF_UNSUPPORTED`), and isolate untrusted upload text from system prompts.
- **Grounded AI Studio (`/ai-studio`):** Generate and preview/edit/save 7 validated structured artifacts—**Quizzes**, **Flashcards**, **Revision Slides**, **Notes / Study Sites**, **SVG Infographics**, **Concept Stories / Comics**, and **Study-Summary Reports**—with KaTeX formula rendering, `insufficient_source` honesty checks, duplicate-call avoidance, request cancellation, API usage notices, and `AI-generated—verify before studying` labels.
- **Interactive Learning Modules:** Practice quizzes with confidence tagging & bookmarking (`/practice`), flip flashcards (`/flashcards`), swipeable Embla revision decks (`/revision-slides`), structured notes (`/notes`), reusable SVG infographics (`/infographics`), comic concept stories (`/concept-stories`), and summary reports (`/reports`).
- **Timed Mock Tests (`/mock-tests`):** Configurable duration, optional negative marking, per-question timer tracking, question palette (answered/unanswered/marked-for-review), `localStorage` reload recovery, Escape-accessible confirmation modal, and auto-submit on timer expiry without duplicate submissions.
- **Deterministic Results, Mistake Notebook & Dashboard (`/results`, `/mistakes`, `/dashboard`):** 100% code-calculated scores, chapter-wise accuracy, auto-logged mistakes with custom tags (`Concept Gap`, `Calculation Error`, `Misread Question`, `Time Shortage`, `Guess`), manual skipped-question logging, personalized mistake revision tests, configurable `1 -> 3 -> 7` day spaced reviews (mastery after 2 consecutive correct attempts), study streak, weak-chapter alerts, and printable performance reports.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Recharts, KaTeX, Framer Motion, Embla Carousel, Lucide React
- **Backend:** Node.js, Express 5, Zod, Helmet, CORS, Express Rate Limit, Multer, `unpdf`, `@google/genai`, `groq-sdk`, `@supabase/supabase-js`
- **Database & Auth:** Supabase Auth + PostgreSQL + Storage + Row-Level Security (RLS)
- **Testing:** Vitest, React Testing Library, Supertest, jsdom, Playwright, ESLint

---

## Prerequisites

- **Node.js** `20.x` or later and **npm** `10.x` or later
- *(Optional)* A **Supabase** project for persistent multi-user auth, Postgres, and private file storage
- *(Optional)* **Gemini** (`@google/genai`) and/or **Groq** API keys for live AI generation (not needed in Mock AI mode)
- *(Optional)* Google Chrome installed locally (used by Playwright via `channel: 'chrome'`)

---

## 1. Local Installation & Quick Start (Zero-Key Mock Mode)

ExamMastery runs immediately with zero API keys or external database setup:

```bash
cd study-agent
npm install
npm run dev:all
```

This starts:
- **Express Backend API:** `http://127.0.0.1:3001` (`PERSISTENCE_MODE=demo`, `AI_SOURCE_PROVIDER=mock`, `AI_FAST_PROVIDER=mock`)
- **Vite Frontend:** `http://localhost:5173` (proxies `/api` requests to `http://127.0.0.1:3001`)

To run only the standalone offline frontend demo (without starting the Express backend):

```bash
npm run dev
```

---

## 2. Environment Variables

Copy `.env.example` to `.env.local` in `study-agent/`:

```bash
cp .env.example .env.local
```

> **Security Rule:** Never prefix server secrets (`GEMINI_API_KEY`, `GROQ_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) with `VITE_`, and never commit `.env` or `.env.local` to Git. All `VITE_*` variables are bundled into browser JavaScript.

### Client Variables (Browser / Vite)

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_APP_NAME` | `ExamMastery` | Application title shown in UI |
| `VITE_APP_TAGLINE` | `Active Exam Practice · Diagnosis · Spaced Revision` | Tagline displayed in workspace chrome |
| `VITE_DATA_MODE` | `demo` | `demo` or `api` / `supabase` client mode indicator |
| `VITE_ENABLE_DEMO_BANNER` | `true` | Toggle offline/demo badges (`true` or `false`) |
| `VITE_DEFAULT_EXAM_TARGET` | `STEM Entrance & Mastery Prep` | Default exam label pre-filled in AI Studio |
| `VITE_API_BASE_URL` | `""` (empty) | Blank in local dev (uses Vite `/api` proxy); set to deployed backend URL in production (e.g. `https://api.yourdomain.com`) |
| `VITE_SUPABASE_URL` | `""` | Public Supabase project URL for browser sign-in |
| `VITE_SUPABASE_ANON_KEY` | `""` | Public Supabase anon key for browser Auth (`VITE_SUPABASE_ANON_KEY` only—never service role key) |

### Server Variables (Node.js / Express Only)

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3001` | Express HTTP port |
| `NODE_ENV` | `development` | `development`, `production`, or `test` (`production` enforces live rate limits) |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed frontend origins |
| `PERSISTENCE_MODE` | Auto (`supabase` if creds set, else `demo`) | Explicitly set `demo` or `supabase` (`supabase` requires `SUPABASE_URL` + `SUPABASE_ANON_KEY`) |
| `SUPABASE_URL` | `""` | Supabase project URL |
| `SUPABASE_ANON_KEY` | `""` | Supabase anon key used to verify user JWTs and enforce RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | `""` | Server-only admin key for bucket/object management |
| `SUPABASE_STORAGE_BUCKET` | `study-sources` | Private Supabase Storage bucket for uploads |
| `GEMINI_API_KEY` | `""` | Server-only Google Gemini API key (`AIza...` kept out of logs and bundles) |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Default Gemini model |
| `GEMINI_SOURCE_MODEL` | `GEMINI_MODEL` (`gemini-2.5-flash`) | Gemini model for source-heavy tasks |
| `GROQ_API_KEY` | `""` | Server-only Groq API key (`gsk_...` kept out of logs and bundles) |
| `GROQ_MODEL` | `openai/gpt-oss-20b` | Default Groq model |
| `GROQ_STRUCTURED_MODE` | `auto` | `auto`, `json_schema`, or `json_object` |
| `AI_SOURCE_PROVIDER` | `gemini` if key set, else `mock` | Primary provider for quizzes, notes, slides, infographics, stories, reports |
| `AI_FAST_PROVIDER` | `groq` -> `gemini` -> `mock` | Primary provider for flashcards, mistake diagnosis, performance summary |
| `AI_ENABLE_FALLBACK` | `true` | Automatic fallback to alternate configured provider on transient errors |
| `AI_FALLBACK_PROVIDER` | Auto alternate or `mock` | Fallback provider override (`gemini`, `groq`, or `mock`) |
| `AI_TIMEOUT_MS` | `25000` | Upstream AI request timeout in milliseconds |
| `AI_MAX_RETRIES` | `2` | Retries on transient upstream failures (`0`–`4`) |
| `MAX_UPLOAD_BYTES` | `5242880` (5 MB) | Max uploaded file size in bytes |
| `MIN_EXTRACTED_TEXT_CHARS` | `20` | Rejects empty/too-short uploads |
| `MAX_EXTRACTED_TEXT_CHARS` | `120000` | Caps total stored text extracted per document |
| `CHUNK_SIZE_CHARS` | `2400` | Sliding chunk character length |
| `CHUNK_OVERLAP_CHARS` | `200` | Chunk overlap in characters (capped at `500`) |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Rate limiter window in milliseconds |
| `RATE_LIMIT_MAX_REQUESTS` | `100` | Max general `/api` requests per window (`NODE_ENV !== 'test'`) |
| `RATE_LIMIT_AI_MAX` | `20` | Max upload + AI requests per window (`NODE_ENV !== 'test'`) |

---

## 3. Supabase Setup & SQL Migrations

When deploying multi-user persistence (`PERSISTENCE_MODE=supabase`), apply all four SQL migrations **in order** inside your Supabase Dashboard **SQL Editor** (or via Supabase CLI `supabase db push`):

1. `supabase/migrations/0001_exammastery_schema.sql` — Core tables (`sources`, `source_chunks`, `generated_contents`, `quizzes`, `questions`, `attempts`, `mistakes`, `revision_schedules`, `user_preferences`) with Row-Level Security (`auth.uid() = user_id`) policies and indexes.
2. `supabase/migrations/0002_storage_bucket.sql` — Creates the private `study-sources` storage bucket and per-user object ownership RLS policies.
3. `supabase/migrations/0003_study_report_content_type.sql` — Adds `study_report` to `generated_contents.content_type` constraint.
4. `supabase/migrations/0004_mistake_tags_and_confidence.sql` — Adds standardized `loss_reason` check constraint (`Concept Gap`, `Calculation Error`, `Misread Question`, `Time Shortage`, `Guess`), confidence counts on `attempts`, and consecutive revision tracking (`consecutive_correct`, `last_outcome`, `pattern_days`, `completed_intervals`) on `revision_schedules`.

Verify `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (frontend) and `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (backend) are set cleanly in `.env.local` or host secrets.

---

## 4. Gemini / Groq Setup vs. Mock-AI Mode

- **Mock-AI Mode (Free, Offline & Deterministic):** Leave `GEMINI_API_KEY` and `GROQ_API_KEY` unset, or set `AI_SOURCE_PROVIDER=mock` and `AI_FAST_PROVIDER=mock`. All 7 Studio generators return schema-validated, topic-aware educational drafts derived directly from selected chunks without spending credits.
- **Live Gemini / Groq Setup:** Set `GEMINI_API_KEY=<your-server-key>` and/or `GROQ_API_KEY=<your-server-key>` in your server environment only.
  - **Quota & Cost Protections:** Every generation sends at most **6 keyword-relevant chunks** (max **12,000 input chars**) and caps completions at `maxOutputTokens: 2048`. The Studio displays a clear **API usage notice** whenever a live provider is selected and skips duplicate requests if you click Generate twice with unchanged parameters.

---

## 5. Verification, Testing & Linting

All checks run offline using deterministic mocks (never spending real AI credits):

```bash
# TypeScript type-checking (frontend + Node server)
npm run typecheck

# ESLint check
npm run lint

# Vitest unit, security, backend API, and React Testing Library suite
npm test

# Playwright end-to-end suite in Chrome (auto-starts backend & Vite dev server)
npm run test:e2e
```

---

## 6. Production Build & Deployment (Frontend + Backend)

ExamMastery deploys cleanly as a **static React SPA frontend** + a **Node.js/Express API backend**:

### A. Deploy Node.js Backend (`dist-server/index.js`)

Host on Render, Railway, Fly.io, Cloud Run, or any Node 20+ server:

```bash
npm ci
npm run build:server
npm run start:server
```

Configure **Server Environment Variables** on your backend host:
- `NODE_ENV=production`
- `PORT=3001` (or host-assigned port)
- `PERSISTENCE_MODE=supabase` (or `demo` for single-tenant demo hosting)
- `CORS_ORIGINS=https://your-exammastery-frontend.example.com` *(exact HTTPS frontend origin, no trailing slash)*
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `GEMINI_API_KEY` and/or `GROQ_API_KEY` (optional)

Verify backend readiness at `GET https://your-api.example.com/api/health`.

### B. Deploy React Frontend (`dist/`)

Host on Vercel, Netlify, or Cloudflare Pages:

```bash
npm ci
npm run build
```

Set **Build Output Directory** to `dist` and add SPA fallback routing (`/* -> /index.html`). Configure **Frontend Build Environment Variables**:
- `VITE_DATA_MODE=api`
- `VITE_API_BASE_URL=https://your-api.example.com` *(no trailing slash)*
- `VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co`
- `VITE_SUPABASE_ANON_KEY=<your-supabase-anon-key>`

### C. Configure Supabase Auth Callback & URLs

In Supabase Dashboard -> **Authentication -> URL Configuration**:
1. Set **Site URL** to `https://your-exammastery-frontend.example.com`.
2. Add **Redirect URLs** for all environments you use:
   - `https://your-exammastery-frontend.example.com/**`
   - `http://localhost:5173/**` (local development)
   - `http://127.0.0.1:5173/**` (local Playwright/testing)
3. Ensure `CORS_ORIGINS` on the Node backend includes the exact same frontend origin(s) so authenticated `Authorization: Bearer <jwt>` API requests succeed across origins.
