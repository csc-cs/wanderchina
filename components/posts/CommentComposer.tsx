'use client';

// CommentComposer — textarea + submit. `parentCommentId` switches the composer
// into reply mode (button label, replyTo banner, onSuccess callback). 2000-char
// limit enforced client-side per posts-interactions spec.

import { useState } from 'react';
import { useAuthAction } from '@/hooks/useRequireAuth';
import { useCreateCommentMutation } from '@/hooks/useComments';
import { AuthErrorBanner } from '@/components/auth/AuthErrorBanner';

const MAX_LEN = 2000;

export interface CommentComposerProps {
  postId: number;
  parentCommentId: number | null;
  onSubmitted?: () => void;
  onCancelReply?: () => void;
}

export default function CommentComposer({
  postId,
  parentCommentId,
  onSubmitted,
  onCancelReply,
}: CommentComposerProps) {
  const { user, hydrated, requireAuth } = useAuthAction();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const createMut = useCreateCommentMutation(postId);

  function submit() {
    const trimmed = text.trim();
    if (!trimmed) return;
    // Anonymous visitors may type into the box, but submitting sends them to
    // /login instead of silently doing nothing.
    if (!requireAuth()) return;
    setError(null);
    createMut.mutate(
      parentCommentId == null
        ? { content: trimmed }
        : { content: trimmed, parentCommentId },
      {
        onSuccess: () => {
          setText('');
          onSubmitted?.();
        },
        onError: (e) => setError(e.message),
      },
    );
  }

  const trimmedLen = text.trim().length;
  const tooLong = trimmedLen > MAX_LEN;
  const submitDisabled = !hydrated || trimmedLen === 0 || tooLong || createMut.isPending;
  const isReply = parentCommentId != null;

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-3">
      {isReply && (
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-brand-muted">
            Replying to comment #{parentCommentId}
          </p>
          {onCancelReply && (
            <button
              type="button"
              onClick={onCancelReply}
              className="text-xs font-medium text-brand-muted hover:underline focus-visible:outline-none focus-visible:underline"
            >
              Cancel reply
            </button>
          )}
        </div>
      )}
      <label htmlFor="comment-content" className="sr-only">
        Comment content
      </label>
      <textarea
        id="comment-content"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        maxLength={MAX_LEN + 50} /* allow over-typing so the error message shows */
        placeholder={user ? 'Write a comment…' : 'Sign in to comment'}
        disabled={!hydrated}
        className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-brand-ink placeholder:text-brand-muted focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20 disabled:opacity-60"
      />
      <div className="flex items-center justify-between">
        <span
          className={
            'text-xs ' +
            (tooLong ? 'text-rose-600' : 'text-brand-muted')
          }
          aria-live="polite"
        >
          {trimmedLen} / {MAX_LEN}
        </span>
        <button
          type="button"
          onClick={submit}
          disabled={submitDisabled}
          className="rounded-full bg-brand-primary px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 disabled:opacity-60"
        >
          {createMut.isPending ? 'Publishing…' : isReply ? 'Reply' : 'Publish'}
        </button>
      </div>

      {error && (
        <AuthErrorBanner variant="error" message={error} onDismiss={() => setError(null)} />
      )}
    </div>
  );
}