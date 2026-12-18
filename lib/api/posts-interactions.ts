// Posts interactions API client — calls the Spring Boot endpoints exposed by
// the `posts-interactions` capability (Flyway V4/V5/V6 + 7 endpoints + 6
// PostVO interaction fields).
//
// Endpoint surface (all proxied through `/api/...` → http://localhost:8080
// via the Next.js rewrite in next.config.mjs):
//   GET    /api/posts/{postId}/comments
//   GET    /api/posts/{postId}/comments/{commentId}/replies
//   POST   /api/posts/{postId}/comments
//   DELETE /api/comments/{id}
//   POST   /api/posts/{postId}/vote
//   GET    /api/posts/{postId}/votes
//   POST   /api/posts/{postId}/favorite             (toggle)
//   GET    /api/users/me/favorites?page=&pageSize=
//
// Same wire contract as `lib/api/posts.ts`: returns `PostsApiResult<T>`,
// components branch on `.ok` and surface `.body.message` on failure.

import type { PostsApiResult } from '@/types/posts';
import type { components } from '@/types/api';

type CommentPage = components['schemas']['CommentPage'];
type CommentVO = components['schemas']['CommentVO'];
type VoteStatsVO = components['schemas']['VoteStatsVO'];
type FavoriteToggleVO = components['schemas']['FavoriteToggleVO'];
type FavoritesPage = components['schemas']['FavoritesPage'];

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? ''; // empty → Next.js rewrite
const TRACE_HEADER = 'X-Trace-Id';

function newTraceId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

async function parseResponse<T>(
  res: Response,
  sentTraceId: string,
): Promise<PostsApiResult<T>> {
  const parsed = (await res.json().catch(() => null)) as import('@/types/auth').ApiResult<T> | null;
  const body = parsed ?? {
    code: res.status,
    message: res.statusText || 'Network error',
    data: null,
    traceId: sentTraceId,
  };
  const retryHeader = res.headers.get('Retry-After');
  const retryAfter = retryHeader ? Number.parseInt(retryHeader, 10) : undefined;
  return {
    ok: res.ok,
    status: res.status,
    body,
    ...(Number.isFinite(retryAfter) ? { retryAfter } : {}),
  };
}

function networkFailure<T>(err: unknown, traceId: string): PostsApiResult<T> {
  return {
    ok: false,
    status: 0,
    body: {
      code: 0,
      message: err instanceof Error ? err.message : 'Network error',
      data: null,
      traceId,
    },
  };
}

function requestInit(method: string, traceId: string, body?: unknown): RequestInit {
  const headers: Record<string, string> = { [TRACE_HEADER]: traceId };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return {
    method,
    credentials: 'include',
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  };
}

// ── Comments ───────────────────────────────────────────────────────────────

/** GET /api/posts/{postId}/comments?page=1&pageSize=20 — top-level comments only. */
export async function listComments(
  postId: number,
  page = 1,
  pageSize = 20,
): Promise<PostsApiResult<CommentPage>> {
  const traceId = newTraceId();
  try {
    const qs = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    const res = await fetch(
      `${API_BASE}/api/posts/${postId}/comments?${qs}`,
      requestInit('GET', traceId),
    );
    return await parseResponse(res, traceId);
  } catch (err) {
    return networkFailure(err, traceId);
  }
}

/** POST /api/posts/{postId}/comments — publish top-level (parentCommentId=null) or reply. */
export async function createComment(
  postId: number,
  req: { content: string; parentCommentId?: number | null },
): Promise<PostsApiResult<CommentVO>> {
  const traceId = newTraceId();
  try {
    const res = await fetch(
      `${API_BASE}/api/posts/${postId}/comments`,
      requestInit('POST', traceId, req),
    );
    return await parseResponse(res, traceId);
  } catch (err) {
    return networkFailure(err, traceId);
  }
}

/** GET /api/posts/{postId}/comments/{commentId}/replies — up to 50 ASC by created_at. */
export async function listReplies(
  postId: number,
  commentId: number,
): Promise<PostsApiResult<CommentVO[]>> {
  const traceId = newTraceId();
  try {
    const res = await fetch(
      `${API_BASE}/api/posts/${postId}/comments/${commentId}/replies`,
      requestInit('GET', traceId),
    );
    return await parseResponse(res, traceId);
  } catch (err) {
    return networkFailure(err, traceId);
  }
}

/** DELETE /api/comments/{id} — author-only soft delete. */
export async function deleteComment(
  commentId: number,
): Promise<PostsApiResult<null>> {
  const traceId = newTraceId();
  try {
    const res = await fetch(
      `${API_BASE}/api/comments/${commentId}`,
      requestInit('DELETE', traceId),
    );
    return await parseResponse(res, traceId);
  } catch (err) {
    return networkFailure(err, traceId);
  }
}

// ── Votes ──────────────────────────────────────────────────────────────────

/** POST /api/posts/{postId}/vote — three-state: create / cancel / switch. */
export async function vote(
  postId: number,
  voteType: 'up' | 'down',
): Promise<PostsApiResult<VoteStatsVO>> {
  const traceId = newTraceId();
  try {
    const res = await fetch(
      `${API_BASE}/api/posts/${postId}/vote`,
      requestInit('POST', traceId, { voteType }),
    );
    return await parseResponse(res, traceId);
  } catch (err) {
    return networkFailure(err, traceId);
  }
}

/** GET /api/posts/{postId}/votes — anonymous-safe; userVote=null when JWT absent. */
export async function getVoteStats(
  postId: number,
): Promise<PostsApiResult<VoteStatsVO>> {
  const traceId = newTraceId();
  try {
    const res = await fetch(
      `${API_BASE}/api/posts/${postId}/votes`,
      requestInit('GET', traceId),
    );
    return await parseResponse(res, traceId);
  } catch (err) {
    return networkFailure(err, traceId);
  }
}

// ── Favorites ──────────────────────────────────────────────────────────────

/** POST /api/posts/{postId}/favorite — toggle (create if absent, soft-delete if present). */
export async function toggleFavorite(
  postId: number,
): Promise<PostsApiResult<FavoriteToggleVO>> {
  const traceId = newTraceId();
  try {
    const res = await fetch(
      `${API_BASE}/api/posts/${postId}/favorite`,
      requestInit('POST', traceId),
    );
    return await parseResponse(res, traceId);
  } catch (err) {
    return networkFailure(err, traceId);
  }
}

/** GET /api/users/me/favorites?page=1&pageSize=20 — JWT-required (401 if anonymous). */
export async function listMyFavorites(
  page = 1,
  pageSize = 20,
): Promise<PostsApiResult<FavoritesPage>> {
  const traceId = newTraceId();
  try {
    const qs = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    const res = await fetch(
      `${API_BASE}/api/users/me/favorites?${qs}`,
      requestInit('GET', traceId),
    );
    return await parseResponse(res, traceId);
  } catch (err) {
    return networkFailure(err, traceId);
  }
}