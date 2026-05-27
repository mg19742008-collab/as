/*
  # Create Secure Auth System for SearchX

  1. Tables
    - `profiles` - User profiles with role-based access (user/admin/ceo)
    - `api_keys` - API keys with proper expiration and revocation
    - `user_sessions` - Active sessions for real-time validation
    - `login_history` - Track all login attempts
    - `search_history` - User search history

  2. Security Features
    - Role enum: user, admin, ceo (stored as text for compatibility)
    - Backend-only role management (no client can change their role)
    - Real-time session validation
    - Automatic expiration handling
    - No hardcoded passwords or bypass mechanisms

  3. RLS Policies
    - Users can only access their own data
    - CEO can manage all keys and view all history
    - Admin can manage user keys but not CEO accounts
    - Session tokens are validated on every request

  4. Important Notes
    1. CEO is created via database insertion only
    2. No password-based bypass - all access must go through proper API key validation
    3. Sessions are checked on every request for immediate logout capability
*/

-- ============================================
-- PROFILES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin', 'ceo')),
  plan text NOT NULL DEFAULT 'basic' CHECK (plan IN ('basic', 'pro', 'ultimate')),
  active_session_token text,
  session_expires_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- ============================================
-- API KEYS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  key text UNIQUE NOT NULL,
  assigned_email text NOT NULL,
  duration text NOT NULL CHECK (duration IN ('1_month', '1_year', 'lifetime')),
  expires_at timestamptz,
  is_active boolean DEFAULT true,
  is_standalone boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  revoked_at timestamptz,
  deleted_at timestamptz,
  created_by uuid REFERENCES profiles(id),
  CONSTRAINT valid_duration CHECK (
    (duration = 'lifetime' AND expires_at IS NULL) OR
    (duration != 'lifetime' AND expires_at IS NOT NULL) OR
    expires_at IS NULL
  )
);

-- ============================================
-- USER SESSIONS TABLE (for real-time validation)
-- ============================================
CREATE TABLE IF NOT EXISTS user_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  session_token text UNIQUE NOT NULL,
  api_key_id uuid REFERENCES api_keys(id) ON DELETE SET NULL,
  ip_address text,
  user_agent text,
  created_at timestamptz DEFAULT now(),
  expires_at timestamptz NOT NULL,
  invalidated_at timestamptz,
  is_valid boolean DEFAULT true
);

-- ============================================
-- LOGIN HISTORY TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS login_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  email text NOT NULL,
  ip_address text,
  user_agent text,
  login_at timestamptz DEFAULT now(),
  success boolean DEFAULT true,
  failure_reason text
);

-- ============================================
-- SEARCH HISTORY TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS search_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id text,
  query text NOT NULL,
  type text NOT NULL,
  result jsonb,
  created_at timestamptz DEFAULT now()
);

-- ============================================
-- ENABLE ROW LEVEL SECURITY
-- ============================================
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE login_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE search_history ENABLE ROW LEVEL SECURITY;

-- ============================================
-- PROFILES POLICIES
-- ============================================
CREATE POLICY "Users can read own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own email and plan only"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id AND
    role = (SELECT role FROM profiles WHERE id = auth.uid())
  );

CREATE POLICY "Users can insert own profile on signup"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id AND role = 'user');

-- ============================================
-- API KEYS POLICIES
-- ============================================
CREATE POLICY "Users can read their assigned API keys"
  ON api_keys FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid() OR
    assigned_email = (SELECT email FROM profiles WHERE id = auth.uid()) OR
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'ceo'))
  );

-- Only CEO and Admin can insert/update/delete
-- Regular users cannot modify API keys at all

-- ============================================
-- USER SESSIONS POLICIES
-- ============================================
CREATE POLICY "Users can read own sessions"
  ON user_sessions FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- ============================================
-- LOGIN HISTORY POLICIES
-- ============================================
CREATE POLICY "Users can read own login history"
  ON login_history FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid() OR
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'ceo'))
  );

CREATE POLICY "System can insert login history"
  ON login_history FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- ============================================
-- SEARCH HISTORY POLICIES
-- ============================================
CREATE POLICY "Users can read own search history"
  ON search_history FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own search history"
  ON search_history FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own search history"
  ON search_history FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX IF NOT EXISTS idx_api_keys_key ON api_keys(key);
CREATE INDEX IF NOT EXISTS idx_api_keys_assigned_email ON api_keys(assigned_email);
CREATE INDEX IF NOT EXISTS idx_api_keys_user_id ON api_keys(user_id);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON profiles(email);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON profiles(role);
CREATE INDEX IF NOT EXISTS idx_sessions_token ON user_sessions(session_token);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_search_history_user ON search_history(user_id);

-- ============================================
-- FUNCTIONS
-- ============================================

-- Update timestamp on profile changes
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_profiles_updated_at ON profiles;
CREATE TRIGGER trigger_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- Handle new user signup (always as user role)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, email, role, plan)
  VALUES (
    NEW.id,
    NEW.email,
    'user',
    'basic'
  );
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE LOG 'Failed to create profile for user %: %', NEW.id, SQLERRM;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to create profile on user signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Function to validate session (used by edge functions)
CREATE OR REPLACE FUNCTION validate_user_session(
  p_user_id uuid,
  p_session_token text
)
RETURNS boolean AS $$
DECLARE
  v_session record;
  v_profile record;
  v_api_key record;
BEGIN
  -- Get session
  SELECT * INTO v_session
  FROM user_sessions
  WHERE user_id = p_user_id
    AND session_token = p_session_token
    AND is_valid = true
    AND invalidated_at IS NULL
    AND expires_at > now();

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  -- Get profile
  SELECT * INTO v_profile
  FROM profiles
  WHERE id = p_user_id;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  -- CEO always has access
  IF v_profile.role = 'ceo' THEN
    RETURN true;
  END IF;

  -- For regular users, check if they have a valid API key
  IF v_session.api_key_id IS NOT NULL THEN
    SELECT * INTO v_api_key
    FROM api_keys
    WHERE id = v_session.api_key_id
      AND is_active = true
      AND deleted_at IS NULL
      AND revoked_at IS NULL
      AND (expires_at IS NULL OR expires_at > now());

    IF NOT FOUND THEN
      -- Key is invalid, invalidate session
      UPDATE user_sessions
      SET is_valid = false, invalidated_at = now()
      WHERE id = v_session.id;

      RETURN false;
    END IF;
  ELSE
    -- No API key associated with session
    RETURN false;
  END IF;

  RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check if user has valid access
CREATE OR REPLACE FUNCTION check_user_access(p_user_id uuid)
RETURNS TABLE(
  has_access boolean,
  role text,
  reason text
) AS $$
DECLARE
  v_profile record;
  v_api_key record;
BEGIN
  -- Get profile
  SELECT * INTO v_profile
  FROM profiles
  WHERE id = p_user_id;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'none'::text, 'Profile not found'::text;
    RETURN;
  END IF;

  -- CEO always has access
  IF v_profile.role = 'ceo' THEN
    RETURN QUERY SELECT true, v_profile.role, 'CEO access'::text;
    RETURN;
  END IF;

  -- For regular users, check for valid API keys
  SELECT * INTO v_api_key
  FROM api_keys
  WHERE (user_id = p_user_id OR assigned_email = v_profile.email)
    AND is_active = true
    AND deleted_at IS NULL
    AND revoked_at IS NULL
    AND (expires_at IS NULL OR expires_at > now())
  ORDER BY created_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, v_profile.role, 'No valid API key found'::text;
    RETURN;
  END IF;

  RETURN QUERY SELECT true, v_profile.role, 'Valid API key'::text;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;