'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { UserVO } from '@/types/auth';
import { meUser } from '@/lib/api/auth';

// localStorage cache key — ONLY for the UserVO shape (no JWT).
// The actual session token lives in an httpOnly cookie set by the backend,
// invisible to JavaScript (defense against XSS exfiltration).
const USER_CACHE_KEY = 'wanderchina.auth.user';

interface AuthState {
  user: UserVO | null;
}

interface AuthContextValue extends AuthState {
  signIn: (user: UserVO) => void;
  signOut: () => void;
  isAuthenticated: boolean;
  needsVerification: boolean;
  /** True after the first hydration effect has run. Use to gate auth-UI rendering. */
  hydrated: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readUserCache(): UserVO | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(USER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserVO;
    // Defensive: reject obviously-stale or malformed entries.
    if (!parsed || typeof parsed.email !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeUserCache(user: UserVO | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (user) {
      window.localStorage.setItem(USER_CACHE_KEY, JSON.stringify(user));
    } else {
      window.localStorage.removeItem(USER_CACHE_KEY);
    }
  } catch {
    /* ignore quota / disabled storage */
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Start with cached user for instant render on refresh, then async-validate
  // against the backend's /api/auth/me endpoint. If the cookie is invalid/expired,
  // the cached user is dropped silently.
  const [state, setState] = useState<AuthState>(() => ({ user: readUserCache() }));
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const live = await meUser(); // ← no token; uses cookie
        if (cancelled) return;
        if (live && live.status !== 'deleted') {
          setState({ user: live });
          writeUserCache(live);
        } else {
          setState({ user: null });
          writeUserCache(null);
        }
      } catch (err) {
        // Network failure / transient error — keep the cached user (best-effort UX).
        // Only mark hydrated so the UI can render; the cached state may be stale.
        // eslint-disable-next-line no-console
        console.warn('[AuthProvider] me() failed, using cached user:', err);
      } finally {
        if (!cancelled) setHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback((user: UserVO) => {
    setState({ user });
    writeUserCache(user);
  }, []);

  const signOut = useCallback(() => {
    setState({ user: null });
    writeUserCache(null);
    // NOTE: the httpOnly accessToken cookie is NOT cleared client-side.
    // It expires naturally after Max-Age=900 (15min).
    // Future: POST /api/auth/logout will explicitly clear it server-side.
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: state.user,
      signIn,
      signOut,
      isAuthenticated: Boolean(state.user),
      needsVerification: state.user?.status === 'email_unverified',
      hydrated,
    }),
    [state, signIn, signOut, hydrated],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>');
  return ctx;
}
