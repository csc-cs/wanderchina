// Auth API client — calls the REAL Spring Boot backend.
//
// In dev, requests to /api/auth/* are proxied to http://localhost:8080
// via the Next.js rewrite in next.config.mjs (see design.md Decision 1).
// In prod, NEXT_PUBLIC_API_BASE_URL can be set to the backend origin
// directly and the rewrite is bypassed.
//
// All requests carry `credentials: 'include'` so the browser sends the
// httpOnly `accessToken` cookie set by the backend's AuthCookieWriter
// (see design.md Decision 2). We never read or store the JWT in JS.
//
// The X-Trace-Id header is generated client-side and propagated through
// to the backend's TraceIdFilter → MDC → response body traceId field
// (see design.md Decision 6).
//
// Re-exports the raw OpenAPI spec so consumers (e.g. codegen tools, e2e
// fixtures) can read paths / components without reaching into @/types/api.

import type { ApiResult, AuthData, LoginRequest, RegisterRequest, UserVO, VerifyEmailRequest } from '@/types/auth';

export type { paths as ApiPaths, components as ApiComponents, operations as ApiOperations } from '@/types/api';

export interface AuthApiResult {
  ok: boolean;
  status: number;
  body: ApiResult<AuthData>;
  accessToken?: string;
  retryAfter?: number;
  headers?: Record<string, string>;
}

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? ''; // empty → Next.js rewrite
const TRACE_HEADER = 'X-Trace-Id';

/** UUID v4 (or graceful fallback for very old browsers). */
function newTraceId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Fallback: timestamp + random. Safe because:
  //   - It's only a fallback path; crypto.randomUUID is universal in modern browsers + Node 19+
  //   - Collisions don't matter (it's a tracing ID, not a security token)
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Parse `Retry-After` header as integer seconds per RFC-7231. Returns undefined if absent/invalid. */
function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

async function parseResponse(res: Response, sentTraceId: string): Promise<AuthApiResult> {
  const parsed = (await res.json().catch(() => null)) as ApiResult<AuthData> | null;
  const body: ApiResult<AuthData> =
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

async function postJson(path: string, payload: unknown): Promise<AuthApiResult> {
  const traceId = newTraceId();
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        [TRACE_HEADER]: traceId,
      },
      body: JSON.stringify(payload),
    });
    return await parseResponse(res, traceId);
  } catch (err) {
    // Network failure (DNS, offline, CORS preflight fail, etc.)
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
}

async function getJson(path: string): Promise<AuthApiResult> {
  const traceId = newTraceId();
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method: 'GET',
      credentials: 'include',
      headers: { [TRACE_HEADER]: traceId },
    });
    return await parseResponse(res, traceId);
  } catch (err) {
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
}

// ── Public API ────────────────────────────────────────────────────────────
// Function signatures match the mock-first version (with `me()` losing its
// accessToken parameter). Callers in app/login, app/register, app/verify-email,
// and components/auth/AuthProvider require no changes other than dropping
// the token arg from signIn().

export async function register(req: RegisterRequest): Promise<AuthApiResult> {
  return postJson('/api/auth/register', req);
}

export async function verifyEmail(req: VerifyEmailRequest): Promise<AuthApiResult> {
  return postJson('/api/auth/verify-email', req);
}

export async function login(req: LoginRequest): Promise<AuthApiResult> {
  return postJson('/api/auth/login', req);
}

/**
 * GET /api/auth/me — fetch the current user via the httpOnly cookie.
 * No parameters; the browser attaches the cookie automatically.
 *
 * Returns:
 *   - 200 → { ok:true, body.data.user: UserVO }
 *   - 401 → { ok:false, body.code:401, body.message:'Unauthorized' } (byte-identical anti-enum)
 *   - network error → { ok:false, status:0, body.code:0 }
 */
export async function me(): Promise<AuthApiResult> {
  return getJson('/api/auth/me');
}

/**
 * Convenience helper for callers that just want the UserVO (or null).
 * Mirrors the mock's previous `me(accessToken)` return shape so existing
 * AuthProvider code reads naturally.
 */
export async function meUser(): Promise<UserVO | null> {
  const r = await me();
  if (r.ok && r.body.data) return r.body.data.user;
  return null;
}

/**
 * Validate a redirect target to prevent open-redirect attacks.
 * Accepts only same-origin paths that start with `/` but NOT `//`
 * (which browsers interpret as protocol-relative URLs).
 */
export function safeRedirectTarget(raw: string | null | undefined): string | null {
  if (!raw) return null;
  if (typeof raw !== 'string') return null;
  if (!raw.startsWith('/')) return null;
  if (raw.startsWith('//')) return null;
  return raw;
}
