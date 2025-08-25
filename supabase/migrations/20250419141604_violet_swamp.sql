/*
  # Storage policies for photos

  1. Storage Setup
    - Create photos bucket if it doesn't exist
  
  2. Security
    - Add policies for viewing, uploading and deleting photos
    - Check for existing policies before creating new ones
*/

-- Create photos bucket if it doesn't exist
INSERT INTO storage.buckets (id, name, public)
VALUES ('photos', 'photos', true)
ON CONFLICT (id) DO NOTHING;

-- Drop existing policies if they exist
DO $$ 
BEGIN
  -- View policy
  IF EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' 
    AND tablename = 'objects' 
    AND policyname = 'Authenticated users can view photos'
  ) THEN
    DROP POLICY "Authenticated users can view photos" ON storage.objects;
  END IF;

  -- Upload policy
  IF EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' 
    AND tablename = 'objects' 
    AND policyname = 'Technicians can upload photos'
  ) THEN
    DROP POLICY "Technicians can upload photos" ON storage.objects;
  END IF;

  -- Delete policy
  IF EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' 
    AND tablename = 'objects' 
    AND policyname = 'Users can delete their own photos'
  ) THEN
    DROP POLICY "Users can delete their own photos" ON storage.objects;
  END IF;
END $$;

-- Create new policies
CREATE POLICY "Authenticated users can view photos"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'photos');

CREATE POLICY "Technicians can upload photos"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'photos' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Users can delete their own photos"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'photos' AND
  (storage.foldername(name))[1] = auth.uid()::text
);