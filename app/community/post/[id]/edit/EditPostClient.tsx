'use client';

// EditPostClient — `/community/post/[id]/edit` page.
//
// Behavior:
//   - Anonymous users → redirected to /login?redirect=… via useRequireAuth
//   - Authenticated but not the author → renders a forbidden banner,
//     does NOT load the form
//   - Author → loads the post into `<PostForm mode="edit" />` and submits
//     via `useUpdatePostMutation`, then `router.replace(/community/post/[id])`

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AuthErrorBanner } from '@/components/auth/AuthErrorBanner';
import { PageSkeleton } from '@/components/auth/PageSkeleton';
import { PostForm } from '@/components/posts/PostForm';
import { useAuth } from '@/components/auth/AuthProvider';
import {
  usePostQuery,
  useUpdatePostMutation,
} from '@/hooks/usePosts';
import { useRequireAuth } from '@/hooks/useRequireAuth';
import type { UpdatePostRequest } from '@/types/posts';

export interface EditPostClientProps {
  postId: number;
}

export function EditPostClient({ postId }: EditPostClientProps) {
  const router = useRouter();
  const { hydrated, user } = useRequireAuth();
  const { data: post, isLoading, isError, error } = usePostQuery(postId);
  const updateMut = useUpdatePostMutation(postId);
  const [localError, setLocalError] = useState<string | null>(null);

  if (!hydrated || !user) return <PageSkeleton />;

  if (postId <= 0 || isError) {
    const status = (error as Error & { status?: number })?.status;
    const message =
      status === 404
        ? 'Post not found or has been removed.'
        : (error instanceof Error ? error.message : 'Could not load post.');
    return (
      <main className="min-h-screen bg-brand-surface">
        <section className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-14">
          <AuthErrorBanner variant="error" message={message} />
          <button
            type="button"
            onClick={() => router.replace('/')}
            className="mt-6 rounded-full border border-slate-300 text-brand-ink px-5 py-2 text-sm font-medium hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2"
          >
            Back to posts
          </button>
        </section>
      </main>
    );
  }

  if (isLoading || !post) return <PageSkeleton />;

  // Author gate: viewer must own the post.
  if (post.author.userId !== user.id) {
    return (
      <main className="min-h-screen bg-brand-surface">
        <section className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-14">
          <AuthErrorBanner
            variant="error"
            message="You can only edit your own posts."
          />
          <Link
            href={`/community/post/${post.id}`}
            className="mt-6 inline-flex items-center gap-1 text-sm font-medium text-brand-primary hover:underline"
          >
            ← Back to post
          </Link>
        </section>
      </main>
    );
  }

  const submitting = updateMut.isPending;
  const serverError = updateMut.error?.message ?? null;

  async function onSubmit(req: UpdatePostRequest) {
    setLocalError(null);
    // PATCH semantics: if the form only contained empty optional fields
    // (everything unchanged), reject — there must be at least one field.
    if (Object.keys(req).length === 0) {
      setLocalError('Nothing change to save.');
      return;
    }
    try {
      await updateMut.mutateAsync(req);
      router.replace(`/community/post/${postId}`);
    } catch (e) {
      // Error surfaces via `updateMut.error`, but we also keep a local copy
      // so the banner doesn't disappear on subsequent edits.
      setLocalError(e instanceof Error ? e.message : 'Failed to update post.');
    }
  }

  return (
    <main className="min-h-screen bg-brand-surface">
      <section className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <nav className="mb-6 text-sm text-brand-muted">
          <Link href={`/community/post/${postId}`} className="hover:text-brand-primary">
            ← Back to post
          </Link>
        </nav>
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-brand-ink mb-2">Edit post</h1>
          <p className="text-brand-muted">
            Change the title, content, cover, or status. Use the action bar on the post page to publish or delete.
          </p>
        </header>
        <div className="rounded-2xl bg-white shadow-sm p-6 sm:p-8 border border-slate-100">
          <PostForm
            mode="edit"
            initial={post}
            submitting={submitting}
            error={localError ?? null}
            onSubmit={onSubmit}
            onCancel={() => router.replace(`/community/post/${postId}`)}
          />
          {/* Server-side error from the mutation; `localError` is the more
              proximate copy, but if neither is set we still show the mutation
              error so the user sees a message. */}
          {!localError && serverError && (
            <div className="mt-4">
              <AuthErrorBanner variant="error" message={serverError} />
            </div>
          )}
        </div>
      </section>
    </main>
  );
}