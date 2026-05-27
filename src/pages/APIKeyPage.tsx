import { useState } from "react";
import { Key, Loader2, Shield, AlertCircle, ArrowLeft } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";

export default function APIKeyPage() {
  const [apiKey, setApiKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { user, refreshProfile } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!apiKey.trim()) {
      setError("Please enter your API key");
      return;
    }

    setLoading(true);

    try {
      const { data: { session } } = await import("../lib/supabase").then((m) =>
        m.supabase.auth.getSession()
      );

      if (!session) {
        setError("Session expired. Please login again.");
        setLoading(false);
        return;
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/api-keys?action=validate`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ apiKey: apiKey.trim() }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Validation failed");
        setLoading(false);
        return;
      }

      if (!data.valid) {
        setError(data.error || "Invalid API key");
        setLoading(false);
        return;
      }

      // Store session token
      if (data.sessionToken) {
        localStorage.setItem("session_token", data.sessionToken);
      }

      // Refresh profile to get updated state
      await refreshProfile();

      // Navigate based on role
      if (data.role === "ceo") {
        window.location.hash = "#admin";
      } else {
        window.location.hash = "#dashboard";
      }
    } catch (err) {
      console.error("Validation error:", err);
      setError("Failed to validate API key. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleBackToHome = async () => {
    const { supabase } = await import("../lib/supabase");
    await supabase.auth.signOut();
    window.location.hash = "";
  };

  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        <button
          onClick={handleBackToHome}
          className="inline-flex items-center gap-2 text-white/40 hover:text-white text-sm mb-8 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to home
        </button>

        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-white/5 rounded-xl flex items-center justify-center mx-auto mb-6">
            <Key className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold mb-2">Enter Your API Key</h1>
          <p className="text-white/50 text-sm leading-relaxed">
            To access the SearchX platform, please enter the API key provided
            to you by the administrator.
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm flex items-start gap-3">
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-white/60 mb-2">API Key</label>
            <input
              type="text"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="skx_xxxxxxxxxxxxxxxx"
              required
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder-white/30 font-mono text-sm outline-none focus:border-white/30 transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-white text-black font-semibold rounded-lg hover:bg-white/90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-all"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Validating...</span>
              </>
            ) : (
              <>
                <Shield className="w-5 h-5" />
                <span>Validate & Continue</span>
              </>
            )}
          </button>
        </form>

        <div className="mt-6 p-4 bg-white/[0.02] border border-white/5 rounded-lg">
          <p className="text-xs text-white/40 text-center">
            Don't have an API key? Contact the administrator on Discord (ox7l) to
            activate your account.
          </p>
        </div>

        <div className="mt-4 text-center">
          <p className="text-sm text-white/30">
            Logged in as <span className="text-white/50">{user?.email}</span>
          </p>
        </div>
      </div>
    </div>
  );
}
