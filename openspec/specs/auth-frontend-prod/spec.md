# auth-frontend-prod Specification

## Purpose
TBD - created by archiving change auth-frontend-prod. Update Purpose after archive.

## Requirements

### Requirement: Fetch Wrapper — Cookie-Based POST/GET to /api/auth/*

The system MUST replace the in-memory mock (`lib/data/auth.ts`) with a `fetch()`-based implementation that calls the real backend via the same `/api/auth/*` path prefix. All requests MUST include `credentials: 'include'` so the browser sends the httpOnly `accessToken` cookie automatically. All requests MUST include an `X-Trace-Id` header (UUID v4) that the backend's `TraceIdFilter` propagates into MDC and the response body's `traceId` field.

#### Scenario: Register POST with credentials

- **WHEN** the client calls `register({ email, password })`
- **THEN** a `POST /api/auth/register` request is sent with `Content-Type: application/json`, `credentials: 'include'`, and `X-Trace-Id: <uuid-v4>` header
- **AND** the request body is `{ email: string, password: string }` (JSON)
- **AND** the response is parsed into `AuthApiResult` shape `{ ok, status, body: ApiResult<AuthData>, retryAfter? }`

#### Scenario: Login POST triggers Set-Cookie

- **WHEN** the client calls `login({ email, password })` and the backend responds with HTTP 200
- **THEN** the browser stores the `Set-Cookie: accessToken=<jwt>; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=900` cookie
- **AND** the response body is `{ code: 200, message: 'OK', data: { user: UserVO }, traceId: <uuid> }`
- **AND** the `AuthApiResult.body.data.user` is a `UserVO` with status='active'

#### Scenario: /me GET uses cookie only

- **WHEN** the client calls `me()` (no arguments)
- **THEN** a `GET /api/auth/me` request is sent with `credentials: 'include'`
- **AND** the browser automatically attaches the `accessToken` cookie to the request
- **AND** if the cookie is valid → response 200 with `data.user`
- **AND** if the cookie is missing/expired → response 401 with byte-identical body

#### Scenario: 401 Anti-enumeration Response Shape

- **WHEN** any auth endpoint returns 401(unknown email / deleted user / wrong password / missing cookie)
- **THEN** the response body MUST be byte-identical:
  ```json
  {"code":401,"message":"Unauthorized","data":null,"traceId":"<uuid>"}
  ```
- **AND** the only varying field across 401 responses is `traceId`

#### Scenario: 423 / 429 Response with Retry-After Header

- **WHEN** any auth endpoint returns 423 (locked) or 429 (rate limited)
- **THEN** the response includes a `Retry-After: <integer-seconds>` header
- **AND** the `AuthApiResult.retryAfter` field is populated with the parsed integer
- **AND** if the header is missing or non-integer → `retryAfter` is `undefined`

---

### Requirement: Next.js Dev Rewrite — /api/auth/* → :8080

The system MUST configure Next.js `rewrites()` to proxy `/api/auth/*` requests to the local Spring Boot backend at `http://localhost:8080/api/auth/*` during development. This MUST make the requests appear same-origin to the browser, so no CORS configuration is needed on the backend in dev.

#### Scenario: Dev Proxy Transparency

- **WHEN** the frontend dev server (Next.js on :3000) is running AND the backend (Spring Boot on :8080) is running
- **THEN** a request to `http://localhost:3000/api/auth/me` is transparently proxied to `http://localhost:8080/api/auth/me`
- **AND** the browser sees only the :3000 origin (no CORS preflight)
- **AND** `Set-Cookie` headers from :8080 reach the browser

#### Scenario: Production Uses Direct Backend URL

- **WHEN** `NEXT_PUBLIC_API_BASE_URL` is set to a non-empty value (e.g. `https://api.wanderchina.com`)
- **THEN** the fetch wrapper uses `${API_BASE}/api/auth/*` directly instead of relative paths
- **AND** the request is cross-origin and requires CORS configuration on the backend

---

### Requirement: AuthProvider — Cookie-Based Session, No JWT in localStorage

The system MUST remove JWT storage from the browser's localStorage. The session MUST be entirely managed by the httpOnly `accessToken` cookie set by the backend. The `AuthProvider` MUST hydrate the user state on mount by calling `me()` and reading the response.

#### Scenario: First Mount with Valid Cookie

- **WHEN** the user has a valid `accessToken` cookie AND visits any page
- **THEN** `AuthProvider.useEffect` calls `me()` once
- **AND** if `me()` returns 200 → `state.user` is set to the returned `UserVO`
- **AND** `state.user` is persisted to localStorage under key `wanderchina.auth.user` (NOT including any token)

#### Scenario: First Mount with No/Invalid Cookie

- **WHEN** the user has no `accessToken` cookie OR the cookie is expired
- **THEN** `me()` returns 401
- **AND** `AuthProvider` silently sets `state.user = null`
- **AND** `hydrated = true` is set so the UI can render the "Sign in" affordance

#### Scenario: signIn Does Not Accept accessToken

- **WHEN** the login page calls `signIn(user)` after a successful login
- **THEN** only the `UserVO` is passed; NO token parameter
- **AND** the httpOnly cookie was already set by the backend during the login POST response

#### Scenario: signOut Clears localStorage Only

- **WHEN** the user clicks "Sign out" in the Header menu
- **THEN** `AuthProvider.signOut()` clears the localStorage user cache
- **AND** sets `state.user = null`
- **AND** the httpOnly cookie is NOT cleared client-side (it expires naturally or via future `/api/auth/logout` endpoint)

---

### Requirement: Error Mapping — Backend Status to User-Facing Copy

The system MUST preserve the existing error-to-copy mapping in the auth pages. The backend's `GlobalExceptionHandler` returns specific HTTP status codes (400/401/403/410/423/429) with `body.message` in English; the auth pages MUST translate these into the user-facing copy that mock-first validation had.

#### Scenario: 400 Validation Error

- **WHEN** the backend returns 400 with `body.message = "email: must be a well-formed email address"`
- **THEN** the auth page displays that exact message in the error banner

#### Scenario: 401 Login Failure

- **WHEN** the login endpoint returns 401 (any of the 3 anti-enumeration cases)
- **THEN** the login page displays "Invalid email or password."(generic copy, never leaks which field was wrong)

#### Scenario: 403 Email Not Verified

- **WHEN** the login endpoint returns 403
- **THEN** the login page displays "Email not verified. Please check your inbox."

#### Scenario: 410 Verification Code Expired

- **WHEN** the verify-email endpoint returns 410
- **THEN** the verify-email page displays "Verification code expired." AND shows a "Register Again" CTA link

#### Scenario: 423 Account Locked with Retry-After

- **WHEN** any auth endpoint returns 423 with `Retry-After: 1800`
- **THEN** the page displays "Account locked. Try again in 30 minutes."(N = ceil(1800 / 60))

#### Scenario: 429 Rate Limited

- **WHEN** any auth endpoint returns 429
- **THEN** the page displays "Too many attempts. Please slow down."

---

### Requirement: Mock Auth Deprecation — Tree-Shake Guarantee

The in-memory mock `lib/data/auth.ts` MUST remain in the repository (for unit test fixtures) but MUST be excluded from the production Next.js bundle. The mock file MUST be marked `@deprecated` at the JSDoc level, and CI MUST verify zero imports of the mock from any non-test source.

#### Scenario: Production Bundle Excludes Mock

- **WHEN** `npm run build` runs
- **THEN** the resulting `.next/static/chunks/*.js` files do NOT contain the strings `validatePasswordRegister`, `consumeBucket`, `normalizeEmail`, or `generateVerificationCode` (all unique to `lib/data/auth.ts`)

#### Scenario: CI Grep Check Passes

- **WHEN** CI runs `grep -r "from '@/lib/data/auth'" lib components app`
- **THEN** the command exits with status 1 (no matches found) — proving no production code imports the mock

#### Scenario: Mock File Marked @deprecated

- **WHEN** a developer opens `lib/data/auth.ts`
- **THEN** the file's first JSDoc block contains `@deprecated since 2026-08-25` and a pointer to `@/lib/api/auth.ts` as the replacement

---

### Requirement: TypeScript Strict Compatibility

The new fetch wrapper MUST pass `tsc --noEmit --strict`. All generic return types MUST be explicit. No `any` types in the wrapper boundary.

#### Scenario: Compile Passes

- **WHEN** `npx tsc --noEmit` runs in CI
- **THEN** no errors are reported for `lib/api/auth.ts`, `components/auth/AuthProvider.tsx`, or any auth page

#### Scenario: AuthApiResult Backward Compatible

- **WHEN** the auth pages destructure `res.status`, `res.body.message`, `res.retryAfter`, `res.body.data.user`
- **THEN** all these fields exist on the new `AuthApiResult` interface with the same types as the mock-first version

---
