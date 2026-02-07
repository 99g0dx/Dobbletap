-- SQL script to create and configure the 'proofs' storage bucket
-- Run this in Supabase Dashboard → SQL Editor

-- Create the bucket (if it doesn't exist)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'proofs',
  'proofs',
  false, -- Private bucket
  NULL, -- No file size limit (or set a limit like 52428800 for 50MB)
  NULL -- Allow all MIME types (or restrict: ARRAY['image/jpeg', 'image/png', 'video/mp4'])
)
ON CONFLICT (id) DO NOTHING;

-- Policy: Authenticated users can upload files
CREATE POLICY "Authenticated users can upload proofs"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'proofs');

-- Policy: Users can read their own files
CREATE POLICY "Users can read their own proofs"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'proofs' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Policy: Users can update their own files
CREATE POLICY "Users can update their own proofs"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'proofs' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Policy: Users can delete their own files
CREATE POLICY "Users can delete their own proofs"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'proofs' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Note: The folder structure assumes files are stored as: {user_id}/{filename}
-- Adjust the policy if you use a different structure
