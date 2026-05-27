/*
  # Create search_history table

  1. New Tables
    - `search_history`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references profiles) - nullable for anonymous searches
      - `search_type` (text) - ip, username, email, phone, discord, telegram, image
      - `query` (text) - the search query
      - `result` (jsonb) - full result data
      - `created_at` (timestamptz)
  2. Security
    - Enable RLS
    - Users can manage their own search history
    - Anonymous searches allowed but not linked to user
*/

CREATE TABLE IF NOT EXISTS search_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  search_type text NOT NULL,
  query text NOT NULL,
  result jsonb NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE search_history ENABLE ROW LEVEL SECURITY;

-- Users can insert their own search history
CREATE POLICY "Users can insert own search history"
  ON search_history FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Allow anonymous inserts
CREATE POLICY "Anonymous can insert search history"
  ON search_history FOR INSERT
  TO anon
  WITH CHECK (user_id IS NULL);

-- Users can read their own search history
CREATE POLICY "Users can read own search history"
  ON search_history FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Users can delete their own search history
CREATE POLICY "Users can delete own search history"
  ON search_history FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Create index for faster user lookups
CREATE INDEX IF NOT EXISTS idx_search_history_user_id ON search_history(user_id);