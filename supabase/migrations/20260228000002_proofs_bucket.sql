-- Create the "proofs" storage bucket for screenshot / proof uploads.
-- Referenced by PostSubmission.tsx and App.tsx via storage.from("proofs").

INSERT INTO storage.buckets (id, name, public)
VALUES ('proofs', 'proofs', true)
ON CONFLICT (id) DO NOTHING;

-- Authenticated users can upload proofs
CREATE POLICY "Users can upload proofs"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'proofs');

-- Anyone can view proofs (public bucket)
CREATE POLICY "Public read proofs"
  ON storage.objects FOR SELECT TO public
  USING (bucket_id = 'proofs');

-- Authenticated users can update their own uploads
CREATE POLICY "Users can update own proofs"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'proofs' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Authenticated users can delete their own uploads
CREATE POLICY "Users can delete own proofs"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'proofs' AND auth.uid()::text = (storage.foldername(name))[1]);
