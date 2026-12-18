'use client';

// PostDetailClient — `/community/post/[id]` page. Public; the post-author bar
// appears only when the viewer's user id matches `post.author.userId`.

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthErrorBanner } from '@/components/auth/AuthErrorBanner';
import { PageSkeleton } from '@/components/auth/PageSkeleton';
import CommentSection from '@/components/posts/CommentSection';
import FavoriteToggle from '@/components/posts/FavoriteToggle';
import { PostAuthorByline } from '@/components/posts/PostAuthorByline';
import { PostBody } from '@/components/posts/PostBody';
import { PostDetailActions } from '@/components/posts/PostDetailActions';
import { PostStatusBadge } from '@/components/posts/PostStatusBadge';
import VoteBar from '@/components/posts/VoteBar';
import { useAuth } from '@/components/auth/AuthProvider';
import { usePostQuery } from '@/hooks/usePosts';

export interface PostDetailClientProps {
  postId: number;
}

export function PostDetailClient({ postId }: PostDetailClientProps) {
  const router = useRouter();
  const { user, hydrated } = useAuth();
  const { data, isLoading, isError, error, refetch } = usePostQuery(postId);

  if (postId <= 0) {
    return (
      <main className="min-h-screen bg-brand-surface flex items-center justify-center">
        <p className="text-brand-muted">Invalid post id.</p>
      </main>
    );
  }

  if (isLoading || (!isError && !data)) return <PageSkeleton />;

  if (isError) {
    const status = (error as Error & { status?: number })?.status;
    const message =
      status === 404
        ? 'Post not found or has been removed.'
        : status === 401
          ? 'You need to sign in to view this post.'
          : (error instanceof Error ? error.message : 'Could not load post.');
    return (
      <main className="min-h-screen bg-brand-surface">
        <section className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-14">
          <AuthErrorBanner variant="error" message={message} />
          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={() => refetch()}
              className="rounded-full bg-brand-primary text-white px-5 py-2 text-sm font-medium hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => router.replace('/')}
              className="rounded-full border border-slate-300 text-brand-ink px-5 py-2 text-sm font-medium hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2"
            >
              Back to posts
            </button>
          </div>
        </section>
      </main>
    );
  }

  const post = data;
  const isAuthor = Boolean(hydrated && user && user.id === post.author.userId);

  return (
    <main className="min-h-screen bg-brand-surface">
      <article className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <nav className="mb-6 text-sm text-brand-muted">
          <Link href="/" className="hover:text-brand-primary">
            ← Back to posts
          </Link>
        </nav>

        <header className="mb-8 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <PostStatusBadge status={post.status} />
            {post.tags.map((tag) => (
              <span
                key={tag}
                className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-brand-muted"
              >
                #{tag}
              </span>
            ))}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-brand-ink leading-tight">
            {post.title}
          </h1>
          <PostAuthorByline author={post.author} createdAt={post.publishedAt ?? post.createdAt} />
        </header>

        {post.coverImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.coverImage}
            alt={post.title}
            className="mb-8 aspect-[16/9] w-full rounded-2xl object-cover shadow-md"
          />
        )}

        <PostBody content={post.content} className="mb-6" />

        <div className="mb-8 flex flex-wrap items-start gap-3">
          <VoteBar
            postId={post.id}
            upCount={post.upCount ?? 0}
            downCount={post.downCount ?? 0}
            userVote={(post.userVote as 'up' | 'down' | null) ?? null}
          />
          <FavoriteToggle
            postId={post.id}
            favoriteCount={post.favoriteCount ?? 0}
            userFavorited={post.userFavorited ?? false}
          />
        </div>

        <div className="mb-8">
          <CommentSection postId={post.id} />
        </div>

        {isAuthor && (
          <div className="mb-8">
            <PostDetailActions post={post} />
          </div>
        )}

        <footer className="border-t border-slate-200 pt-6 text-xs text-brand-muted">
          <p>
            Post #{post.id} · last updated{' '}
            {new Date(post.updatedAt).toLocaleString()}
          </p>
        </footer>
      </article>
    </main>
  );
}