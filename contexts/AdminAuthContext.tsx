"use client";

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

interface AdminAuthContextType {
  isAuthenticated: boolean;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => Promise<boolean>;
}

const AdminAuthContext = createContext<AdminAuthContextType | undefined>(undefined);
const SESSION_CHECK_INTERVAL_MS = 30_000;

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const validateSession = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/auth", {
        method: "GET",
        cache: "no-store",
      });

      if (!response.ok && response.status !== 401) {
        throw new Error(`Session validation failed with status ${response.status}`);
      }

      return response.ok;
    } catch (error) {
      console.error("Admin session validation error:", error);
      return false;
    }
  }, []);

  useEffect(() => {
    let active = true;
    localStorage.removeItem("adminAuth");
    localStorage.removeItem("admin_authenticated");

    void validateSession().then((authenticated) => {
      if (!active) return;
      setIsAuthenticated(authenticated);
      setIsLoading(false);
    });

    return () => {
      active = false;
    };
  }, [validateSession]);

  useEffect(() => {
    if (!isAuthenticated) return;

    const revalidate = async () => {
      setIsAuthenticated(await validateSession());
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void revalidate();
      }
    };

    const intervalId = window.setInterval(
      () => void revalidate(),
      SESSION_CHECK_INTERVAL_MS
    );
    window.addEventListener("focus", handleVisibilityChange);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleVisibilityChange);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [isAuthenticated, validateSession]);

  const login = async (username: string, password: string): Promise<boolean> => {
    try {
      const response = await fetch("/api/admin/auth", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username, password }),
      });

      if (response.ok) {
        setIsAuthenticated(true);
        return true;
      } else {
        return false;
      }
    } catch (error) {
      console.error("Login error:", error);
      return false;
    }
  };

  const logout = async (): Promise<boolean> => {
    setIsAuthenticated(false);

    try {
      const response = await fetch("/api/admin/auth", { method: "DELETE" });
      if (!response.ok) {
        throw new Error(`Logout failed with status ${response.status}`);
      }
      return true;
    } catch (error) {
      console.error("Admin logout error:", error);
      return false;
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500"></div>
      </div>
    );
  }

  return (
    <AdminAuthContext.Provider value={{ isAuthenticated, login, logout }}>
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const context = useContext(AdminAuthContext);
  if (context === undefined) {
    throw new Error("useAdminAuth must be used within an AdminAuthProvider");
  }
  return context;
}