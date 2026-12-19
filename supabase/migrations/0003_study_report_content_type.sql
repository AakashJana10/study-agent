-- Allow study_report in generated_content.content_type
ALTER TABLE public.generated_content
  DROP CONSTRAINT IF EXISTS generated_content_content_type_check;

ALTER TABLE public.generated_content
  ADD CONSTRAINT generated_content_content_type_check
  CHECK (
    content_type IN (
      'flashcards',
      'slide_deck',
      'study_note',
      'infographic',
      'concept_story',
      'study_report'
    )
  );
