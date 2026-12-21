/**
 * AuthContext — session management for WovenHaat.
 *
 * Provides: { user, isAuthenticated, isLoggedIn, login, register, googleLogin, loginWithGoogle, logout, updateProfile, clearError, loading, error }
 * Persists both wovenhaat_token and wovenhaat_user in localStorage.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import apiClient, { clearAuthToken, getAuthToken, setAuthToken } from "../services/apiClient.js";

const AuthContext = createContext(null);

const STORAGE_KEY = "wovenhaat_user";

function normalizeUser(raw) {
  if (!raw) return null;
  return {
    ...raw,
    id: raw.id || raw._id,
  };
}

/** Load saved session from localStorage — returns null if no session or token exists. */
function loadSession() {
  try {
    const token = getAuthToken();
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!token || !raw) return null;
    return normalizeUser(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadSession);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [authReady, setAuthReady] = useState(() => !getAuthToken());

  /* Persist user on every change */
  useEffect(() => {
    try {
      if (user) localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* storage unavailable */
    }
  }, [user]);

  /* Validate/refresh profile on mount when a token is present */
  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setAuthReady(true);
      return;
    }

    let cancelled = false;
    apiClient
      .get("/auth/profile")
      .then((data) => {
        if (!cancelled && data?.user) {
          const normalized = normalizeUser(data.user);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
          } catch {
            /* storage unavailable */
          }
          setUser(normalized);
        }
      })
      .catch((err) => {
        if (!cancelled && err?.status === 401) {
          clearAuthToken();
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) setAuthReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const persistAuthResponse = useCallback((data) => {
    if (data?.token) {
      setAuthToken(data.token);
    }
    const normalized = normalizeUser(data?.user);
    try {
      if (normalized) localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* storage unavailable */
    }
    setUser(normalized);
    setAuthReady(true);
    return normalized;
  }, []);

  /**
   * login({ email, password })
   * Calls POST /api/auth/login. Returns { ok, error }.
   */
  const login = useCallback(
    async ({ email, password }) => {
      setLoading(true);
      setError(null);
      try {
        if (!email || !password) throw new Error("Email and password are required.");
        const data = await apiClient.post("/auth/login", { email, password });
        persistAuthResponse(data);
        return { ok: true };
      } catch (err) {
        setError(err.message);
        return { ok: false, error: err.message };
      } finally {
        setLoading(false);
      }
    },
    [persistAuthResponse]
  );

  /**
   * register({ name, email, password })
   * Calls POST /api/auth/register. Returns { ok, error }.
   */
  const register = useCallback(
    async ({ name, email, password }) => {
      setLoading(true);
      setError(null);
      try {
        if (!name || !email || !password) throw new Error("All fields are required.");
        if (password.length < 8) throw new Error("Password must be at least 8 characters.");
        const data = await apiClient.post("/auth/register", { name, email, password });
        persistAuthResponse(data);
        return { ok: true };
      } catch (err) {
        setError(err.message);
        return { ok: false, error: err.message };
      } finally {
        setLoading(false);
      }
    },
    [persistAuthResponse]
  );

  /**
   * googleLogin({ access_token, credential })
   * Calls POST /api/auth/google. Returns { ok, error }.
   */
  const googleLogin = useCallback(
    async (tokenPayload) => {
      setLoading(true);
      setError(null);
      try {
        const data = await apiClient.post("/auth/google", tokenPayload);
        persistAuthResponse(data);
        return { ok: true };
      } catch (err) {
        setError(err.message);
        return { ok: false, error: err.message };
      } finally {
        setLoading(false);
      }
    },
    [persistAuthResponse]
  );

  const logout = useCallback(() => {
    clearAuthToken();
    setUser(null);
    setError(null);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const updateProfile = useCallback(async (updates) => {
    setError(null);
    const token = getAuthToken();
    if (!token) {
      setUser((prev) => (prev ? { ...prev, ...updates } : prev));
      return { ok: true };
    }

    try {
      const data = await apiClient.put("/auth/profile", updates);
      const updatedUser = normalizeUser(data?.user);
      if (updatedUser) {
        setUser((prev) => ({ ...(prev || {}), ...updatedUser }));
      } else {
        setUser((prev) => (prev ? { ...prev, ...updates } : prev));
      }
      return { ok: true, user: updatedUser };
    } catch (err) {
      setError(err.message);
      return { ok: false, error: err.message };
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: !!user,
      isLoggedIn: !!user,
      authReady,
      loading,
      error,
      login,
      register,
      googleLogin,
      loginWithGoogle: googleLogin,
      logout,
      clearError,
      updateProfile,
    }),
    [user, authReady, loading, error, login, register, googleLogin, logout, clearError, updateProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  return (
    ctx ?? {
      user: null,
      isAuthenticated: false,
      isLoggedIn: false,
      authReady: true,
      loading: false,
      error: null,
      login: async () => ({ ok: false }),
      register: async () => ({ ok: false }),
      googleLogin: async () => ({ ok: false }),
      loginWithGoogle: async () => ({ ok: false }),
      logout: () => {},
      clearError: () => {},
      updateProfile: async () => ({ ok: false }),
    }
  );
}

export default AuthContext;
