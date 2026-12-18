// Posts types — aligned with backend `PostVO` / `CreatePostRequest` /
// `UpdatePostRequest` (`backend/src/main/java/com/wanderchina/posts/dto/*`).
//
// Reuses `ApiResult<T>` envelope from `@/types/auth` (same wire shape).
// All fields required unless suffixed `| null` (matches stricter hand-written
// auth convention; `types/api.d.ts` is the generated machine-readable source).

import type { ApiResult } from './auth';

export type PostStatus = 'draft' | 'published';

export interface PostAuthorVO {
  userId: number;
  nickname: string;
  /** Always null in v1: backend `users` table has no `avatar_url` column yet. */
  avatarUrl: string | null;
}

export interface PostVO {
  id: number;
  title: string;
  /** Raw Markdown — rendering is the frontend's job. */
  content: string;
  /** Absolute URL only; backend does not store binary. */
  coverImage: string | null;
  /** Plain string array; backend maps to PostgreSQL `jsonb`. */
  tags: string[];
  status: PostStatus;
  author: PostAuthorVO;
  /** ISO-8601 UTC, set on draft→published transition. */
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  // ── posts-interactions (only present on GET /api/posts/{id} detail response) ─
  /** @see posts-interactions/spec.md §Requirement: 帖子详情合并交互字段 */
  upCount?: number;
  downCount?: number;
  commentCount?: number;
  favoriteCount?: number;
  userVote?: 'up' | 'down' | null;
  userFavorited?: boolean;
}

export interface PostsPage {
  items: PostVO[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CreatePostRequest {
  title: string;
  content: string;
  coverImage?: string | null;
  tags?: string[];
  /** null/undefined → backend defaults to `published`. */
  status?: PostStatus | null;
}

/** PATCH semantics: every field independently optional. */
export interface UpdatePostRequest {
  title?: string;
  content?: string;
  coverImage?: string | null;
  tags?: string[];
  status?: PostStatus | null;
}

/** Envelope returned by every `lib/api/posts.ts` function. */
export interface PostsApiResult<T> {
  ok: boolean;
  status: number;
  body: ApiResult<T>;
  retryAfter?: number;
}