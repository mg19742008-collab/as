/*
  # Create Login History Tracking

  1. New Tables
    - `login_history`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references profiles)
      - `email` (text, email used for login)
      - `ip_address` (text, user's IP)
      - `user_agent` (text, browser info)
      - `login_at` (timestamp)
      - `success` (boolean, whether login succeeded)
  2. Security
    - Enable RLS on `login_history` table
    - Only CEO can view all login history
    - Users can see their own login history
*/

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

ALTER TABLE login_history ENABLE ROW LEVEL SECURITY;

-- Policy: CEO can view all login history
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

-- Policy: Users can view their own login history
CREATE POLICY "Users can view own login history"
  ON login_history FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Policy: Allow insert for authenticated users (for tracking)
CREATE POLICY "Allow insert for authenticated users"
  ON login_history FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Add delete API key action column
ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

-- Trigger to track logins
CREATE OR REPLACE FUNCTION track_login()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO login_history (user_id, email, ip_address, user_agent, success)
  VALUES (
    NEW.id,
    NEW.email,
    NULL, -- IP is tracked by application
    NULL, -- User agent tracked by application
    true
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop existing trigger if exists
DROP TRIGGER IF EXISTS on_auth_user_created_login ON auth.users;

-- Create trigger on user creation
CREATE TRIGGER on_auth_user_created_login
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION track_login();
