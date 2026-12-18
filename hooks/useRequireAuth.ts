'use client';

// `useRequireAuth` — redirects to /login if the current viewer is anonymous.
// Mirrors the inverse pattern at `app/login/page.tsx:49-53`: that page
// already pushes authenticated users back to `/`; we do the same for
// anonymous users trying to reach an auth-only page.
//
// Returns the hydration-aware auth state so callers can render a skeleton
// while `hydrated === false` (avoids a redirect flash on initial render).

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/components/auth/AuthProvider';

export function useRequireAuth(redirectTo = '/login') {
  const router = useRouter();
  const pathname = usePathname();
  const { user, hydrated } = useAuth();

  useEffect(() => {
    if (!hydrated) return;
    if (user) return;
    // Encode the current path so /login can `router.replace(redirectTo)` after sign-in.
    // `safeRedirectTarget` in lib/api/auth.ts already rejects non-`/` and `//` inputs.
    const target = `${redirectTo}?redirect=${encodeURIComponent(pathname ?? '/')}`;
    router.replace(target);
  }, [hydrated, user, pathname, redirectTo, router]);

  return { user, hydrated };
}

// `useAuthAction` — the on-demand counterpart of `useRequireAuth`.
//
// `useRequireAuth` is a PAGE-level guard: it redirects the moment the
// component mounts. That is right for pages nobody may see anonymously
// (create post, edit post) but wrong for widgets embedded in a page the
// anonymous visitor is allowed to read (vote bar, favorite button, comment
// box) — there the visitor must SEE the widget and only be redirected when
// they actually try to act.
//
// `requireAuth()` returns true when the visitor is signed in (caller
// proceeds), false after it has redirected an anonymous visitor to /login.
export function useAuthAction(redirectTo = '/login') {
  const router = useRouter();
  const pathname = usePathname();
  const { user, hydrated } = useAuth();

  function requireAuth(): boolean {
    if (user) return true;
    const target = `${redirectTo}?redirect=${encodeURIComponent(pathname ?? '/')}`;
    router.replace(target);
    return false;
  }

  return { user, hydrated, requireAuth };
}