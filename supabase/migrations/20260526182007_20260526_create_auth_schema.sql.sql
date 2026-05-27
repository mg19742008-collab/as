/*
  # Create SearchX Authentication and API Key System

  1. New Tables
    - `profiles` - User profiles with plan information
      - `id` (uuid, primary key, references auth.users)
      - `email` (text, unique)
      - `plan` (text: 'basic', 'pro', 'ultimate')
      - `is_ceo` (boolean, default false)
      - `api_key_validated` (boolean, default false)
      - `created_at` (timestamp)
    
    - `api_keys` - API keys for user access
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to profiles)
      - `key` (text, unique)
      - `duration` (text: '1_month', '1_year', 'lifetime')
      - `expires_at` (timestamp, nullable for lifetime)
      - `is_active` (boolean)
      - `created_at` (timestamp)
      - `revoked_at` (timestamp, nullable)
    - `login_history` - Track user logins
      - `id` (uuid, primary key)
      - `user_id` (uuid, references profiles)
      - `email` (text)
      - `ip_address` (text)
      - `user_agent` (text)
      - `login_at` (timestamp)
      - `success` (boolean)
  2. Security
    - Enable RLS on all tables
    - Profiles: users can read/update own data, INSERT handled by trigger
    - API Keys: users can read own keys only
    - Login history: CEO sees all, users see own
*/

-- Create profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  plan text NOT NULL DEFAULT 'basic' CHECK (plan IN ('basic', 'pro', 'ultimate')),
  is_ceo boolean DEFAULT false,
  api_key_validated boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Create API keys table
CREATE TABLE IF NOT EXISTS api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  key text UNIQUE NOT NULL,
  duration text NOT NULL CHECK (duration IN ('1_month', '1_year', 'lifetime')),
  expires_at timestamptz,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  revoked_at timestamptz,
  deleted_at timestamptz,
  CONSTRAINT valid_duration CHECK (
    (duration = 'lifetime' AND expires_at IS NULL) OR
    (duration != 'lifetime' AND expires_at IS NOT NULL)
  )
);

-- Create login history table
CREATE TABLE IF NOT EXISTS login_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  email text NOT NULL,
  ip_address text,
  user_agent text,
  login_at timestamptz DEFAULT now(),
  success boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE login_history ENABLE ROW LEVEL SECURITY;

-- Profiles policies
-- SELECT: Users can read own profile
CREATE POLICY "Users can read own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

-- UPDATE: Users can update own profile
CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- INSERT: NO policy needed - handled by trigger with SECURITY DEFINER
-- This allows the trigger to create profiles without RLS blocking it

-- API Keys policies - users can only see their own keys
CREATE POLICY "Users can read own API keys"
  ON api_keys FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Login history policies
-- CEO can view all login history
CREATE POLICY "CEO can view all login history"
  ON login_history FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_ceo = true
    )
  );

-- Users can view their own login history
CREATE POLICY "Users can view own login history"
  ON login_history FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Allow insert for authenticated users (for tracking)
CREATE POLICY "Allow insert for login history"
  ON login_history FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Create indexes for faster lookups
CREATE INDEX IF NOT EXISTS idx_api_keys_key ON api_keys(key);
CREATE INDEX IF NOT EXISTS idx_api_keys_user_id ON api_keys(user_id);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON profiles(email);

-- Function to handle new user signup
-- Uses SECURITY DEFINER to bypass RLS for automatic profile creation
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, email, plan, is_ceo)
  VALUES (
    NEW.id,
    NEW.email,
    'basic',
    LOWER(NEW.email) = 'ceo@searchx.com'
  );
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Log error but don't fail the user creation
  RAISE LOG 'Failed to create profile for user %: %', NEW.id, SQLERRM;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to create profile on user signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();