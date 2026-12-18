'use client';

// VoteBar — UP / DOWN buttons with counts + current-user highlight.
// Anonymous click on either button MUST redirect to /login via useRequireAuth;
// authenticated click triggers useVoteMutation (three-state). Invalidates
// usePostQuery so the parent's `upCount/downCount/userVote` reflects the new
// state without a manual refetch.

import { useState } from 'react';
import { ThumbsUp, ThumbsDown } from 'lucide-react';
import { useAuthAction } from '@/hooks/useRequireAuth';
import { useVoteMutation } from '@/hooks/useVotes';
import { AuthErrorBanner } from '@/components/auth/AuthErrorBanner';

export interface VoteBarProps {
  postId: number;
  upCount: number;
  downCount: number;
  userVote: 'up' | 'down' | null;
}

export default function VoteBar({ postId, upCount, downCount, userVote }: VoteBarProps) {
  const { hydrated, requireAuth } = useAuthAction();
  const voteMut = useVoteMutation(postId);
  const [error, setError] = useState<string | null>(null);

  function cast(voteType: 'up' | 'down') {
    // Anonymous visitors SEE the counts; only an actual click sends them to
    // /login (page-level `useRequireAuth` would redirect on mount and hide
    // the widget entirely).
    if (!requireAuth()) return;
    setError(null);
    voteMut.mutate({ voteType } as import('@/types/api').components['schemas']['VoteRequest'], {
      onError: (e) => setError(e.message),
    });
  }

  const upActive = userVote === 'up';
  const downActive = userVote === 'down';
  const disabled = !hydrated || voteMut.isPending;

  return (
    <section
      aria-label="Post votes"
      className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3"
    >
      <button
        type="button"
        onClick={() => cast('up')}
        disabled={disabled}
        aria-pressed={upActive}
        aria-label={`Upvote (${upCount})`}
        className={
          'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 disabled:opacity-60 ' +
          (upActive
            ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
            : 'border-slate-300 text-brand-ink hover:bg-slate-50')
        }
      >
        <ThumbsUp size={14} aria-hidden="true" />
        <span>{upCount}</span>
      </button>

      <button
        type="button"
        onClick={() => cast('down')}
        disabled={disabled}
        aria-pressed={downActive}
        aria-label={`Downvote (${downCount})`}
        className={
          'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 disabled:opacity-60 ' +
          (downActive
            ? 'border-rose-500 bg-rose-50 text-rose-700'
            : 'border-slate-300 text-brand-ink hover:bg-slate-50')
        }
      >
        <ThumbsDown size={14} aria-hidden="true" />
        <span>{downCount}</span>
      </button>

      {error && (
        <AuthErrorBanner variant="error" message={error} onDismiss={() => setError(null)} />
      )}
    </section>
  );
}