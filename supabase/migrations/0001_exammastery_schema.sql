-- ExamMastery PostgreSQL Schema & Row Level Security Migration
-- Every user-owned table enforces RLS so authenticated users access only their own rows.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Shared updated_at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 1. Sources (uploaded PDF, TXT, Markdown, or structured syllabus notes)
CREATE TABLE IF NOT EXISTS public.sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 240),
  kind text NOT NULL CHECK (kind IN ('pdf', 'txt', 'markdown', 'notes', 'question-bank', 'syllabus')),
  subject text NOT NULL CHECK (subject IN ('Physics', 'Chemistry', 'Mathematics', 'Biology')),
  topics text[] NOT NULL DEFAULT '{}',
  summary text NOT NULL DEFAULT '',
  mime_type text,
  file_size_bytes integer CHECK (file_size_bytes IS NULL OR file_size_bytes >= 0),
  storage_path text,
  extracted_text_length integer NOT NULL DEFAULT 0 CHECK (extracted_text_length >= 0),
  page_count integer CHECK (page_count IS NULL OR page_count >= 1),
  chunk_count integer NOT NULL DEFAULT 0 CHECK (chunk_count >= 0),
  selected boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sources_user_created ON public.sources(user_id, created_at DESC);

CREATE TRIGGER trg_sources_updated_at
  BEFORE UPDATE ON public.sources
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Source Chunks (extracted text chunks preserving source and page offsets)
CREATE TABLE IF NOT EXISTS public.source_chunks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  source_id uuid NOT NULL REFERENCES public.sources(id) ON DELETE CASCADE,
  chunk_index integer NOT NULL CHECK (chunk_index >= 0),
  page_number integer CHECK (page_number IS NULL OR page_number >= 1),
  char_start integer NOT NULL CHECK (char_start >= 0),
  char_end integer NOT NULL CHECK (char_end >= char_start),
  content text NOT NULL CHECK (char_length(content) >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source_id, chunk_index)
);

CREATE INDEX IF NOT EXISTS idx_source_chunks_source ON public.source_chunks(source_id, chunk_index);
CREATE INDEX IF NOT EXISTS idx_source_chunks_user ON public.source_chunks(user_id);

-- 3. Generated Content (flashcards, slide_deck, study_note, infographic, concept_story)
CREATE TABLE IF NOT EXISTS public.generated_content (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  source_id uuid REFERENCES public.sources(id) ON DELETE SET NULL,
  content_type text NOT NULL CHECK (
    content_type IN ('flashcards', 'slide_deck', 'study_note', 'infographic', 'concept_story', 'study_report')
  ),
  subject text NOT NULL CHECK (subject IN ('Physics', 'Chemistry', 'Mathematics', 'Biology')),
  topic text NOT NULL,
  title text NOT NULL,
  provider text NOT NULL CHECK (provider IN ('gemini', 'groq', 'mock', 'demo')),
  model_id text NOT NULL,
  chunk_refs jsonb NOT NULL DEFAULT '[]'::jsonb,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_generated_content_user_type ON public.generated_content(user_id, content_type, created_at DESC);

CREATE TRIGGER trg_generated_content_updated_at
  BEFORE UPDATE ON public.generated_content
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Quizzes (generated or curated practice/mock question sets)
CREATE TABLE IF NOT EXISTS public.quizzes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  source_id uuid REFERENCES public.sources(id) ON DELETE SET NULL,
  title text NOT NULL,
  subject text NOT NULL CHECK (subject IN ('Physics', 'Chemistry', 'Mathematics', 'Biology')),
  topic text NOT NULL,
  description text NOT NULL DEFAULT '',
  difficulty text NOT NULL CHECK (difficulty IN ('Foundation', 'Standard', 'Challenge')),
  estimated_minutes integer NOT NULL DEFAULT 5 CHECK (estimated_minutes >= 1),
  provider text NOT NULL DEFAULT 'demo' CHECK (provider IN ('gemini', 'groq', 'mock', 'demo')),
  model_id text NOT NULL DEFAULT 'demo',
  chunk_refs jsonb NOT NULL DEFAULT '[]'::jsonb,
  questions jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_quizzes_user_created ON public.quizzes(user_id, created_at DESC);

-- 5. Test Attempts (practice and timed mock sessions)
CREATE TABLE IF NOT EXISTS public.test_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  quiz_id uuid REFERENCES public.quizzes(id) ON DELETE SET NULL,
  title text NOT NULL,
  mode text NOT NULL CHECK (mode IN ('practice', 'mock')),
  subject text NOT NULL CHECK (subject IN ('Physics', 'Chemistry', 'Mathematics', 'Biology', 'Mixed')),
  started_at timestamptz NOT NULL,
  completed_at timestamptz NOT NULL,
  duration_seconds integer NOT NULL CHECK (duration_seconds >= 0),
  total_marks numeric NOT NULL CHECK (total_marks >= 0),
  scored_marks numeric NOT NULL,
  correct_count integer NOT NULL DEFAULT 0 CHECK (correct_count >= 0),
  incorrect_count integer NOT NULL DEFAULT 0 CHECK (incorrect_count >= 0),
  unanswered_count integer NOT NULL DEFAULT 0 CHECK (unanswered_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_test_attempts_user_created ON public.test_attempts(user_id, created_at DESC);

-- 6. Question Responses (per-question mark-loss telemetry within an attempt)
CREATE TABLE IF NOT EXISTS public.question_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  attempt_id uuid NOT NULL REFERENCES public.test_attempts(id) ON DELETE CASCADE,
  question_id text NOT NULL,
  selected_option_id text,
  is_correct boolean NOT NULL,
  time_spent_seconds integer NOT NULL DEFAULT 0 CHECK (time_spent_seconds >= 0),
  marks_awarded numeric NOT NULL DEFAULT 0,
  loss_reason text CHECK (
    loss_reason IS NULL OR loss_reason IN (
      'Concept Gap',
      'Calculation Error',
      'Misread Question',
      'Time Shortage',
      'Guess',
      'Conceptual Gap',
      'Calculation Slip',
      'Misread Prompt',
      'Formula Recall',
      'Time Pressure'
    )
  ),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_question_responses_attempt ON public.question_responses(attempt_id);
CREATE INDEX IF NOT EXISTS idx_question_responses_user ON public.question_responses(user_id);

-- 7. Mistakes (Mistake Notebook entries with diagnosis and prevention rules)
CREATE TABLE IF NOT EXISTS public.mistakes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  attempt_id uuid REFERENCES public.test_attempts(id) ON DELETE SET NULL,
  source_id uuid REFERENCES public.sources(id) ON DELETE SET NULL,
  question_id text NOT NULL,
  subject text NOT NULL CHECK (subject IN ('Physics', 'Chemistry', 'Mathematics', 'Biology')),
  topic text NOT NULL,
  question_prompt text NOT NULL,
  your_answer text NOT NULL,
  correct_answer text NOT NULL,
  loss_reason text NOT NULL CHECK (
    loss_reason IN (
      'Concept Gap',
      'Calculation Error',
      'Misread Question',
      'Time Shortage',
      'Guess',
      'Conceptual Gap',
      'Calculation Slip',
      'Misread Prompt',
      'Formula Recall',
      'Time Pressure'
    )
  ),
  diagnosis_note text NOT NULL,
  fix_rule text NOT NULL,
  status text NOT NULL DEFAULT 'Needs Review' CHECK (status IN ('Needs Review', 'Improving', 'Resolved')),
  review_count integer NOT NULL DEFAULT 0 CHECK (review_count >= 0),
  logged_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mistakes_user_status ON public.mistakes(user_id, status, logged_at DESC);

CREATE TRIGGER trg_mistakes_updated_at
  BEFORE UPDATE ON public.mistakes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 8. Revision Schedules (spaced repetition schedule tied to mistakes or content)
CREATE TABLE IF NOT EXISTS public.revision_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mistake_id uuid REFERENCES public.mistakes(id) ON DELETE CASCADE,
  target_type text NOT NULL CHECK (target_type IN ('mistake', 'flashcard', 'study_note', 'quiz')),
  target_ref_id text NOT NULL,
  interval_days integer NOT NULL DEFAULT 1 CHECK (interval_days >= 1),
  ease_factor numeric NOT NULL DEFAULT 2.5 CHECK (ease_factor >= 1.3),
  due_at timestamptz NOT NULL,
  last_reviewed_at timestamptz,
  completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_revision_schedules_user_due ON public.revision_schedules(user_id, completed, due_at);

CREATE TRIGGER trg_revision_schedules_updated_at
  BEFORE UPDATE ON public.revision_schedules
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =============================================================================
-- Row Level Security (RLS)
-- =============================================================================

ALTER TABLE public.sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.source_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.generated_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mistakes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.revision_schedules ENABLE ROW LEVEL SECURITY;

-- Policy helper pattern: strict auth.uid() = user_id on all operations
CREATE POLICY "sources_owner_select" ON public.sources FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "sources_owner_insert" ON public.sources FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "sources_owner_update" ON public.sources FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "sources_owner_delete" ON public.sources FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "source_chunks_owner_select" ON public.source_chunks FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "source_chunks_owner_insert" ON public.source_chunks FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "source_chunks_owner_update" ON public.source_chunks FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "source_chunks_owner_delete" ON public.source_chunks FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "generated_content_owner_select" ON public.generated_content FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "generated_content_owner_insert" ON public.generated_content FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "generated_content_owner_update" ON public.generated_content FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "generated_content_owner_delete" ON public.generated_content FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "quizzes_owner_select" ON public.quizzes FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "quizzes_owner_insert" ON public.quizzes FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "quizzes_owner_update" ON public.quizzes FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "quizzes_owner_delete" ON public.quizzes FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "test_attempts_owner_select" ON public.test_attempts FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "test_attempts_owner_insert" ON public.test_attempts FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "test_attempts_owner_update" ON public.test_attempts FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "test_attempts_owner_delete" ON public.test_attempts FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "question_responses_owner_select" ON public.question_responses FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "question_responses_owner_insert" ON public.question_responses FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "question_responses_owner_update" ON public.question_responses FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "question_responses_owner_delete" ON public.question_responses FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "mistakes_owner_select" ON public.mistakes FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "mistakes_owner_insert" ON public.mistakes FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "mistakes_owner_update" ON public.mistakes FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "mistakes_owner_delete" ON public.mistakes FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "revision_schedules_owner_select" ON public.revision_schedules FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "revision_schedules_owner_insert" ON public.revision_schedules FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "revision_schedules_owner_update" ON public.revision_schedules FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "revision_schedules_owner_delete" ON public.revision_schedules FOR DELETE USING (auth.uid() = user_id);
