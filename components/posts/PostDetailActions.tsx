'use client';

// PostDetailActions — author-only action bar for the detail page.
//
// Rendered when `viewer.id === post.author.userId`. The bar exposes:
//   - Edit           → `/community/post/[id]/edit`
//   - Publish / Unpublish → toggle `status` via PATCH
//   - Delete         → soft delete (backend `BaseEntity.softDelete()`),
//                      then `router.replace('/')`
//
// All three flows funnel through React Query mutations defined in
// `hooks/usePosts.ts`. On any 4xx, the inline `error` state shows the
// backend message via `AuthErrorBanner` (`variant="error"`).

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Trash2, Edit3, Send, Undo2 } from 'lucide-react';
import { AuthErrorBanner } from '@/components/auth/AuthErrorBanner';
import {
  useDeletePostMutation,
  useUpdatePostMutation,
} from '@/hooks/usePosts';
import type { PostStatus, PostVO } from '@/types/posts';

export interface PostDetailActionsProps {
  post: PostVO;
}

export function PostDetailActions({ post }: PostDetailActionsProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const updateMut = useUpdatePostMutation(post.id);
  const deleteMut = useDeletePostMutation();

  async function togglePublish() {
    setError(null);
    const next: PostStatus = post.status === 'draft' ? 'published' : 'draft';
    try {
      await updateMut.mutateAsync({ status: next });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update status');
    }
  }

  async function onDelete() {
    setError(null);
    try {
      await deleteMut.mutateAsync(post.id);
      router.replace('/');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to delete post');
      setConfirmDelete(false);
    }
  }

  const publishing = updateMut.isPending;
  const deleting = deleteMut.isPending;

  return (
    <section
      aria-label="Author actions"
      className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-brand-surface p-4"
    >
      {error && <AuthErrorBanner variant="error" message={error} onDismiss={() => setError(null)} />}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => router.push(`/community/post/${post.id}/edit`)}
          className="inline-flex items-center gap-1.5 rounded-full bg-brand-primary text-white px-4 py-2 text-sm font-medium hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 disabled:opacity-60"
          disabled={publishing || deleting}
        >
          <Edit3 size={14} aria-hidden="true" />
          <span>Edit</span>
        </button>

        <button
          type="button"
          onClick={togglePublish}
          disabled={publishing || deleting}
          className="inline-flex items-center gap-1.5 rounded-full border border-brand-primary text-brand-primary px-4 py-2 text-sm font-medium hover:bg-brand-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 disabled:opacity-60"
          aria-label={post.status === 'draft' ? 'Publish this draft' : 'Unpublish (return to draft)'}
        >
          {post.status === 'draft' ? (
            <>
              <Send size={14} aria-hidden="true" />
              <span>{publishing ? 'Publishing…' : 'Publish'}</span>
            </>
          ) : (
            <>
              <Undo2 size={14} aria-hidden="true" />
              <span>{publishing ? 'Unpublishing…' : 'Unpublish'}</span>
            </>
          )}
        </button>

        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            disabled={publishing || deleting}
            className="inline-flex items-center gap-1.5 rounded-full border border-rose-300 text-rose-700 px-4 py-2 text-sm font-medium hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 disabled:opacity-60"
          >
            <Trash2 size={14} aria-hidden="true" />
            <span>Delete</span>
          </button>
        ) : (
          <div className="flex items-center gap-2" role="alertdialog" aria-label="Confirm delete">
            <span className="text-sm text-brand-ink">Delete this post?</span>
            <button
              type="button"
              onClick={onDelete}
              disabled={deleting}
              className="rounded-full bg-rose-600 text-white px-3 py-1.5 text-sm font-medium hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 disabled:opacity-60"
            >
              {deleting ? 'Deleting…' : 'Yes, delete'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              disabled={deleting}
              className="rounded-full border border-slate-300 text-brand-ink px-3 py-1.5 text-sm font-medium hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </section>
  );
}