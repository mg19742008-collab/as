/*
  # Add Standalone Keys Support

  1. Changes
    - Add `is_standalone` column to api_keys
    - Add `assigned_email` column for tracking who the key is for
    - Allow NULL user_id for standalone keys
*/

-- Add columns to api_keys
ALTER TABLE api_keys 
  ADD COLUMN IF NOT EXISTS is_standalone boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS assigned_email text;

-- Make user_id nullable for standalone keys
ALTER TABLE api_keys ALTER COLUMN user_id DROP NOT NULL;
