'use client';

// PostListClient — public list of `status='published'` posts.
// Renders an empty-state CTA to /create and a top-right "Write" button for
// authenticated users (anonymous users see the same CTA without the button).

import Link from 'next/link';
import { useState } from 'react';
import { Plus } from 'lucide-react';
import { AuthErrorBanner } from '@/components/auth/AuthErrorBanner';
import { PostCard } from '@/components/posts/PostCard';
import { PostListSkeleton } from '@/components/posts/PostListSkeleton';
import { useAuth } from '@/components/auth/AuthProvider';
import { usePostsListQuery } from '@/hooks/usePosts';

const PAGE_SIZE = 20;

export function PostListClient() {
  const [page, setPage] = useState(1);
  const { isAuthenticated, hydrated } = useAuth();
  const { data, isLoading, isError, error, refetch } = usePostsListQuery(page, PAGE_SIZE);

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <main className="min-h-screen bg-brand-surface">
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <header className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-brand-primary mb-2">Traveler stories</p>
            <h1 className="text-3xl sm:text-4xl font-bold text-brand-ink mb-2">
              Latest posts from the community
            </h1>
            <p className="text-brand-muted max-w-2xl">
              Real itineraries, tips, and guides from travelers exploring China.
            </p>
          </div>
          {hydrated && isAuthenticated && (
            <Link
              href="/community/new"
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-brand-primary text-white px-5 py-2.5 text-sm font-medium hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2"
            >
              <Plus size={16} aria-hidden="true" />
              <span>Write a post</span>
            </Link>
          )}
        </header>

        {isLoading && <PostListSkeleton count={6} />}

        {isError && (
          <AuthErrorBanner
            variant="error"
            message={error instanceof Error ? error.message : 'Could not load posts.'}
            onDismiss={() => undefined}
          />
        )}

        {isError && (
          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => refetch()}
              className="rounded-full bg-brand-primary text-white px-5 py-2 text-sm font-medium hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2"
            >
              Retry
            </button>
          </div>
        )}

        {!isLoading && data && data.items.length === 0 && (
          <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-10 text-center">
            <div className="text-4xl mb-3">📝</div>
            <h2 className="text-lg font-semibold text-brand-ink mb-2">No posts yet.</h2>
            <p className="text-sm text-brand-muted mb-5">
              Be the first to share your China story.
            </p>
            <Link
              href="/community/new"
              className="inline-flex items-center gap-2 rounded-full bg-brand-primary text-white px-5 py-2.5 text-sm font-medium hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2"
            >
              <Plus size={16} aria-hidden="true" />
              <span>Write a post</span>
            </Link>
          </div>
        )}

        {!isLoading && data && data.items.length > 0 && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {data.items.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>

            {totalPages > 1 && (
              <nav
                aria-label="Pagination"
                className="mt-10 flex items-center justify-center gap-2"
              >
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="rounded-full border border-slate-300 px-4 py-2 text-sm font-medium text-brand-ink hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2"
                >
                  ← Previous
                </button>
                <span className="text-sm text-brand-muted px-3">
                  Page {page} of {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="rounded-full border border-slate-300 px-4 py-2 text-sm font-medium text-brand-ink hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2"
                >
                  Next →
                </button>
              </nav>
            )}
          </>
        )}
      </section>
    </main>
  );
}