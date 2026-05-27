import { useState, useEffect } from "react";
import {
  Shield,
  Key,
  Users,
  Plus,
  Trash2,
  RotateCcw,
  Loader2,
  LogOut,
  Copy,
  Check,
  Clock,
  AlertCircle,
  History,
  Globe,
  Monitor,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";

interface APIKeyData {
  id: string;
  key: string;
  assigned_email: string;
  duration: string;
  expires_at: string | null;
  is_active: boolean;
  is_standalone: boolean;
  created_at: string;
  revoked_at: string | null;
  created_by: string | null;
}

interface LoginHistoryEntry {
  id: string;
  user_id: string;
  email: string;
  ip_address: string | null;
  user_agent: string | null;
  login_at: string;
  success: boolean;
}

export default function AdminPanel() {
  const [keys, setKeys] = useState<APIKeyData[]>([]);
  const [loginHistory, setLoginHistory] = useState<LoginHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingLogins, setLoadingLogins] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"keys" | "logins">("keys");

  // Form state
  const [showGenerateForm, setShowGenerateForm] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newDuration, setNewDuration] = useState("1_month");
  const [generatedKey, setGeneratedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [generateWithoutUser, setGenerateWithoutUser] = useState(false);

  const { user, profile, signOut } = useAuth();

  useEffect(() => {
    fetchKeys();
    fetchLoginHistory();
  }, []);

  const fetchKeys = async () => {
    try {
      const { data: { session } } = await import("../lib/supabase").then(m => m.supabase.auth.getSession());

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/api-keys?action=list`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${session?.access_token}`,
          },
        }
      );

      const data = await response.json();

      if (response.ok) {
        setKeys(data.keys || []);
      } else {
        setError(data.error || "Failed to fetch keys");
      }
    } catch (err) {
      setError("Failed to load API keys");
    } finally {
      setLoading(false);
    }
  };

  const fetchLoginHistory = async () => {
    try {
      const { data: { session } } = await import("../lib/supabase").then(m => m.supabase.auth.getSession());

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/api-keys?action=login-history`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${session?.access_token}`,
          },
        }
      );

      const data = await response.json();

      if (response.ok) {
        setLoginHistory(data.history || []);
      }
    } catch (err) {
    } finally {
      setLoadingLogins(false);
    }
  };

  const handleGenerateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setError(null);
    setSuccess(null);

    try {
      const { data: { session } } = await import("../lib/supabase").then(m => m.supabase.auth.getSession());

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/api-keys?action=generate`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${session?.access_token}`,
          },
          body: JSON.stringify({
            email: generateWithoutUser ? undefined : newEmail,
            duration: newDuration,
            standalone: generateWithoutUser,
          }),
        }
      );

      const data = await response.json();

      if (response.ok && data.success) {
        setGeneratedKey(data.key);
        setSuccess(generateWithoutUser ? "Standalone API key generated" : `API key generated for ${newEmail}`);
        fetchKeys();
        setNewEmail("");
        setNewDuration("1_month");
      } else {
        setError(data.error || "Failed to generate key");
      }
    } catch (err) {
      setError("Failed to generate API key");
    } finally {
      setGenerating(false);
    }
  };

  const handleDeleteKey = async (keyId: string) => {
    if (!confirm("Are you sure you want to DELETE this API key permanently? This cannot be undone.")) return;

    setActionLoading(keyId);
    setError(null);

    try {
      const { data: { session } } = await import("../lib/supabase").then(m => m.supabase.auth.getSession());

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/api-keys?action=delete`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${session?.access_token}`,
          },
          body: JSON.stringify({ keyId }),
        }
      );

      const data = await response.json();

      if (response.ok) {
        setSuccess("API key deleted permanently");
        fetchKeys();
      } else {
        setError(data.error || "Failed to delete key");
      }
    } catch (err) {
      setError("Failed to delete API key");
    } finally {
      setActionLoading(null);
    }
  };

  const handleRevokeKey = async (keyId: string) => {
    if (!confirm("Are you sure you want to revoke this API key?")) return;

    setActionLoading(keyId);
    setError(null);

    try {
      const { data: { session } } = await import("../lib/supabase").then(m => m.supabase.auth.getSession());

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/api-keys?action=revoke`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${session?.access_token}`,
          },
          body: JSON.stringify({ keyId }),
        }
      );

      const data = await response.json();

      if (response.ok) {
        setSuccess("API key revoked");
        fetchKeys();
      } else {
        setError(data.error || "Failed to revoke key");
      }
    } catch (err) {
      setError("Failed to revoke API key");
    } finally {
      setActionLoading(null);
    }
  };

  const handleActivateKey = async (keyId: string) => {
    setActionLoading(keyId);
    setError(null);

    try {
      const { data: { session } } = await import("../lib/supabase").then(m => m.supabase.auth.getSession());

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/api-keys?action=activate`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${session?.access_token}`,
          },
          body: JSON.stringify({ keyId }),
        }
      );

      const data = await response.json();

      if (response.ok) {
        setSuccess("API key activated");
        fetchKeys();
      } else {
        setError(data.error || "Failed to activate key");
      }
    } catch (err) {
      setError("Failed to activate API key");
    } finally {
      setActionLoading(null);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getDurationLabel = (duration: string) => {
    switch (duration) {
      case "1_month": return "1 Month";
      case "1_year": return "1 Year";
      case "lifetime": return "Lifetime";
      default: return duration;
    }
  };

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header */}
      <header className="border-b border-white/10 bg-black/50 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Shield className="w-6 h-6" />
            <span className="text-xl font-bold">Search<span className="text-white/40">X</span></span>
            <span className="text-white/30 text-sm ml-2">Admin Panel</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-white/40">{user?.email}</span>
            <a
              href="#dashboard"
              className="px-3 py-1.5 text-sm bg-white/5 hover:bg-white/10 rounded-lg transition-colors"
            >
              Dashboard
            </a>
            <button
              onClick={signOut}
              className="flex items-center gap-2 px-3 py-1.5 text-sm text-white/60 hover:text-white transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setActiveTab("keys")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
              activeTab === "keys"
                ? "bg-white text-black"
                : "bg-white/5 text-white/60 hover:bg-white/10"
            }`}
          >
            <Key className="w-4 h-4" />
            API Keys
          </button>
          <button
            onClick={() => setActiveTab("logins")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
              activeTab === "logins"
                ? "bg-white text-black"
                : "bg-white/5 text-white/60 hover:bg-white/10"
            }`}
          >
            <History className="w-4 h-4" />
            Login History
          </button>
        </div>

        {/* Error/Success Messages */}
        {error && (
          <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm flex items-center gap-3">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            {error}
          </div>
        )}
        {success && (
          <div className="mb-6 p-4 bg-green-500/10 border border-green-500/20 rounded-lg text-green-400 text-sm">
            {success}
          </div>
        )}

        {/* API Keys Tab */}
        {activeTab === "keys" && (
          <>
            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
              <div className="p-6 bg-white/[0.02] border border-white/5 rounded-xl">
                <div className="flex items-center gap-3 mb-2">
                  <Key className="w-5 h-5 text-white/40" />
                  <span className="text-white/60 text-sm">Total Keys</span>
                </div>
                <div className="text-3xl font-bold">{keys.length}</div>
              </div>
              <div className="p-6 bg-white/[0.02] border border-white/5 rounded-xl">
                <div className="flex items-center gap-3 mb-2">
                  <Check className="w-5 h-5 text-green-400/60" />
                  <span className="text-white/60 text-sm">Active Keys</span>
                </div>
                <div className="text-3xl font-bold">
                  {keys.filter(k => k.is_active).length}
                </div>
              </div>
              <div className="p-6 bg-white/[0.02] border border-white/5 rounded-xl">
                <div className="flex items-center gap-3 mb-2">
                  <Users className="w-5 h-5 text-white/40" />
                  <span className="text-white/60 text-sm">Unique Users</span>
                </div>
                <div className="text-3xl font-bold">
                  {new Set(keys.map(k => k.assigned_email).filter(Boolean)).size}
                </div>
              </div>
            </div>

            {/* Generate Key Form */}
            <div className="mb-8 p-6 bg-white/[0.02] border border-white/5 rounded-xl">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <Plus className="w-5 h-5" />
                  Generate New API Key
                </h2>
                <button
                  onClick={() => setShowGenerateForm(!showGenerateForm)}
                  className="text-sm text-white/60 hover:text-white"
                >
                  {showGenerateForm ? "Cancel" : "New Key"}
                </button>
              </div>

              {showGenerateForm && (
                <form onSubmit={handleGenerateKey} className="space-y-4">
                  <div className="flex items-center gap-3 mb-4">
                    <input
                      type="checkbox"
                      id="standalone"
                      checked={generateWithoutUser}
                      onChange={(e) => setGenerateWithoutUser(e.target.checked)}
                      className="w-4 h-4 rounded border-white/20 bg-white/5 text-white focus:ring-0 cursor-pointer"
                    />
                    <label htmlFor="standalone" className="text-sm text-white/60 cursor-pointer">
                      Generate standalone key (no user - anyone with the key can use it)
                    </label>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {!generateWithoutUser && (
                      <div>
                        <label className="block text-sm text-white/60 mb-2">User Email</label>
                        <input
                          type="email"
                          value={newEmail}
                          onChange={(e) => setNewEmail(e.target.value)}
                          placeholder="user@example.com"
                          required={!generateWithoutUser}
                          className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder-white/30 outline-none focus:border-white/30 transition-colors"
                        />
                      </div>
                    )}
                    <div className={generateWithoutUser ? "col-span-2" : ""}>
                      <label className="block text-sm text-white/60 mb-2">Duration</label>
                      <select
                        value={newDuration}
                        onChange={(e) => setNewDuration(e.target.value)}
                        className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white outline-none focus:border-white/30 transition-colors"
                      >
                        <option value="1_month">1 Month</option>
                        <option value="1_year">1 Year</option>
                        <option value="lifetime">Lifetime</option>
                      </select>
                    </div>
                    <div className="flex items-end">
                      <button
                        type="submit"
                        disabled={generating}
                        className="w-full py-3 bg-white text-black font-semibold rounded-lg hover:bg-white/90 disabled:opacity-50 flex items-center justify-center gap-2 transition-all"
                      >
                        {generating ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Generating...
                          </>
                        ) : (
                          <>
                            <Key className="w-4 h-4" />
                            Generate Key
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {generatedKey && (
                <div className="mt-4 p-4 bg-green-500/10 border border-green-500/20 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm text-green-400 mb-1">API Key Generated</div>
                      <div className="font-mono text-white">{generatedKey}</div>
                    </div>
                    <button
                      onClick={() => copyToClipboard(generatedKey)}
                      className="p-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
                    >
                      {copied ? <Check className="w-5 h-5 text-green-400" /> : <Copy className="w-5 h-5" />}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Keys Table */}
            <div className="bg-white/[0.02] border border-white/5 rounded-xl overflow-hidden">
              <div className="p-4 border-b border-white/5">
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <Key className="w-5 h-5" />
                  All API Keys
                </h2>
              </div>

              {loading ? (
                <div className="p-8 flex items-center justify-center">
                  <Loader2 className="w-6 h-6 animate-spin text-white/40" />
                </div>
              ) : keys.length === 0 ? (
                <div className="p-8 text-center text-white/40">No API keys generated yet</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                            <tr className="border-b border-white/5 text-left">
                            <th className="p-4 text-sm text-white/40 font-medium">Assigned Email</th>
                            <th className="p-4 text-sm text-white/40 font-medium">API Key</th>
                            <th className="p-4 text-sm text-white/40 font-medium">Duration</th>
                            <th className="p-4 text-sm text-white/40 font-medium">Status</th>
                            <th className="p-4 text-sm text-white/40 font-medium">Created</th>
                            <th className="p-4 text-sm text-white/40 font-medium">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {keys.map((key) => (
                            <tr key={key.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                              <td className="p-4">
                                <div className="text-sm">{key.assigned_email || "N/A"}</div>
                                {key.is_standalone && (
                                  <div className="text-xs text-amber-400 mt-1">Standalone</div>
                                )}
                              </td>
                              <td className="p-4 font-mono text-sm text-white/60">
                                {key.key.substring(0, 12)}...
                              </td>
                          <td className="p-4 text-sm">
                            <div className="flex items-center gap-2">
                              <Clock className="w-4 h-4 text-white/40" />
                              {getDurationLabel(key.duration)}
                            </div>
                            {key.expires_at && (
                              <div className="text-xs text-white/30 mt-1">
                                Expires: {new Date(key.expires_at).toLocaleDateString()}
                              </div>
                            )}
                          </td>
                          <td className="p-4">
                            <span
                              className={`px-2 py-1 text-xs rounded ${
                                key.is_active
                                  ? "bg-green-500/20 text-green-400"
                                  : "bg-red-500/20 text-red-400"
                              }`}
                            >
                              {key.is_active ? "Active" : "Revoked"}
                            </span>
                          </td>
                          <td className="p-4 text-sm text-white/60">
                            {new Date(key.created_at).toLocaleDateString()}
                          </td>
                          <td className="p-4">
                            <div className="flex items-center gap-2">
                              {key.is_active ? (
                                <button
                                  onClick={() => handleRevokeKey(key.id)}
                                  disabled={actionLoading === key.id}
                                  className="p-2 text-red-400 hover:bg-red-500/10 rounded-lg transition-colors disabled:opacity-50"
                                  title="Revoke"
                                >
                                  {actionLoading === key.id ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : (
                                    <RotateCcw className="w-4 h-4" />
                                  )}
                                </button>
                              ) : (
                                <button
                                  onClick={() => handleActivateKey(key.id)}
                                  disabled={actionLoading === key.id}
                                  className="p-2 text-green-400 hover:bg-green-500/10 rounded-lg transition-colors disabled:opacity-50"
                                  title="Activate"
                                >
                                  {actionLoading === key.id ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : (
                                    <Check className="w-4 h-4" />
                                  )}
                                </button>
                              )}
                              <button
                                onClick={() => copyToClipboard(key.key)}
                                className="p-2 text-white/40 hover:bg-white/10 rounded-lg transition-colors"
                                title="Copy"
                              >
                                <Copy className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDeleteKey(key.id)}
                                disabled={actionLoading === key.id}
                                className="p-2 text-red-500 hover:bg-red-500/10 rounded-lg transition-colors disabled:opacity-50"
                                title="Delete permanently"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}

        {/* Login History Tab */}
        {activeTab === "logins" && (
          <div className="bg-white/[0.02] border border-white/5 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-white/5">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <History className="w-5 h-5" />
                Login History
              </h2>
              <p className="text-sm text-white/40 mt-1">Recent login activity from all users</p>
            </div>

            {loadingLogins ? (
              <div className="p-8 flex items-center justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-white/40" />
              </div>
            ) : loginHistory.length === 0 ? (
              <div className="p-8 text-center text-white/40">No login history yet</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-white/5 text-left">
                      <th className="p-4 text-sm text-white/40 font-medium">Email</th>
                      <th className="p-4 text-sm text-white/40 font-medium">IP Address</th>
                      <th className="p-4 text-sm text-white/40 font-medium">User Agent</th>
                      <th className="p-4 text-sm text-white/40 font-medium">Status</th>
                      <th className="p-4 text-sm text-white/40 font-medium">Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loginHistory.map((entry) => (
                      <tr key={entry.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center">
                              {entry.email?.charAt(0).toUpperCase() || "U"}
                            </div>
                            <span className="text-sm">{entry.email}</span>
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <Globe className="w-4 h-4 text-white/40" />
                            <span className="text-sm font-mono text-white/60">
                              {entry.ip_address || "N/A"}
                            </span>
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <Monitor className="w-4 h-4 text-white/40" />
                            <span className="text-xs text-white/40 truncate max-w-xs">
                              {entry.user_agent || "N/A"}
                            </span>
                          </div>
                        </td>
                        <td className="p-4">
                          <span
                            className={`px-2 py-1 text-xs rounded ${
                              entry.success
                                ? "bg-green-500/20 text-green-400"
                                : "bg-red-500/20 text-red-400"
                            }`}
                          >
                            {entry.success ? "Success" : "Failed"}
                          </span>
                        </td>
                        <td className="p-4 text-sm text-white/60">
                          {new Date(entry.login_at).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
