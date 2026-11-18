import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/api/endpoints';
import { refreshSession, setAccessToken, setSessionLostHandler } from '@/api/http';
import type { User } from '@/types/api';

interface AuthState {
  user: User | null;
  ready: boolean;
  /** True after the user signed out in this tab, so the login screen can say so. */
  loggedOut: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (u: User) => void;
  setToken: (t: string) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [loggedOut, setLoggedOut] = useState(false);

  const clear = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    qc.clear();
  }, [qc]);

  useEffect(() => {
    setSessionLostHandler(clear);
    // Restore the session from the refresh cookie on page load.
    (async () => {
      if (await refreshSession()) {
        try {
          setUser((await authApi.me()).user);
        } catch {
          clear();
        }
      }
      setReady(true);
    })();
  }, [clear]);

  // Pick up role or permission changes an admin made while this tab was open.
  useEffect(() => {
    if (!user) return;
    const onFocus = () => {
      authApi
        .me()
        .then((r) => setUser(r.user))
        .catch(() => undefined);
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [user]);

  const value = useMemo<AuthState>(
    () => ({
      user,
      ready,
      loggedOut,
      login: async (email, password) => {
        const s = await authApi.login(email, password);
        setAccessToken(s.accessToken);
        setUser(s.user);
        setLoggedOut(false);
      },
      logout: async () => {
        await authApi.logout().catch(() => undefined);
        clear();
        setLoggedOut(true);
      },
      setUser,
      setToken: setAccessToken,
    }),
    [user, ready, loggedOut, clear],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
