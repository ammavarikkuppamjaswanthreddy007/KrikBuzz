import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { authService, type AuthSession, type AuthUser } from '../services/authService';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  setSession: (session: AuthSession) => void;
  refreshProfile: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSessionState] = useState<AuthSession | null>(() =>
    authService.loadSession()
  );

  const setSession = useCallback((nextSession: AuthSession) => {
    authService.saveSession(nextSession);
    setSessionState(nextSession);
  }, []);

  const logout = useCallback(() => {
    authService.clearSession();
    setSessionState(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!session?.token) return;
    try {
      const freshUser = await authService.fetchMe(session.token);
      const updated: AuthSession = { token: session.token, user: freshUser };
      authService.saveSession(updated);
      setSessionState(updated);
    } catch {
      // Keep existing local session if server is temporarily offline
    }
  }, [session?.token]);

  useEffect(() => {
    if (session?.token) {
      void refreshProfile();
    }
    // Run once on initial mount when a stored token is present
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      isAuthenticated: Boolean(session?.token && session?.user),
      setSession,
      refreshProfile,
      logout,
    }),
    [session, setSession, refreshProfile, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>.');
  }
  return ctx;
}
