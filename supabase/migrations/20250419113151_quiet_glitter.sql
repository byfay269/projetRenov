/*
  # Création du schéma initial

  1. Nouvelles Tables
    - `profiles` : Informations des utilisateurs
      - `id` (uuid, clé primaire)
      - `created_at` (timestamp)
      - `updated_at` (timestamp)
      - `first_name` (text)
      - `last_name` (text)
      - `role` (text)
      - `avatar_url` (text)
      - `phone` (text)
      - `address` (text)

    - `interventions` : Interventions des techniciens
      - `id` (uuid, clé primaire)
      - `created_at` (timestamp)
      - `updated_at` (timestamp)
      - `title` (text)
      - `description` (text)
      - `status` (text)
      - `client_name` (text)
      - `client_phone` (text)
      - `location` (text)
      - `technician_id` (uuid)
      - `manager_id` (uuid)
      - `started_at` (timestamp)
      - `completed_at` (timestamp)
      - `signature_url` (text)
      - `notes` (text)

    - `photos` : Photos des interventions
      - `id` (uuid, clé primaire)
      - `created_at` (timestamp)
      - `updated_at` (timestamp)
      - `intervention_id` (uuid)
      - `technician_id` (uuid)
      - `storage_path` (text)
      - `caption` (text)
      - `stage` (text)

  2. Sécurité
    - RLS activé sur toutes les tables
    - Politiques de sécurité pour chaque table
    - Contraintes de clés étrangères
*/

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL,
  first_name text NOT NULL,
  last_name text NOT NULL,
  role text NOT NULL CHECK (role IN ('admin', 'manager', 'technician')),
  avatar_url text,
  phone text,
  address text
);

-- Create interventions table
CREATE TABLE IF NOT EXISTS interventions (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL,
  title text NOT NULL,
  description text NOT NULL,
  status text NOT NULL CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
  client_name text NOT NULL,
  client_phone text,
  location text NOT NULL,
  technician_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  manager_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  started_at timestamptz,
  completed_at timestamptz,
  signature_url text,
  notes text
);

-- Create photos table
CREATE TABLE IF NOT EXISTS photos (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL,
  intervention_id uuid REFERENCES interventions(id) ON DELETE CASCADE NOT NULL,
  technician_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  storage_path text NOT NULL,
  caption text,
  stage text CHECK (stage IN ('before', 'during', 'after'))
);

-- Enable Row Level Security
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE interventions ENABLE ROW LEVEL SECURITY;
ALTER TABLE photos ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view all profiles" 
  ON profiles FOR SELECT 
  TO authenticated 
  USING (true);

CREATE POLICY "Users can update their own profile" 
  ON profiles FOR UPDATE 
  TO authenticated 
  USING (auth.uid() = id);

CREATE POLICY "Admins can update any profile" 
  ON profiles FOR UPDATE 
  TO authenticated 
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() 
      AND role = 'admin'
    )
  );

-- Interventions policies
CREATE POLICY "Technicians can view their assigned interventions"
  ON interventions FOR SELECT
  TO authenticated
  USING (
    technician_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND role IN ('admin', 'manager')
    )
  );

CREATE POLICY "Managers and admins can create interventions"
  ON interventions FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND role IN ('admin', 'manager')
    )
  );

CREATE POLICY "Managers and admins can update interventions"
  ON interventions FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND role IN ('admin', 'manager')
    )
  );

CREATE POLICY "Technicians can update their assigned interventions"
  ON interventions FOR UPDATE
  TO authenticated
  USING (
    technician_id = auth.uid() AND
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND role = 'technician'
    )
  );

-- Photos policies
CREATE POLICY "Users can view photos of their interventions"
  ON photos FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM interventions
      WHERE id = intervention_id
      AND (
        technician_id = auth.uid() OR
        EXISTS (
          SELECT 1 FROM profiles
          WHERE id = auth.uid()
          AND role IN ('admin', 'manager')
        )
      )
    )
  );

CREATE POLICY "Technicians can insert photos for their interventions"
  ON photos FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM interventions
      WHERE id = intervention_id
      AND technician_id = auth.uid()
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

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Add updated_at triggers
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_interventions_updated_at
  BEFORE UPDATE ON interventions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_photos_updated_at
  BEFORE UPDATE ON photos
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- Create indexes
CREATE INDEX IF NOT EXISTS interventions_technician_id_idx ON interventions(technician_id);
CREATE INDEX IF NOT EXISTS interventions_manager_id_idx ON interventions(manager_id);
CREATE INDEX IF NOT EXISTS interventions_status_idx ON interventions(status);
CREATE INDEX IF NOT EXISTS photos_intervention_id_idx ON photos(intervention_id);
CREATE INDEX IF NOT EXISTS photos_technician_id_idx ON photos(technician_id);