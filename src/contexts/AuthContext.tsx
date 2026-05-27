import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { supabase } from "../lib/supabase";
import type { User, Session } from "@supabase/supabase-js";

interface Profile {
  id: string;
  email: string;
  role: "user" | "admin" | "ceo";
  plan: string;
  active_session_token: string | null;
  session_expires_at: string | null;
  created_at: string;
  updated_at: string;
}

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  session: Session | null;
  loading: boolean;
  signUp: (email: string, password: string) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  validateSession: () => Promise<{ valid: boolean; reason?: string }>;
  checkAccess: () => Promise<{ has_access: boolean; role: string; reason?: string }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  // Fetch profile with retry
  const fetchProfile = async (userId: string, retries = 3): Promise<Profile | null> => {
    for (let i = 0; i < retries; i++) {
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("id, email, role, plan, active_session_token, session_expires_at, created_at, updated_at")
          .eq("id", userId)
          .maybeSingle();

        if (error) {
          console.error("Profile fetch error:", error);
          if (i < retries - 1) {
            await new Promise((resolve) => setTimeout(resolve, 500));
            continue;
          }
          return null;
        }

        if (data) {
          return data as Profile;
        }

        if (i < retries - 1) {
          await new Promise((resolve) => setTimeout(resolve, 500));
        }
      } catch (err) {
        console.error("Unexpected profile error:", err);
        if (i < retries - 1) {
          await new Promise((resolve) => setTimeout(resolve, 500));
        }
      }
    }
    return null;
  };

  // Refresh profile
  const refreshProfile = async () => {
    try {
      if (user) {
        const profileData = await fetchProfile(user.id);
        setProfile(profileData);
      }
    } catch (err) {
      console.error("Refresh profile error:", err);
    }
  };

  // Check access - validates backend-side
  const checkAccess = async (): Promise<{ has_access: boolean; role: string; reason?: string }> => {
    try {
      const {
        data: { session: currentSession },
      } = await supabase.auth.getSession();

      if (!currentSession) {
        return { has_access: false, role: "none", reason: "No active session" };
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/api-keys?action=check-access`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${currentSession.access_token}`,
          },
        }
      );

      const data = await response.json();
      return data;
    } catch (err) {
      console.error("Check access error:", err);
      return { has_access: false, role: "none", reason: "Failed to check access" };
    }
  };

  // Validate current session
  const validateSession = async (): Promise<{ valid: boolean; reason?: string }> => {
    try {
      const {
        data: { session: currentSession },
      } = await supabase.auth.getSession();

      if (!currentSession) {
        return { valid: false, reason: "No session" };
      }

      if (!profile?.active_session_token) {
        return { valid: false, reason: "No active session token" };
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/api-keys?action=validate-session`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${currentSession.access_token}`,
          },
          body: JSON.stringify({
            sessionToken: profile.active_session_token,
          }),
        }
      );

      const data = await response.json();
      return data;
    } catch (err) {
      console.error("Validate session error:", err);
      return { valid: false, reason: "Failed to validate session" };
    }
  };

  // Auth initialization
  useEffect(() => {
    let mounted = true;

    const initAuth = async () => {
      try {
        const {
          data: { session: initialSession },
        } = await supabase.auth.getSession();

        if (!mounted) return;

        setSession(initialSession);
        setUser(initialSession?.user ?? null);

        if (initialSession?.user) {
          const profileData = await fetchProfile(initialSession.user.id);
          if (!mounted) return;
          setProfile(profileData);
        } else {
          setProfile(null);
        }
      } catch (err) {
        console.error("Init auth error:", err);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    initAuth();

    // Auth state changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, newSession) => {
      setTimeout(async () => {
        if (!mounted) return;

        try {
          setSession(newSession);
          setUser(newSession?.user ?? null);

          if (newSession?.user) {
            const profileData = await fetchProfile(newSession.user.id, 5);

            if (!mounted) return;

            setProfile(profileData);
          } else {
            setProfile(null);
          }
        } catch (err) {
          console.error("Auth state error:", err);
        } finally {
          if (mounted) {
            setLoading(false);
          }
        }
      }, 0);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Sign up
  const signUp = async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
      });

      return { error };
    } catch (e) {
      return { error: e as Error };
    }
  };

  // Sign in
  const signIn = async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        // Track failed login
        await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/api-keys?action=track-login`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
            },
            body: JSON.stringify({
              email,
              userAgent: navigator.userAgent,
              success: false,
              failureReason: error.message,
            }),
          }
        );
      }

      return { error };
    } catch (e) {
      return { error: e as Error };
    }
  };

  // Sign out
  const signOut = async () => {
    try {
      // Invalidate session on backend
      if (profile?.active_session_token) {
        const {
          data: { session: currentSession },
        } = await supabase.auth.getSession();

        if (currentSession) {
          await fetch(
            `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/api-keys?action=logout`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${currentSession.access_token}`,
              },
              body: JSON.stringify({
                sessionToken: profile.active_session_token,
              }),
            }
          );
        }
      }

      await supabase.auth.signOut();

      setUser(null);
      setProfile(null);
      setSession(null);
    } catch (err) {
      console.error("Sign out error:", err);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        session,
        loading,
        signUp,
        signIn,
        signOut,
        refreshProfile,
        validateSession,
        checkAccess,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }

  return context;
}
