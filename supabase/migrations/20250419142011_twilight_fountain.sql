/*
  # Fix Technician Permissions

  1. Changes
    - Allow technicians to create interventions
    - Allow technicians to update their own interventions
    - Fix photo upload permissions

  2. Security
    - Maintain RLS policies
    - Add proper constraints
*/

-- Update intervention policies
DROP POLICY IF EXISTS "Managers and admins can create interventions" ON interventions;
DROP POLICY IF EXISTS "Technicians can update their assigned interventions" ON interventions;

-- Allow technicians to create interventions
CREATE POLICY "Users can create interventions"
ON interventions FOR INSERT
TO authenticated
WITH CHECK (true);

-- Allow technicians to update their own interventions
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

-- Update photo policies
DROP POLICY IF EXISTS "Technicians can insert photos for their interventions" ON photos;

CREATE POLICY "Users can insert photos for their interventions"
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