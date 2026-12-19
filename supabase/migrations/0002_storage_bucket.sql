-- Private Supabase Storage bucket for uploaded study sources (PDF, TXT, Markdown)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'study-sources',
  'study-sources',
  false,
  5242880,
  ARRAY['application/pdf', 'text/plain', 'text/markdown', 'text/x-markdown']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- RLS policies on storage.objects: object path must start with "<auth.uid()>/<source_id>/<filename>"
CREATE POLICY "study_sources_select_own"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'study-sources'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "study_sources_insert_own"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'study-sources'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "study_sources_update_own"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'study-sources'
  AND (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'study-sources'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "study_sources_delete_own"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'study-sources'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
