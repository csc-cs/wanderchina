'use client';

// CommentList — top-level comments with per-item "View replies" expander and
// author-only soft-delete. Reply expansion is a separate query so the parent
// only fetches replies the user opens.
//
// Soft-delete UX mirrors PostDetailActions: inline confirmDelete state + an
// alertdialog-style confirm group, never `window.confirm`. Top-level comments
// AND replies can be deleted by their own author via DELETE /api/comments/{id}.

import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { useAuthAction } from '@/hooks/useRequireAuth';
import {
  useCommentRepliesQuery,
  useDeleteCommentMutation,
} from '@/hooks/useComments';
import { RelativeTime } from '@/components/common/RelativeTime';
import { AuthErrorBanner } from '@/components/auth/AuthErrorBanner';

type CommentVO = import('@/types/api').components['schemas']['CommentVO'];

export interface CommentListProps {
  postId: number;
  items: CommentVO[];
  /** Called with the comment the visitor wants to reply to. */
  onReply?: (comment: CommentVO) => void;
}

export default function CommentList({ postId, items, onReply }: CommentListProps) {
  const { user } = useAuth();

  if (items.length === 0) {
    return (
      <p className="text-sm text-brand-muted">No comments yet. Be the first to comment.</p>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {items.map((c) => (
        <CommentItem
          key={c.id}
          postId={postId}
          comment={c}
          currentUserId={user?.id}
          onReply={onReply}
        />
      ))}
    </ul>
  );
}

function CommentItem({
  postId,
  comment,
  currentUserId,
  onReply,
}: {
  postId: number;
  comment: CommentVO;
  currentUserId: number | undefined;
  onReply?: (comment: CommentVO) => void;
}) {
  const id = comment.id!;
  const [open, setOpen] = useState(false);
  const replies = useCommentRepliesQuery(postId, id);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const deleteMut = useDeleteCommentMutation(postId);
  const { requireAuth } = useAuthAction();

  const isAuthor = currentUserId !== undefined && currentUserId === comment.userId;
  const replyCount = comment.replyCount ?? 0;
  const deleting = deleteMut.isPending;

  function onConfirmDelete() {
    setError(null);
    setConfirmDelete(false);
    deleteMut.mutate(id, {
      onSettled: () => setError(null),
      onError: (e) => setError(e.message),
    });
  }

  function startReply() {
    // Anonymous visitors only get redirected when they actually click Reply.
    if (!requireAuth()) return;
    onReply?.(comment);
  }

  return (
    <li className="rounded-xl border border-slate-200 bg-white p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-brand-ink">{comment.nickname}</p>
          <p className="mt-1 whitespace-pre-wrap text-sm text-brand-ink">{comment.content}</p>
          <p className="mt-1 text-xs text-brand-muted">
            <RelativeTime iso={comment.createdAt!} />
            {replyCount > 0 && <> · {replyCount} {replyCount === 1 ? 'reply' : 'replies'}</>}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {onReply && (
            <button
              type="button"
              onClick={startReply}
              aria-label="Reply to comment"
              className="rounded-full px-2.5 py-1 text-xs font-medium text-brand-primary hover:bg-brand-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2"
            >
              Reply
            </button>
          )}
          {isAuthor && !confirmDelete && (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setConfirmDelete(true);
              }}
              disabled={deleting}
              aria-label="Delete comment"
              className="rounded-full p-1.5 text-rose-600 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 disabled:opacity-60"
            >
              <Trash2 size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {confirmDelete && (
        <div
          className="mt-2 flex items-center gap-2"
          role="alertdialog"
          aria-label="Confirm delete comment"
        >
          <span className="text-sm text-brand-ink">Delete this comment?</span>
          <button
            type="button"
            onClick={onConfirmDelete}
            disabled={deleting}
            className="rounded-full bg-rose-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 disabled:opacity-60"
          >
            {deleting ? 'Deleting…' : 'Yes, delete'}
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setConfirmDelete(false);
            }}
            disabled={deleting}
            className="rounded-full border border-slate-300 px-3 py-1.5 text-sm font-medium text-brand-ink hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 disabled:opacity-60"
          >
            Cancel
          </button>
        </div>
      )}

      {error && (
        <div className="mt-2">
          <AuthErrorBanner variant="error" message={error} onDismiss={() => setError(null)} />
        </div>
      )}

      {replyCount > 0 && (
        <div className="mt-2">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className="text-xs font-medium text-brand-primary hover:underline focus-visible:outline-none focus-visible:underline"
          >
            {open ? 'Hide replies' : `View ${replyCount} ${replyCount === 1 ? 'reply' : 'replies'}`}
          </button>

          {open && (
            <div className="mt-2 border-l-2 border-slate-200 pl-3">
              {replies.isLoading && <p className="text-xs text-brand-muted">Loading…</p>}
              {replies.isError && (
                <p className="text-xs text-rose-600">Failed to load replies.</p>
              )}
              {replies.data && (
                <ul className="flex flex-col gap-2">
                  {replies.data.map((r) => (
                    <ReplyItem
                      key={r.id}
                      reply={r}
                      postId={postId}
                      currentUserId={currentUserId}
                    />
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </li>
  );
}

function ReplyItem({
  reply,
  postId,
  currentUserId,
}: {
  reply: CommentVO;
  postId: number;
  currentUserId: number | undefined;
}) {
  const id = reply.id!;
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const deleteMut = useDeleteCommentMutation(postId);

  const isAuthor = currentUserId !== undefined && currentUserId === reply.userId;
  const deleting = deleteMut.isPending;

  function onConfirmDelete() {
    setError(null);
    setConfirmDelete(false);
    deleteMut.mutate(id, {
      onError: (e) => setError(e.message),
    });
  }

  return (
    <li className="text-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <span className="font-medium text-brand-ink">{reply.nickname}</span>
          <span className="text-brand-muted"> · <RelativeTime iso={reply.createdAt!} /></span>
          <p className="whitespace-pre-wrap text-brand-ink">{reply.content}</p>
        </div>
        {isAuthor && !confirmDelete && (
          <button
            type="button"
            onClick={() => {
              setError(null);
              setConfirmDelete(true);
            }}
            disabled={deleting}
            aria-label="Delete reply"
            className="rounded-full p-1 text-rose-600 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 disabled:opacity-60"
          >
            <Trash2 size={12} aria-hidden="true" />
          </button>
        )}
      </div>

      {confirmDelete && (
        <div
          className="mt-1 flex items-center gap-2"
          role="alertdialog"
          aria-label="Confirm delete reply"
        >
          <span className="text-xs text-brand-ink">Delete this reply?</span>
          <button
            type="button"
            onClick={onConfirmDelete}
            disabled={deleting}
            className="rounded-full bg-rose-600 px-2 py-1 text-xs font-medium text-white hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 disabled:opacity-60"
          >
            {deleting ? 'Deleting…' : 'Yes'}
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setConfirmDelete(false);
            }}
            disabled={deleting}
            className="rounded-full border border-slate-300 px-2 py-1 text-xs font-medium text-brand-ink hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 disabled:opacity-60"
          >
            Cancel
          </button>
        </div>
      )}

      {error && (
        <div className="mt-1">
          <AuthErrorBanner variant="error" message={error} onDismiss={() => setError(null)} />
        </div>
      )}
    </li>
  );
}