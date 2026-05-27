import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// Generate secure random API key
function generateAPIKey(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let key = "skx_";
  for (let i = 0; i < 32; i++) {
    key += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return key;
}

// Generate session token
function generateSessionToken(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let token = "sess_";
  for (let i = 0; i < 64; i++) {
    token += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return token;
}

// Calculate expiry date
function calculateExpiryDate(duration: string): string | null {
  if (duration === "lifetime") return null;
  const now = new Date();
  if (duration === "1_month") {
    now.setMonth(now.getMonth() + 1);
  } else if (duration === "1_year") {
    now.setFullYear(now.getFullYear() + 1);
  }
  return now.toISOString();
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get user profile
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      return new Response(JSON.stringify({ error: "Profile not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const url = new URL(req.url);
    const action = url.searchParams.get("action");

    // ==========================================
    // CHECK ACCESS - Always validate in backend
    // ==========================================
    if (req.method === "GET" && action === "check-access") {
      const { data: accessData, error: accessError } = await supabase
        .rpc("check_user_access", { p_user_id: user.id });

      if (accessError) {
        return new Response(JSON.stringify({ error: "Failed to check access" }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const access = accessData?.[0];
      return new Response(JSON.stringify({
        has_access: access?.has_access || false,
        role: access?.role || profile.role,
        reason: access?.reason
      }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ==========================================
    // VALIDATE API KEY AND CREATE SESSION
    // ==========================================
    if (req.method === "POST" && action === "validate") {
      const body = await req.json();
      const { apiKey } = body;

      if (!apiKey) {
        return new Response(JSON.stringify({ error: "API key required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Validate the API key
      const { data: keyData, error: keyError } = await supabase
        .from("api_keys")
        .select("*")
        .eq("key", apiKey)
        .eq("is_active", true)
        .is("deleted_at", null)
        .is("revoked_at", null)
        .maybeSingle();

      if (keyError || !keyData) {
        return new Response(JSON.stringify({
          valid: false,
          error: "Invalid API key. The key may have been revoked or deleted."
        }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Check expiration
      if (keyData.expires_at && new Date(keyData.expires_at) < new Date()) {
        return new Response(JSON.stringify({
          valid: false,
          error: "API key has expired"
        }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Check if key is assigned to this user's email or user_id
      const userEmail = user.email?.toLowerCase();
      const keyEmail = keyData.assigned_email?.toLowerCase();

      if (keyData.is_standalone) {
        // Standalone keys can be used by anyone with the key
        // Assign it to this user if they don't have it assigned
        if (!keyData.user_id) {
          await supabase
            .from("api_keys")
            .update({ user_id: user.id })
            .eq("id", keyData.id);
        }
      } else if (keyEmail && keyEmail !== userEmail) {
        // Non-standalone key assigned to different email
        return new Response(JSON.stringify({
          valid: false,
          error: "This API key is assigned to a different email address"
        }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      } else if (keyData.user_id && keyData.user_id !== user.id) {
        // Key assigned to different user
        return new Response(JSON.stringify({
          valid: false,
          error: "This API key belongs to another account"
        }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // All checks passed - create session
      const sessionToken = generateSessionToken();
      const sessionExpiry = new Date();
      sessionExpiry.setDate(sessionExpiry.getDate() + 7); // 7 days

      const { error: sessionError } = await supabase
        .from("user_sessions")
        .insert({
          user_id: user.id,
          session_token: sessionToken,
          api_key_id: keyData.id,
          ip_address: req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
                     req.headers.get("x-real-ip") ||
                     "Unknown",
          user_agent: req.headers.get("user-agent") || "Unknown",
          expires_at: sessionExpiry.toISOString()
        });

      if (sessionError) {
        console.error("Session creation error:", sessionError);
        return new Response(JSON.stringify({
          error: "Failed to create session"
        }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Update profile with session info
      await supabase
        .from("profiles")
        .update({
          active_session_token: sessionToken,
          session_expires_at: sessionExpiry.toISOString()
        })
        .eq("id", user.id);

      return new Response(JSON.stringify({
        valid: true,
        role: profile.role,
        sessionToken,
        expiresAt: sessionExpiry.toISOString(),
        keyDuration: keyData.duration,
        keyExpiresAt: keyData.expires_at
      }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ==========================================
    // VALIDATE SESSION
    // ==========================================
    if (req.method === "POST" && action === "validate-session") {
      const body = await req.json();
      const { sessionToken } = body;

      if (!sessionToken) {
        return new Response(JSON.stringify({ valid: false, error: "Session token required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const isValid = await supabase.rpc("validate_user_session", {
        p_user_id: user.id,
        p_session_token: sessionToken
      });

      if (!isValid) {
        return new Response(JSON.stringify({
          valid: false,
          error: "Session expired or invalidated"
        }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({
        valid: true,
        role: profile.role
      }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ==========================================
    // LOGOUT - Invalidate session
    // ==========================================
    if (req.method === "POST" && action === "logout") {
      const body = await req.json();
      const { sessionToken } = body;

      // Invalidate session
      await supabase
        .from("user_sessions")
        .update({
          is_valid: false,
          invalidated_at: new Date().toISOString()
        })
        .eq("session_token", sessionToken);

      // Clear profile session
      await supabase
        .from("profiles")
        .update({
          active_session_token: null,
          session_expires_at: null
        })
        .eq("id", user.id);

      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ==========================================
    // CEO/ADMIN: GENERATE API KEY
    // ==========================================
    if (req.method === "POST" && action === "generate") {
      // Only CEO or admin can generate keys
      if (profile.role !== 'ceo' && profile.role !== 'admin') {
        return new Response(JSON.stringify({ error: "Only CEO or admin can generate API keys" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const body = await req.json();
      const { email, duration, standalone } = body;

      if (!duration) {
        return new Response(JSON.stringify({ error: "Duration required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (!standalone && !email) {
        return new Response(JSON.stringify({ error: "Email required for non-standalone keys" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Generate new API key
      const newKey = generateAPIKey();
      const expiresAt = calculateExpiryDate(duration);

      // Check if user with this email exists
      let targetUserId = null;
      if (email && !standalone) {
        const { data: existingProfile } = await supabase
          .from("profiles")
          .select("id")
          .eq("email", email)
          .maybeSingle();

        targetUserId = existingProfile?.id;
      }

      const { error: insertError } = await supabase
        .from("api_keys")
        .insert({
          user_id: targetUserId,
          key: newKey,
          assigned_email: email || 'standalone',
          duration,
          expires_at: expiresAt,
          is_active: true,
          is_standalone: standalone || false,
          created_by: user.id
        });

      if (insertError) {
        return new Response(JSON.stringify({ error: "Failed to generate key: " + insertError.message }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({
        success: true,
        key: newKey,
        email: email || 'standalone',
        duration,
        expiresAt
      }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ==========================================
    // CEO/ADMIN: LIST ALL API KEYS
    // ==========================================
    if (req.method === "GET" && action === "list") {
      if (profile.role !== 'ceo' && profile.role !== 'admin') {
        return new Response(JSON.stringify({ error: "Only CEO or admin can list API keys" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: keys, error: keysError } = await supabase
        .from("api_keys")
        .select("id, key, assigned_email, duration, expires_at, is_active, is_standalone, created_at, revoked_at, deleted_at, created_by")
        .is("deleted_at", null)
        .order("created_at", { ascending: false });

      if (keysError) {
        return new Response(JSON.stringify({ error: "Failed to fetch keys" }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ keys }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ==========================================
    // CEO/ADMIN: REVOKE API KEY
    // ==========================================
    if (req.method === "POST" && action === "revoke") {
      if (profile.role !== 'ceo' && profile.role !== 'admin') {
        return new Response(JSON.stringify({ error: "Only CEO or admin can revoke keys" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const body = await req.json();
      const { keyId } = body;

      if (!keyId) {
        return new Response(JSON.stringify({ error: "Key ID required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Revoke the key
      const { error: revokeError } = await supabase
        .from("api_keys")
        .update({
          is_active: false,
          revoked_at: new Date().toISOString()
        })
        .eq("id", keyId);

      if (revokeError) {
        return new Response(JSON.stringify({ error: "Failed to revoke key" }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Invalidate all sessions using this key
      await supabase
        .from("user_sessions")
        .update({
          is_valid: false,
          invalidated_at: new Date().toISOString()
        })
        .eq("api_key_id", keyId);

      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ==========================================
    // CEO/ADMIN: DELETE API KEY
    // ==========================================
    if (req.method === "POST" && action === "delete") {
      if (profile.role !== 'ceo' && profile.role !== 'admin') {
        return new Response(JSON.stringify({ error: "Only CEO or admin can delete keys" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const body = await req.json();
      const { keyId } = body;

      if (!keyId) {
        return new Response(JSON.stringify({ error: "Key ID required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Soft delete the key
      const { error: deleteError } = await supabase
        .from("api_keys")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", keyId);

      if (deleteError) {
        return new Response(JSON.stringify({ error: "Failed to delete key" }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Invalidate all sessions using this key
      await supabase
        .from("user_sessions")
        .update({
          is_valid: false,
          invalidated_at: new Date().toISOString()
        })
        .eq("api_key_id", keyId);

      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ==========================================
    // CEO/ADMIN: ACTIVATE API KEY
    // ==========================================
    if (req.method === "POST" && action === "activate") {
      if (profile.role !== 'ceo' && profile.role !== 'admin') {
        return new Response(JSON.stringify({ error: "Only CEO or admin can activate keys" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const body = await req.json();
      const { keyId } = body;

      if (!keyId) {
        return new Response(JSON.stringify({ error: "Key ID required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { error: activateError } = await supabase
        .from("api_keys")
        .update({
          is_active: true,
          revoked_at: null
        })
        .eq("id", keyId);

      if (activateError) {
        return new Response(JSON.stringify({ error: "Failed to activate key" }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ==========================================
    // TRACK LOGIN
    // ==========================================
    if (req.method === "POST" && action === "track-login") {
      const body = await req.json();
      const { email, userAgent, success, failureReason } = body;

      const ipAddress = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
                         req.headers.get("x-real-ip") ||
                         "Unknown";

      await supabase
        .from("login_history")
        .insert({
          user_id: user.id,
          email: email || user.email,
          ip_address: ipAddress,
          user_agent: userAgent,
          success: success !== false,
          failure_reason: failureReason
        });

      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ==========================================
    // CEO: VIEW LOGIN HISTORY
    // ==========================================
    if (req.method === "GET" && action === "login-history") {
      if (profile.role !== 'ceo') {
        return new Response(JSON.stringify({ error: "Only CEO can view login history" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: history, error: historyError } = await supabase
        .from("login_history")
        .select("*")
        .order("login_at", { ascending: false })
        .limit(100);

      if (historyError) {
        return new Response(JSON.stringify({ error: "Failed to fetch login history" }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ history }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ==========================================
    // GET USER'S OWN KEYS
    // ==========================================
    if (req.method === "GET") {
      const { data: userKeys, error: keysError } = await supabase
        .from("api_keys")
        .select("id, key, assigned_email, duration, expires_at, is_active, created_at")
        .or(`user_id.eq.${user.id},assigned_email.eq.${user.email}`)
        .is("deleted_at", null)
        .order("created_at", { ascending: false });

      if (keysError) {
        return new Response(JSON.stringify({ error: "Failed to fetch keys" }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ keys: userKeys, profile }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal server error";
    console.error("API Keys error:", error);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
