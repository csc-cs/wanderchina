// Posts API client — calls the REAL Spring Boot backend at `/api/posts`.
//
// In dev, requests to `/api/posts/*` are proxied to http://localhost:8080
// via the Next.js rewrite added to next.config.mjs (parity with the auth
// dev proxy). In prod, set NEXT_PUBLIC_API_BASE_URL to bypass.
//
// All requests carry `credentials: 'include'` so the browser sends the
// httpOnly `accessToken` cookie set by the backend's `CookieAuthFilter`.
// We never read or store the JWT in JS.
//
// The X-Trace-Id header is generated client-side and propagated through
// to the backend's `TraceIdFilter` → MDC → response body `traceId` field.
//
// ponytail: helpers (parseResponse / postJson / getJson / patchJson /
// deleteJson) are deliberately inlined here instead of being shared with
// `lib/api/auth.ts` — the auth helpers are private and untouchable without
// touching the live auth surface. Duplicating 6 small functions is the
// lazier answer until a second resource client lands.

import type {
  CreatePostRequest,
  PostVO,
  PostsApiResult,
  PostsPage,
  UpdatePostRequest,
} from '@/types/posts';
import type { ApiResult } from '@/types/auth';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? ''; // empty → Next.js rewrite
const TRACE_HEADER = 'X-Trace-Id';

function newTraceId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

async function parseResponse<T>(
  res: Response,
  sentTraceId: string,
): Promise<PostsApiResult<T>> {
  const parsed = (await res.json().catch(() => null)) as ApiResult<T> | null;
  const body: ApiResult<T> =
    parsed ?? {
      code: res.status,
      message: res.statusText || 'Network error',
      data: null,
      traceId: sentTraceId,
    };
  return {
    ok: res.ok,
    status: res.status,
    body,
    retryAfter: parseRetryAfter(res.headers.get('Retry-After')),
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

// ── Public API ─────────────────────────────────────────────────────────────

/**
 * GET /api/posts?page=1&pageSize=20 — public list of published posts.
 * Anonymous: no cookie required; backend returns only `status='published'`.
 */
export async function listPosts(
  page = 1,
  pageSize = 20,
): Promise<PostsApiResult<PostsPage>> {
  const traceId = newTraceId();
  try {
    const qs = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    const res = await fetch(`${API_BASE}/api/posts?${qs}`, requestInit('GET', traceId));
    return await parseResponse<PostsPage>(res, traceId);
  } catch (err) {
    return networkFailure<PostsPage>(err, traceId);
  }
}

/**
 * GET /api/posts/:id — public detail for `published`; 401 for `draft` unless
 * the request carries the author's httpOnly cookie.
 */
export async function getPost(id: number): Promise<PostsApiResult<PostVO>> {
  const traceId = newTraceId();
  try {
    const res = await fetch(`${API_BASE}/api/posts/${id}`, requestInit('GET', traceId));
    return await parseResponse<PostVO>(res, traceId);
  } catch (err) {
    return networkFailure<PostVO>(err, traceId);
  }
}

/**
 * POST /api/posts — create. Requires JWT cookie. `status: null` → backend
 * defaults to `published`.
 */
export async function createPost(
  req: CreatePostRequest,
): Promise<PostsApiResult<PostVO>> {
  const traceId = newTraceId();
  try {
    const res = await fetch(`${API_BASE}/api/posts`, requestInit('POST', traceId, req));
    return await parseResponse<PostVO>(res, traceId);
  } catch (err) {
    return networkFailure<PostVO>(err, traceId);
  }
}

/**
 * PATCH /api/posts/:id — partial update (author-only). Every field is
 * independently optional; backend keeps omitted fields unchanged.
 */
export async function updatePost(
  id: number,
  req: UpdatePostRequest,
): Promise<PostsApiResult<PostVO>> {
  const traceId = newTraceId();
  try {
    const res = await fetch(
      `${API_BASE}/api/posts/${id}`,
      requestInit('PATCH', traceId, req),
    );
    return await parseResponse<PostVO>(res, traceId);
  } catch (err) {
    return networkFailure<PostVO>(err, traceId);
  }
}

/**
 * DELETE /api/posts/:id — soft delete (author-only). Backend sets `deleted_at`;
 * subsequent reads return 404.
 */
export async function deletePost(id: number): Promise<PostsApiResult<null>> {
  const traceId = newTraceId();
  try {
    const res = await fetch(`${API_BASE}/api/posts/${id}`, requestInit('DELETE', traceId));
    return await parseResponse<null>(res, traceId);
  } catch (err) {
    return networkFailure<null>(err, traceId);
  }
}