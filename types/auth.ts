// Auth types — aligned with the live backend OpenAPI spec.
//
// The single source of truth is now `types/api.d.ts` (generated via
// `npm run generate:api` from the backend's `/v3/api-docs`). This file
// preserves the **stricter** hand-written shape that downstream code
// relies on (all fields required, `username` explicitly nullable).
//
// ponytail: if a backend DTO field changes, update both this file AND
// `types/api.d.ts` (regenerate). Drift detection belongs to a follow-up
// change (CI lint for staleness).

export type UserStatus = 'active' | 'locked' | 'deleted' | 'email_unverified';

export interface UserVO {
  id: number;
  username: string | null;
  email: string;
  status: UserStatus;
  createdAt: string; // ISO-8601 UTC, e.g. "2026-08-24T10:00:00.000Z"
  updatedAt: string;
}

export interface ApiResult<T> {
  code: number;
  message: string;
  data: T | null;
  traceId: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
}

export interface VerifyEmailRequest {
  email: string;
  verificationCode: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthData {
  user: UserVO;
}

// HTTP status codes used by the auth endpoints (per spec §4)
export const AUTH_HTTP = {
  OK: 200,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  GONE: 410,
  LOCKED: 423,
  TOO_MANY_REQUESTS: 429,
} as const;

// ResultCode (per spec §5.3) — used in ApiResult.code field
export const RESULT_CODE = {
  OK: 200,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  EMAIL_NOT_VERIFIED: 403,
  GONE: 410,
  LOCKED: 423,
  TOO_MANY_REQUESTS: 429,
} as const;