'use client';

// CreatePostClient — `/community/new` page. Requires auth: anonymous users
// are redirected to /login?redirect=/community/new by `useRequireAuth`.
// On submit, calls `useCreatePostMutation` and routes to the new detail page.

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PageSkeleton } from '@/components/auth/PageSkeleton';
import { PostForm } from '@/components/posts/PostForm';
import { useCreatePostMutation } from '@/hooks/usePosts';
import { useRequireAuth } from '@/hooks/useRequireAuth';
import type { CreatePostRequest } from '@/types/posts';

export function CreatePostClient() {
  const router = useRouter();
  const { hydrated, user } = useRequireAuth();
  // Hooks must run on every render; place them before any early return.
  const createMut = useCreatePostMutation();

  // Pre-hydration skeleton keeps the form from flashing in/out.
  if (!hydrated || !user) return <PageSkeleton />;

  const error = createMut.error?.message ?? null;
  const submitting = createMut.isPending;

  async function onSubmit(req: CreatePostRequest | import('@/types/posts').UpdatePostRequest) {
    // PostForm's onSubmit is typed as a union to support both create and
    // edit modes. In this page `mode === 'create'` so the runtime value is
    // always a `CreatePostRequest`; we narrow with the cast below.
    const createReq = req as CreatePostRequest;
    const result = await createMut.mutateAsync(createReq);
    router.replace(`/community/post/${result.id}`);
  }

  return (
    <main className="min-h-screen bg-brand-surface">
      <section className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <nav className="mb-6 text-sm text-brand-muted">
          <Link href="/" className="hover:text-brand-primary">
            ← Back to posts
          </Link>
        </nav>
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-brand-ink mb-2">Write a new post</h1>
          <p className="text-brand-muted">
            Share a Markdown travel story. You can save it as a draft and publish later.
          </p>
        </header>
        <div className="rounded-2xl bg-white shadow-sm p-6 sm:p-8 border border-slate-100">
          <PostForm
            mode="create"
            submitting={submitting}
            error={error}
            onSubmit={onSubmit}
            onCancel={() => router.replace('/')}
          />
        </div>
      </section>
    </main>
  );
}