'use client';

// FavoriteToggle — filled-star (★) / outline-star (☆) toggle with count.
// Anonymous click MUST redirect to /login via useRequireAuth; authenticated
// click triggers useFavoriteToggleMutation (toggle semantics). Invalidates
// usePostQuery so the parent's `favoriteCount/userFavorited` reflects the
// new state without a manual refetch.

import { useState } from 'react';
import { Star } from 'lucide-react';
import { useAuthAction } from '@/hooks/useRequireAuth';
import { useFavoriteToggleMutation } from '@/hooks/useFavorites';
import { AuthErrorBanner } from '@/components/auth/AuthErrorBanner';

export interface FavoriteToggleProps {
  postId: number;
  favoriteCount: number;
  userFavorited: boolean;
}

export default function FavoriteToggle({
  postId,
  favoriteCount,
  userFavorited,
}: FavoriteToggleProps) {
  const { hydrated, requireAuth } = useAuthAction();
  const favMut = useFavoriteToggleMutation(postId);
  const [error, setError] = useState<string | null>(null);

  function toggle() {
    // Anonymous visitors SEE the count; only an actual click sends them to
    // /login (page-level `useRequireAuth` would redirect on mount and hide
    // the widget entirely).
    if (!requireAuth()) return;
    setError(null);
    favMut.mutate(undefined, {
      onError: (e) => setError(e.message),
    });
  }

  const disabled = !hydrated || favMut.isPending;

  return (
    <section
      aria-label="Favorite post"
      className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3"
    >
      <button
        type="button"
        onClick={toggle}
        disabled={disabled}
        aria-pressed={userFavorited}
        aria-label={userFavorited ? `Remove favorite (${favoriteCount})` : `Add favorite (${favoriteCount})`}
        className={
          'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 disabled:opacity-60 ' +
          (userFavorited
            ? 'border-amber-500 bg-amber-50 text-amber-700'
            : 'border-slate-300 text-brand-ink hover:bg-slate-50')
        }
      >
        <Star
          size={14}
          aria-hidden="true"
          fill={userFavorited ? 'currentColor' : 'none'}
        />
        <span>{userFavorited ? 'Favorited' : 'Favorite'}</span>
      </button>
      <span className="text-sm text-brand-muted" aria-live="polite">
        {favoriteCount}
      </span>

      {error && (
        <AuthErrorBanner variant="error" message={error} onDismiss={() => setError(null)} />
      )}
    </section>
  );
}