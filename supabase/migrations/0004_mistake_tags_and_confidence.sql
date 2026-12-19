-- Allow student mistake taxonomy tags (Concept Gap, Calculation Error, Misread Question, Time Shortage, Guess)
ALTER TABLE public.question_responses
  DROP CONSTRAINT IF EXISTS question_responses_loss_reason_check;

ALTER TABLE public.question_responses
  ADD CONSTRAINT question_responses_loss_reason_check
  CHECK (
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
  );

ALTER TABLE public.mistakes
  DROP CONSTRAINT IF EXISTS mistakes_loss_reason_check;

ALTER TABLE public.mistakes
  ADD CONSTRAINT mistakes_loss_reason_check
  CHECK (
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
  );
