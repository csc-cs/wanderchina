'use client';

// PostAuthorByline — avatar + nickname + relative time.
//
// Reuses `RelativeTime` from `components/common/RelativeTime` (the
// hydration-safe wrapper that mirrors the convention in lib/utils/time.ts).
//
// Avatar: backend's `PostAuthorVO.avatarUrl` is always null in v1 (the
// `users` table has no `avatar_url` column yet — see the `users-avatar`
// follow-up change). We render a deterministic pastel initial derived
// from the user id, matching the pattern in `components/layout/Header.tsx`
// (which derives from email — here we use `userId` since author.email
// isn't carried in PostAuthorVO).

import { RelativeTime } from '@/components/common/RelativeTime';
import type { PostAuthorVO } from '@/types/posts';

export interface PostAuthorBylineProps {
  author: PostAuthorVO;
  createdAt: string; // ISO-8601
  className?: string;
}

function colorFromId(id: number): string {
  // Hue 0-359 deterministically derived from user id; 65% sat / 55% light for
  // AA contrast against white text. Mirrors Header.tsx#emailAvatarColor.
  const hue = Math.abs(Math.trunc(id)) % 360;
  return `hsl(${hue} 65% 55%)`;
}

function initialFromId(id: number): string {
  // ASCII-only fallback for ids we can't map to a name (PostAuthorVO has no
  // user-friendly nickname fallback in v1; nickname is the post's own).
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  return letters[Math.abs(Math.trunc(id)) % letters.length];
}

export function PostAuthorByline({ author, createdAt, className = '' }: PostAuthorBylineProps) {
  const display = author.nickname?.trim() || `User #${author.userId}`;
  return (
    <div className={`flex items-center gap-3 text-sm text-brand-muted ${className}`}>
      <span
        aria-hidden="true"
        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white flex-shrink-0"
        style={{ backgroundColor: colorFromId(author.userId) }}
      >
        {(author.nickname?.[0] ?? initialFromId(author.userId)).toUpperCase()}
      </span>
      <div className="flex flex-col leading-tight">
        <span className="font-medium text-brand-ink">{display}</span>
        <span className="text-xs text-brand-muted">
          <RelativeTime iso={createdAt} />
        </span>
      </div>
    </div>
  );
}