import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, setCsrfToken } from "../services/apiClient";
import { startSessionKeeper, stopSessionKeeper } from "../services/sessionKeeper";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // undefined = still checking, null = signed out
  const [user, setUser] = useState(undefined);

  const refresh = useCallback(async () => {
    try {
      const { data } = await api("/auth/me");
      setCsrfToken(data.csrfToken);
      setUser(data);
      startSessionKeeper();
    } catch {
      setUser(null);
      stopSessionKeeper();
    }
  }, []);

  useEffect(() => {
    refresh();
    const ended = () => setUser(null);
    window.addEventListener("tdcc-session-ended", ended);
    return () => window.removeEventListener("tdcc-session-ended", ended);
  }, [refresh]);

  const logout = useCallback(async () => {
    stopSessionKeeper();
    await api("/auth/logout", { method: "POST" }).catch(() => {});
    setCsrfToken("");
    setUser(null);
  }, []);

  // Route guards and menus only improve the experience; the server enforces every permission.
  const value = useMemo(() => {
    const permissions = new Set(user?.permissions ?? []);
    return {
      user,
      refresh,
      logout,
      can: (...codes) => codes.some((c) => permissions.has(c)),
      canContent: [...permissions].some((c) => c.startsWith("content.")),
    };
  }, [user, refresh, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
