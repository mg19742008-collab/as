import { useEffect, useState, useRef } from "react";
import { Shield, AlertCircle } from "lucide-react";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import LandingPage from "./pages/LandingPage";
import AuthPage from "./pages/AuthPage";
import APIKeyPage from "./pages/APIKeyPage";
import Dashboard from "./pages/Dashboard";
import AdminPanel from "./pages/AdminPanel";

function AppContent() {
  const { user, profile, loading, checkAccess } = useAuth();
  const [route, setRoute] = useState<string>("");
  const [accessChecked, setAccessChecked] = useState(false);
  const [hasAccess, setHasAccess] = useState(false);
  const checkingRef = useRef(false);

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.slice(1) || "";
      setRoute(hash);
    };

    handleHashChange();

    window.addEventListener("hashchange", handleHashChange);

    return () => {
      window.removeEventListener("hashchange", handleHashChange);
    };
  }, []);

  // Check access periodically for logged-in users
  useEffect(() => {
    if (!user || !profile) {
      setAccessChecked(false);
      setHasAccess(false);
      return;
    }

    // CEO always has access
    if (profile.role === "ceo") {
      setHasAccess(true);
      setAccessChecked(true);
      return;
    }

    const checkUserAccess = async () => {
      if (checkingRef.current) return;
      checkingRef.current = true;

      try {
        const result = await checkAccess();
        setHasAccess(result.has_access);
        setAccessChecked(true);

        if (!result.has_access && route !== "apikey") {
          // Force logout if access revoked
          window.location.hash = "#apikey";
        }
      } catch (err) {
        console.error("Access check failed:", err);
        setHasAccess(false);
        setAccessChecked(true);
      } finally {
        checkingRef.current = false;
      }
    };

    // Check immediately
    checkUserAccess();

    // Check every 30 seconds
    const interval = setInterval(checkUserAccess, 30000);

    return () => {
      clearInterval(interval);
    };
  }, [user, profile, checkAccess, route]);

  // Loading screen
  if (loading) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center gap-4">
        <Shield className="w-10 h-10 text-white animate-pulse" />
        <div className="flex items-center gap-1">
          <div
            className="w-2 h-2 rounded-full bg-white animate-bounce"
            style={{ animationDelay: "0ms" }}
          />
          <div
            className="w-2 h-2 rounded-full bg-white animate-bounce"
            style={{ animationDelay: "150ms" }}
          />
          <div
            className="w-2 h-2 rounded-full bg-white animate-bounce"
            style={{ animationDelay: "300ms" }}
          />
        </div>
      </div>
    );
  }

  // Admin route (CEO only)
  if (route === "admin") {
    if (!user) {
      window.location.hash = "#login";
      return null;
    }

    if (profile?.role !== "ceo") {
      return (
        <div className="min-h-screen bg-black flex flex-col items-center justify-center gap-4 p-6">
          <AlertCircle className="w-12 h-12 text-red-500" />
          <div className="text-center">
            <h2 className="text-xl font-bold mb-2">Access Denied</h2>
            <p className="text-white/50">
              You don't have permission to access this page.
            </p>
          </div>
          <button
            onClick={() => (window.location.hash = "#dashboard")}
            className="px-4 py-2 bg-white text-black rounded-lg hover:bg-white/90"
          >
            Go to Dashboard
          </button>
        </div>
      );
    }

    if (!accessChecked) {
      return (
        <div className="min-h-screen bg-black flex flex-col items-center justify-center gap-4">
          <Shield className="w-10 h-10 text-white animate-pulse" />
          <p className="text-white/50">Verifying access...</p>
        </div>
      );
    }

    if (!hasAccess && profile?.role !== "ceo") {
      window.location.hash = "#apikey";
      return null;
    }

    return <AdminPanel />;
  }

  // Dashboard route
  if (route === "dashboard") {
    if (!user) {
      window.location.hash = "#login";
      return null;
    }

    // CEO can always access
    if (profile?.role !== "ceo") {
      if (!accessChecked) {
        return (
          <div className="min-h-screen bg-black flex flex-col items-center justify-center gap-4">
            <Shield className="w-10 h-10 text-white animate-pulse" />
            <p className="text-white/50">Verifying access...</p>
          </div>
        );
      }

      if (!hasAccess) {
        window.location.hash = "#apikey";
        return null;
      }
    }

    return <Dashboard />;
  }

  // API Key page
  if (route === "apikey") {
    if (!user) {
      window.location.hash = "#login";
      return null;
    }

    return <APIKeyPage />;
  }

  // Login/Register
  if (route === "login" || route === "register") {
    if (user) {
      if (profile?.role === "ceo") {
        window.location.hash = "#admin";
      } else {
        window.location.hash = "#apikey";
      }
      return null;
    }

    return <AuthPage />;
  }

  // Default route
  if (user) {
    if (profile?.role === "ceo") {
      window.location.hash = "#admin";
    } else if (hasAccess || accessChecked === false) {
      // If we haven't checked access yet or they have access
      if (!accessChecked && profile?.role !== "ceo") {
        // Wait for access check
        return (
          <div className="min-h-screen bg-black flex flex-col items-center justify-center gap-4">
            <Shield className="w-10 h-10 text-white animate-pulse" />
            <p className="text-white/50">Verifying access...</p>
          </div>
        );
      }

      if (hasAccess) {
        window.location.hash = "#dashboard";
      } else {
        window.location.hash = "#apikey";
      }
    } else {
      window.location.hash = "#apikey";
    }
    return null;
  }

  return <LandingPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
