'use client';

// PostStatusBadge — small pill showing draft/published status.
//
// Style choices (styling-conventions §2):
//   - Use `brand-*` tokens for any color; no inline hex
//   - Daisy/Tailwind only, no class-variance-authority (not installed)
//
// We follow the inline-pill convention already used by HotPosts.tsx:136-142
// (city + "Top Trending" badges) rather than introducing a shared
// <Badge /> primitive.

import type { PostStatus } from '@/types/posts';

export interface PostStatusBadgeProps {
  status: PostStatus;
  className?: string;
}

export function PostStatusBadge({ status, className = '' }: PostStatusBadgeProps) {
  const isDraft = status === 'draft';
  const cls = isDraft
    ? 'bg-slate-100 text-slate-700'
    : 'bg-emerald-50 text-emerald-700 border border-emerald-200';
  const label = isDraft ? 'Draft' : 'Published';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${cls} ${className}`}
      aria-label={`Status: ${label}`}
    >
      <span aria-hidden="true">{isDraft ? '✏️' : '✓'}</span>
      <span>{label}</span>
    </span>
  );
}