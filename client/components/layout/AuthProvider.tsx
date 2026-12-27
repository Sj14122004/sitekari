"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import type { User } from "@/lib/types";

interface AuthValue {
  user: User | null;
  /** loading until the first check with the server; failed when the server could not be reached */
  status: "loading" | "ready" | "failed";
  setUser: (user: User | null) => void;
  logout: () => Promise<void>;
  retry: () => void;
}
const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthValue["status"]>("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api<{ user: User | null }>("/auth/me", { signal: controller.signal })
      .then((data) => { setUserState(data.user); setStatus("ready"); })
      .catch(() => { if (!controller.signal.aborted) setStatus("failed"); });
    return () => controller.abort();
  }, [attempt]);

  const setUser = useCallback((next: User | null) => { setUserState(next); setStatus("ready"); }, []);
  const logout = useCallback(async () => {
    await api("/auth/logout", { method: "POST" });
    setUserState(null);
  }, []);
  const retry = useCallback(() => { setStatus("loading"); setAttempt((n) => n + 1); }, []);

  const value = useMemo(() => ({ user, status, setUser, logout, retry }), [user, status, setUser, logout, retry]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
