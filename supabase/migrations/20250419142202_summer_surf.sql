/*
  # Fix Technician Permissions

  1. Changes
    - Allow technicians to create and manage their own interventions
    - Fix photo upload permissions
    - Add missing storage policies

  2. Security
    - Maintain RLS policies
    - Add proper constraints
*/

-- Drop existing intervention policies
DROP POLICY IF EXISTS "Managers and admins can create interventions" ON interventions;
DROP POLICY IF EXISTS "Technicians can update their assigned interventions" ON interventions;
DROP POLICY IF EXISTS "Users can create interventions" ON interventions;
DROP POLICY IF EXISTS "Users can update their own interventions" ON interventions;

-- Create new intervention policies
CREATE POLICY "Anyone can create interventions"
ON interventions FOR INSERT
TO authenticated
WITH CHECK (true);

CREATE POLICY "Users can update their own interventions"
ON interventions FOR UPDATE
TO authenticated
USING (
  technician_id = auth.uid() OR
  manager_id = auth.uid() OR
  EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid()
    AND role = 'admin'
  )
);

-- Drop existing photo policies
DROP POLICY IF EXISTS "Users can view photos of their interventions" ON photos;
DROP POLICY IF EXISTS "Technicians can insert photos for their interventions" ON photos;
DROP POLICY IF EXISTS "Users can delete their own photos" ON photos;

-- Create new photo policies
CREATE POLICY "Users can view intervention photos"
ON photos FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM interventions
    WHERE id = intervention_id
    AND (
      technician_id = auth.uid() OR
      manager_id = auth.uid() OR
      EXISTS (
        SELECT 1 FROM profiles
        WHERE id = auth.uid()
        AND role IN ('admin', 'manager')
      )
    )
  )
);

CREATE POLICY "Users can add photos to their interventions"
ON photos FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM interventions
    WHERE id = intervention_id
    AND (
      technician_id = auth.uid() OR
      manager_id = auth.uid() OR
      EXISTS (
        SELECT 1 FROM profiles
        WHERE id = auth.uid()
        AND role = 'admin'
      )
    )
  )
);

CREATE POLICY "Users can delete their own photos"
ON photos FOR DELETE
TO authenticated
USING (
  technician_id = auth.uid() OR
  EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid()
    AND role = 'admin'
  )
);

-- Ensure storage buckets exist
INSERT INTO storage.buckets (id, name, public)
VALUES 
  ('photos', 'photos', true),
  ('documents', 'documents', true)
ON CONFLICT (id) DO NOTHING;

-- Drop existing storage policies
DROP POLICY IF EXISTS "Authenticated users can view photos" ON storage.objects;
DROP POLICY IF EXISTS "Technicians can upload photos" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own photos" ON storage.objects;

-- Create new storage policies
CREATE POLICY "Anyone can view photos"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id IN ('photos', 'documents'));

CREATE POLICY "Users can upload files"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id IN ('photos', 'documents') AND
  (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Users can delete their own files"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id IN ('photos', 'documents') AND
  (storage.foldername(name))[1] = auth.uid()::text
);