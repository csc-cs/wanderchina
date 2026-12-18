'use client';

// PostCard — list-item card. Cover image + status badge + title + tags +
// author byline + relative time. Used by `PostListClient.tsx`.
//
// Image choice: plain <img>, not next/image. We avoid the `remotePatterns`
// whitelist (which only contains unsplash / picsum) because authors can
// supply any URL via `coverImage`. See plan "Ponytail Deferred" for the
// follow-up to whitelist user-supplied hosts and migrate to <Image fill>.

import Link from 'next/link';
import { PostAuthorByline } from '@/components/posts/PostAuthorByline';
import { PostStatusBadge } from '@/components/posts/PostStatusBadge';
import type { PostVO } from '@/types/posts';

export interface PostCardProps {
  post: PostVO;
}

export function PostCard({ post }: PostCardProps) {
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm hover:shadow-lg transition-shadow border border-slate-100 motion-safe:animate-fade-in">
      <Link
        href={`/community/post/${post.id}`}
        className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2"
        aria-label={`Read post: ${post.title}`}
      >
        {post.coverImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.coverImage}
            alt={post.title}
            loading="lazy"
            className="aspect-[16/10] w-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
          />
        ) : (
          <div
            aria-hidden="true"
            className="aspect-[16/10] w-full bg-gradient-to-br from-brand-primary/20 via-brand-accent/15 to-brand-surface flex items-center justify-center text-4xl"
          >
            🇨🇳
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <PostStatusBadge status={post.status} />
          {post.tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 justify-end">
              {post.tags.slice(0, 3).map((tag) => (
                <span
                  key={tag}
                  className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-brand-muted"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>

        <Link
          href={`/community/post/${post.id}`}
          className="text-lg sm:text-xl font-bold text-brand-ink line-clamp-2 hover:text-brand-primary transition-colors focus-visible:outline-none focus-visible:underline"
        >
          {post.title}
        </Link>

        <div className="mt-auto pt-2">
          <PostAuthorByline author={post.author} createdAt={post.publishedAt ?? post.createdAt} />
        </div>
      </div>
    </article>
  );
}