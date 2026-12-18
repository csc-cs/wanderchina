# Spec: auth-module（用户身份认证能力规范）

> **Capability**: auth-module
> **Change**: auth-module
> **Version**: 1.1.0
> **Last Updated**: 2026-08-24
> **Related**: proposal.md / design.md / tasks.md

> **v1.1.0 changelog**:
> 1. **API response headers propagation** — `AuthApiResult` carries `headers` end-to-end (Set-Cookie / Retry-After)
> 2. **`hydrated` flag exposed via `useAuth`** — Header renders skeleton before hydration to avoid signed-out flash
> 3. **Token validation on hydration** — AuthProvider calls `me()` to verify stored token; invalid → silent sign-out
> 4. **Mobile Header auth surface** — sub-`md` viewports show Sign in / avatar (was desktop-only)
> 5. **Borrowed from draft v2.0.0**: `AuthErrorBanner` reusable component, Module Boundaries, Verification Checklist, A11y enhancements (aria-describedby / aria-invalid / 44px touch / 16px font)
>
> v1.0.0 baseline preserved; 47 original scenarios unchanged. 4 new Requirements added.

---

## Purpose

The auth-module capability provides email + password registration with 6-digit verification code activation, email + password login, client-side session state via AuthProvider + localStorage, and Header avatar/menu integration. It implements a 4-state user state machine (`active` / `locked` / `deleted` / `email_unverified`) with byte-identical 401 anti-enumeration responses and per-IP + per-email rate limiting. This spec defines the high-level Requirements; the mock backend is implemented in `lib/data/auth.ts` and the UI in `app/login`, `app/register`, `app/verify-email`, `components/auth/AuthProvider.tsx`, integrated into `components/layout/Header.tsx`.

> **Mock vs Real Backend Note**: The current implementation uses an in-memory mock backend (`lib/data/auth.ts`). The seam point for switching to a real backend is `lib/api/auth.ts`. Two known mock-stage boundaries are documented inline: (1) localStorage is used for client-side persistence instead of httpOnly cookies (mock cannot set HttpOnly via JS); (2) per-IP rate-limit buckets collapse to a single 'global' bucket (mock has no real client IP). Both are replaced transparently when the real backend is wired up.

---

## ADDED Requirements

### Requirement: Email + Password Registration

The system MUST allow a visitor to register with an email and password, creating a new user in `email_unverified` status, generating a 6-digit numeric verification code, and logging it to the console as a stand-in for sending an email.

#### Scenario: New Email Registration

- **WHEN** the visitor submits `POST /auth/register` with a unique, well-formed email and a password that satisfies the complexity rule (8-64 chars, must include 2 of [letter, digit, special character])
- **THEN** the response status is 200 with `data.user.status = 'email_unverified'`
- **AND** a 6-digit numeric verification code is generated and persisted with a 15-minute expiry
- **AND** `console.info('[MAIL] to=<email> subject="Verify your email" body="Your code is <code> (15 minutes)"')` is emitted
- **AND** the user row is persisted in the in-memory store keyed by lowercase email

#### Scenario: Existing Email Anti-enumeration

- **WHEN** the visitor submits `POST /auth/register` with an email that already exists (any status)
- **THEN** the response status is 200 silently (same payload shape as a new registration)
- **AND** no new user row is created
- **AND** the existing user's `password_hash` is NOT updated
- **AND** no new verification code is generated or logged to console
- **AND** the response `data.user` reflects the existing user's current status (preserved)

#### Scenario: Invalid Email Format

- **WHEN** the visitor submits `POST /auth/register` with a malformed email (missing `@`, missing domain, or length > 255)
- **THEN** the response status is 400 with `message` matching the validation error (e.g., `"email: must be a well-formed email address"`)

#### Scenario: Password Too Weak

- **WHEN** the visitor submits `POST /auth/register` with a password that fails length (< 8 or > 64) or complexity (fewer than 2 of [letter, digit, special character])
- **THEN** the response status is 400 with a message identifying the constraint failure

#### Scenario: Email Normalization

- **WHEN** the visitor submits an email with mixed case or surrounding whitespace (e.g., `"  Alice@Example.COM  "`)
- **THEN** the stored email is normalized to lowercase and trimmed before key lookup

### Requirement: Email Verification

The system MUST allow a user to activate their account by submitting a 6-digit numeric verification code. The verification endpoint MUST drive the state machine: `email_unverified → active` (correct code), `email_unverified → locked` (5 wrong codes), and idempotent `active → active` (already verified).

#### Scenario: Correct Verification Code

- **WHEN** the user submits `POST /auth/verify-email` with their email and the correct 6-digit code before expiry
- **THEN** the response status is 200 with `data.user.status = 'active'`
- **AND** `verification_code` and `verification_code_expires_at` are set to NULL
- **AND** `verification_code_attempts` is reset to 0
- **AND** `email_verified_at` is set to the current timestamp

#### Scenario: Wrong Verification Code (Attempts < 5)

- **WHEN** the user submits a wrong 6-digit code (attempts before lockout)
- **THEN** the response status is 401 (byte-identical to "unknown email" and "deleted user")
- **AND** `verification_code_attempts` is incremented by 1

#### Scenario: Fifth Wrong Verification Code Locks Account

- **WHEN** the user submits a wrong code and `verification_code_attempts` is already 4
- **THEN** the response status is 423 with `message: 'Account locked'`
- **AND** a `Retry-After` header is present (seconds remaining, ceiling-rounded)
- **AND** the user status is set to `locked` with `locked_until = now + 30 minutes`

#### Scenario: Expired Or Null Verification Code

- **WHEN** the user submits a code when `verification_code_expires_at <= now` OR `verification_code` is NULL
- **THEN** the response status is 410 with `message: 'Verification code expired'`

#### Scenario: Idempotent Verification Of Active User

- **WHEN** the user submits `POST /auth/verify-email` for a user whose status is already `active`
- **THEN** the response status is 200 with `data.user.status = 'active'` (no-op)

#### Scenario: Locked User Cannot Verify

- **WHEN** the user submits `POST /auth/verify-email` for a user whose status is `locked` (regardless of input)
- **THEN** the response status is 423 with `Retry-After` header

#### Scenario: Deleted User Returns 401

- **WHEN** the user submits `POST /auth/verify-email` for a user whose status is `deleted`
- **THEN** the response status is 401 (byte-identical to "unknown email")

#### Scenario: Unknown Email Returns 401

- **WHEN** the user submits `POST /auth/verify-email` for an email that does not exist in the store
- **THEN** the response status is 401 (byte-identical to "deleted user" and "wrong code")

### Requirement: Email + Password Login

The system MUST authenticate a user with email + password, drive the state machine (`active → active` with accessToken, `active → locked` after 5 wrong passwords), support lazy unlock on a locked-but-expired account, and reject `email_unverified` users with 403 regardless of password correctness.

#### Scenario: Correct Password Login

- **WHEN** an active user submits `POST /auth/login` with their email and correct password
- **THEN** the response status is 200 with `data.user.status = 'active'`
- **AND** `Set-Cookie: accessToken=<mock-jwt>; HttpOnly; SameSite=Lax; Max-Age=900; Path=/` is present in response headers
- **AND** the response `accessToken` field contains the issued token
- **AND** `failed_login_attempts` is reset to 0 and `locked_until` is set to NULL

#### Scenario: Wrong Password (Attempts < 5)

- **WHEN** an active user submits `POST /auth/login` with a wrong password (attempts before lockout)
- **THEN** the response status is 401 (byte-identical to "unknown email" and "deleted user")
- **AND** `failed_login_attempts` is incremented by 1 atomically

#### Scenario: Fifth Wrong Password Locks Account

- **WHEN** an active user submits `POST /auth/login` with a wrong password and `failed_login_attempts` is already 4
- **THEN** the response status is 423 with `message: 'Account locked'` and `Retry-After` header
- **AND** the user status is set to `locked` with `locked_until = now + 30 minutes`

#### Scenario: Locked User With Expired Lockout (Lazy Unlock)

- **WHEN** a user submits `POST /auth/login` with their email and the user status is `locked` but `locked_until <= now`
- **THEN** the user is lazy-unlocked BEFORE password evaluation: status → `active`, `failed_login_attempts` → 0, `locked_until` → NULL
- **AND** the request proceeds with the now-active user (correct password → 200, wrong password → 401 + counter)

#### Scenario: Locked User With Active Lockout

- **WHEN** a user submits `POST /auth/login` and the user status is `locked` with `locked_until > now`
- **THEN** the response status is 423 regardless of password correctness
- **AND** `Retry-After` header is present

#### Scenario: Email Unverified User Always 403

- **WHEN** a user with status `email_unverified` submits `POST /auth/login` (any password)
- **THEN** the response status is 403 with `message: 'Email not verified'`
- **AND** `failed_login_attempts` and `locked_until` are NOT read or modified (invariant)

#### Scenario: Deleted User Returns 401

- **WHEN** a deleted user submits `POST /auth/login`
- **THEN** the response status is 401 (byte-identical to "unknown email" and "wrong password")

#### Scenario: Unknown Email Returns 401

- **WHEN** a user submits `POST /auth/login` with an email not in the store
- **THEN** the response status is 401 (byte-identical to "deleted user" and "wrong password")

### Requirement: Client-side Auth State

The system MUST provide a React Context (`AuthProvider`) that holds `{ user, accessToken }` and persists them to `localStorage` so the session survives page reloads. A `useAuth()` hook MUST expose `{ user, accessToken, signIn, signOut, isAuthenticated, needsVerification, hydrated }`.

#### Scenario: Initial Mount With Empty Storage

- **WHEN** the AuthProvider mounts and `localStorage` has no `wanderchina.auth` key
- **THEN** `user` is `null` and `accessToken` is `null`
- **AND** `isAuthenticated` is `false` and `needsVerification` is `false`

#### Scenario: Initial Mount With Persisted Storage

- **WHEN** the AuthProvider mounts and `localStorage` contains a valid `wanderchina.auth` JSON `{ user, accessToken }`
- **AND** `me(accessToken)` returns a non-deleted `UserVO`
- **THEN** the state is hydrated to that user + token
- **AND** `isAuthenticated` is `true`

#### Scenario: Corrupted LocalStorage Falls Back Gracefully

- **WHEN** the AuthProvider mounts and `localStorage` contains invalid JSON for `wanderchina.auth`
- **THEN** the state falls back to `{ user: null, accessToken: null }` (no throw, no UI crash)

#### Scenario: Sign In Persists State

- **WHEN** `signIn(user, accessToken)` is called
- **THEN** `localStorage.wanderchina.auth` is updated to `JSON.stringify({ user, accessToken })`

#### Scenario: Sign Out Clears State

- **WHEN** `signOut()` is called
- **THEN** `localStorage.wanderchina.auth` is removed
- **AND** `user` and `accessToken` become `null`

#### Scenario: useAuth Outside Provider Throws

- **WHEN** `useAuth()` is called outside an `<AuthProvider>` boundary
- **THEN** it throws `Error('useAuth must be used within <AuthProvider>')`

#### Scenario: Needs Verification Reflects Status

- **WHEN** the current user's `status === 'email_unverified'`
- **THEN** `needsVerification` is `true`
- **AND** when the user's status is `active` (or any other), `needsVerification` is `false`

#### Scenario: Hydrated Flag Tracks Readiness

- **WHEN** `useAuth()` is called during the first render after mount
- **THEN** `hydrated === false`
- **AND** after the hydration effect commits, `hydrated === true` for all subsequent renders
- **AND** `hydrated` MUST NOT flip back to `false`

> **Mock vs Real Note**: Client-side persistence uses `localStorage` because the mock backend cannot issue `HttpOnly` cookies. When the real backend is wired up via `lib/api/auth.ts`, AuthProvider MUST additionally hydrate from a cookie via `/api/auth/me` and `localStorage` becomes the fallback only.

### Requirement: Token Validation On Hydration

When `AuthProvider` reads a stored `{ user, accessToken }` from `localStorage`, it MUST call `me(accessToken)` to validate that the token still resolves to a live, non-deleted user. A stale token (mock-store rebuilt after HMR, user deleted, etc.) MUST NOT silently keep the UI signed in.

#### Scenario: Valid Token Re-Hydrates The User

- **WHEN** `AuthProvider` mounts and `localStorage.wanderchina.auth` contains `{ user, accessToken }`
- **AND** `me(accessToken)` returns a `UserVO` with `status !== 'deleted'`
- **THEN** state is hydrated to that user + token
- **AND** `isAuthenticated` is `true`

#### Scenario: Token Unknown To Store Triggers Sign-Out

- **WHEN** `AuthProvider` mounts and `me(accessToken)` returns `null`
- **THEN** state falls back to `{ user: null, accessToken: null }`
- **AND** the `wanderchina.auth` localStorage key is removed in the same effect

#### Scenario: Deleted User Triggers Sign-Out

- **WHEN** `AuthProvider` mounts and `me(accessToken)` returns a `UserVO` with `status === 'deleted'`
- **THEN** state falls back to signed-out
- **AND** localStorage is cleared

#### Scenario: Hydration Failure Is Non-Fatal

- **WHEN** the `me()` call throws (e.g., mock module not yet loaded, transient error)
- **THEN** AuthProvider MUST treat the user as signed-out rather than crashing the UI
- **AND** the error MUST be logged via `console.warn`

#### Scenario: Hydration Completes Within 1 Second

- **WHEN** `AuthProvider` mounts on a typical browser
- **THEN** `hydrated` flips to `true` within 1000 ms (mock is in-process, soft SLA only)

> **Implementation note**: turn the hydration `useEffect` into `async`, await `me(state.accessToken)`, then either `setState(parsed)` or `setState({ user: null, accessToken: null })` + `localStorage.removeItem(...)`. Mock `me()` already returns `null` for unknown tokens and skips `status === 'deleted'` users, so the logic maps 1:1.

### Requirement: Anti-enumeration 401 Byte-level Identical

The system MUST return 401 responses that are **byte-identical** (same `code`, `message`, `data: null`, and `traceId`) for all scenarios where a credential check cannot distinguish between "no such user", "deleted user", "wrong password", and "wrong verification code".

#### Scenario: 401 Byte-level Identical Across Three States (Login)

- **WHEN** three login attempts are made: (a) unknown email, (b) deleted user, (c) wrong password
- **THEN** the response bodies are byte-identical when `traceId` is held constant
- **AND** no `Set-Cookie` header is set
- **AND** no `WWW-Authenticate` header leaks scheme information

#### Scenario: 401 Byte-level Identical Across Three States (Verify Email)

- **WHEN** three verify-email attempts are made: (a) unknown email, (b) deleted user, (c) wrong code
- **THEN** the response bodies are byte-identical when `traceId` is held constant

#### Scenario: TraceId Always Present And Unique Per Call

- **WHEN** any response is returned
- **THEN** the `traceId` field is a UUID v4 (mock uses `crypto.randomUUID()` with a `Date.now()-Math.random()` fallback for older browsers)

### Requirement: Rate Limiting

The system MUST enforce per-IP and per-email rate limits on all three auth endpoints. When a bucket is exhausted, the response MUST be 429 with a `Retry-After` header.

#### Scenario: Register Per-IP Limit (5/hour)

- **WHEN** more than 5 register requests are sent from the same IP within a 1-hour window
- **THEN** the (N+1)th request returns 429 with `Retry-After` indicating seconds until the bucket resets

#### Scenario: Register Per-email Limit (3/hour)

- **WHEN** more than 3 register requests are sent for the same email within a 1-hour window
- **THEN** the (N+1)th request returns 429

#### Scenario: Verify Email Per-IP Limit (10/minute)

- **WHEN** more than 10 verify-email requests are sent from the same IP within a 1-minute window
- **THEN** the (N+1)th request returns 429

#### Scenario: Verify Email Per-email Limit (10/hour)

- **WHEN** more than 10 verify-email requests are sent for the same email within a 1-hour window
- **THEN** the (N+1)th request returns 429

#### Scenario: Login Per-IP Limit (10/minute)

- **WHEN** more than 10 login requests are sent from the same IP within a 1-minute window
- **THEN** the (N+1)th request returns 429

#### Scenario: Login Per-email Limit (20/hour)

- **WHEN** more than 20 login requests are sent for the same email within a 1-hour window
- **THEN** the (N+1)th request returns 429

> **Mock vs Real Note**: In the mock backend, per-IP buckets collapse to a single `'global'` key because mock has no real client IP. When the real backend is wired up, buckets are keyed by `X-Forwarded-For` (with trusted-proxy config). The 8-line limit table is preserved at the seam point (`lib/data/auth.ts:RATE_LIMITS`) so swap is transparent.

### Requirement: Account Lockout

The system MUST lock user accounts after a threshold of consecutive failures and auto-unlock via lazy evaluation on the next request after the lockout window expires.

#### Scenario: Lockout After 5 Wrong Passwords

- **WHEN** an active user submits 5 consecutive wrong passwords
- **THEN** the user status becomes `locked` with `locked_until = now + 30 minutes`
- **AND** the 5th attempt returns 423 with `Retry-After`

#### Scenario: Lockout After 5 Wrong Verification Codes

- **WHEN** an `email_unverified` user submits 5 consecutive wrong verification codes
- **THEN** the user status becomes `locked` with `locked_until = now + 30 minutes`
- **AND** the 5th attempt returns 423 with `Retry-After`

#### Scenario: Lockout Window Is 30 Minutes

- **WHEN** any account is locked
- **THEN** `locked_until = now + 30 * 60 * 1000` ms

#### Scenario: Lockout Communicates Retry-After Header

- **WHEN** a locked account is rejected
- **THEN** `Retry-After` HTTP header equals `ceil((locked_until - now) / 1000)` (minimum 1 second)

#### Scenario: Deadlock Boundary (Documented UX Trade-off)

- **WHEN** an `email_unverified` user gets locked (5 wrong codes) AND the verification code subsequently expires
- **THEN** every subsequent verify-email request returns 410 (`Verification code expired`) because the code cannot be regenerated and the user cannot unlock themselves via login (login → 403 email_unverified)
- **AND** the user has no self-service path to recover; recovery requires a future `resend-verification-code` capability or re-registration

### Requirement: Header Integration

The system MUST integrate auth state into the global Header so that signed-out visitors see a "Sign in" button and signed-in users see an avatar with their email and a dropdown menu containing their email, a verify-email entry when unverified, and a sign-out action.

#### Scenario: Signed-Out Header

- **WHEN** `useAuth().isAuthenticated` is `false` AND `hydrated` is `true`
- **THEN** the Header renders a "Sign in" link pointing to `/login` in the primary navigation
- **AND** the link is visible at desktop (`md:`) viewports

#### Scenario: Signed-In Header With Active User

- **WHEN** `useAuth().isAuthenticated` is `true` and the user's status is `active`
- **THEN** the Header replaces the "Sign in" link with a user menu button showing a circular avatar (background derived from email hash) and the user's email (truncated to 140px)
- **AND** clicking the button toggles a dropdown menu containing: "Signed in as <email>" header, "Sign out" action

#### Scenario: Signed-In Header With Unverified User

- **WHEN** `useAuth().isAuthenticated` is `true` and the user's status is `email_unverified`
- **THEN** the dropdown menu shows an amber "Email not verified" notice under the email
- **AND** a "Verify email" menu item is present, linking to `/verify-email?email=<encoded-email>`

#### Scenario: Sign Out Returns Header To Signed-Out State

- **WHEN** the user clicks "Sign out" in the dropdown
- **THEN** `useAuth().signOut()` is called
- **AND** the dropdown closes
- **AND** the user is navigated to `/`
- **AND** the Header re-renders showing the "Sign in" link

#### Scenario: Pre-Hydration Skeleton

- **WHEN** `useAuth().hydrated === false`
- **THEN** the Header renders a neutral skeleton element at the position where "Sign in" or the user menu would otherwise appear
- **AND** the skeleton is `aria-hidden="true"` and carries `data-testid="auth-skeleton"`
- **AND** the skeleton has the same outer dimensions as the real control to avoid layout shift

> **Implementation note**: skeleton is `<span aria-hidden="true" data-testid="auth-skeleton" className="ml-2 inline-block h-9 w-24 rounded-full bg-slate-200 animate-pulse" />`.

### Requirement: Mobile Header Auth Surface

The Header MUST surface the same auth entry points at sub-`md` viewports as it does at desktop, so phone users can sign in and sign out without a separate mobile-only flow.

#### Scenario: Signed-Out Mobile Header Renders Sign-In

- **WHEN** `useAuth().hydrated === true` AND `isAuthenticated === false` AND viewport width is below `md` (768 px)
- **THEN** the Header renders a "Sign in" link to `/login`
- **AND** the link is visible (not hidden via `md:flex`-only utilities)
- **AND** the link uses a compact icon-only form (`aria-label="Sign in"`)

#### Scenario: Signed-In Mobile Header Renders User Menu

- **WHEN** `useAuth().hydrated === true` AND `isAuthenticated === true` AND viewport width is below `md`
- **THEN** the Header renders the avatar button (icon-only, `aria-label="User menu"`) at all viewports
- **AND** tapping the avatar opens the same dropdown used on desktop, right-aligned so it does not overflow the viewport

#### Scenario: Hamburger Button Hidden When Authenticated

- **WHEN** the user is signed in AND viewport is below `md`
- **THEN** the existing hamburger button is hidden
- **AND** the avatar button takes its place on the right edge of the header

#### Scenario: Mobile Dropdown Closes On Outside Tap

- **WHEN** the user menu is open on mobile
- **THEN** tapping outside the menu closes it (the existing `mousedown` handler is extended to also handle `touchstart`)

### Requirement: Input Validation (Mock Layer)

The system MUST validate all input fields at the mock backend (not only in the UI) so that the API contract is testable via direct calls. Validation errors return 400 with a message identifying the failing field.

#### Scenario: Email Validation

- **WHEN** any auth endpoint receives an email that is blank, > 255 chars, or fails RFC 5322 shape (regex `^[^\s@]+@[^\s@]+\.[^\s@]+$`)
- **THEN** the response status is 400 with a message like `"email: must be a well-formed email address"`

#### Scenario: Register Password Validation

- **WHEN** `/auth/register` receives a password that is blank, < 8 chars, > 64 chars, or has fewer than 2 of [letter, digit, special character]
- **THEN** the response status is 400 with a message identifying the failing constraint

#### Scenario: Login Password Validation

- **WHEN** `/auth/login` receives a password that is blank or > 64 chars
- **THEN** the response status is 400 with a message identifying the failing constraint
- **AND** login intentionally does NOT enforce complexity (wrong passwords are handled by the state machine)

#### Scenario: Verification Code Validation

- **WHEN** `/auth/verify-email` receives a code that is blank, not 6 chars, or not all digits
- **THEN** the response status is 400 with a message like `"verificationCode: must contain only digits"`

### Requirement: Demo Account Seed

The system MUST seed a stable demo user (`demo@wanderchina.com` / `Demo1234!`) at module load so reviewers and E2E tests can sign in without registering.

#### Scenario: First Load Seeds Demo User

- **WHEN** the auth module is first loaded in a browser session
- **THEN** the in-memory store contains a user with `email = 'demo@wanderchina.com'`, `status = 'active'`, `password_hash = hash('Demo1234!')`

#### Scenario: Demo Account Is Idempotent

- **WHEN** the module is loaded multiple times in the same session (e.g., HMR reload)
- **THEN** the demo user is seeded only once (subsequent seeds are no-ops)

#### Scenario: Login Page Displays Demo Credentials

- **WHEN** a visitor loads `/login`
- **THEN** the login card includes a visible "Demo account: demo@wanderchina.com / Demo1234!" hint

> **Mock vs Real Note**: The demo seed is a mock-only artifact. When the real backend is wired up, `lib/data/auth.ts:seedDemoUser()` MUST be removed and the login page demo hint MUST be hidden (or moved to a `NEXT_PUBLIC_DEMO_MODE === 'true'` env-gated section).

### Requirement: API Response Header Propagation

The API client wrapper (`lib/api/auth.ts`) MUST propagate the `headers` map returned by the mock backend so consumers can read `Set-Cookie` and `Retry-After` in the same shape they would when the real backend is wired up. Dropping headers silently today means callers that switch to `fetch()` later will see a breaking change.

#### Scenario: Register Response Carries Headers

- **WHEN** `lib/api/auth.ts.register()` returns its `AuthApiResult`
- **THEN** `result.headers` equals the mock backend's `headers` map (currently `Retry-After` on 429)

#### Scenario: Verify Email Response Carries Headers

- **WHEN** `lib/api/auth.ts.verifyEmail()` returns its `AuthApiResult`
- **THEN** `result.headers` equals the mock backend's `headers` map (`Retry-After` on 423 and 429)

#### Scenario: Login Response Carries Set-Cookie And Retry-After

- **WHEN** `lib/api/auth.ts.login()` returns its `AuthApiResult`
- **THEN** on 200, `result.headers['Set-Cookie']` contains the issued `accessToken=<token>; HttpOnly; SameSite=Lax; Max-Age=900; Path=/` line
- **AND** on 423 / 429, `result.headers['Retry-After']` is the seconds-until-unlock value

> **Implementation note**: extend `AuthApiResult` with `headers?: Record<string, string>`; the three wrapper functions each pass `r.headers` through.

### Requirement: Accessibility And Mobile-First Forms

All auth forms MUST follow the wanderchina design system (Indigo `#4F46E5` primary) AND meet WCAG 2.1 AA + mobile usability baselines. Borrowed from draft v2.0.0.

#### Scenario: Form Labels Associated With Inputs

- **WHEN** any auth form input is rendered
- **THEN** a `<label htmlFor>` is associated with the input
- **AND** error messages use `aria-describedby` to link to the input
- **AND** the input has `aria-invalid="true"` when in error state

#### Scenario: Keyboard Navigation Works Without Mouse

- **WHEN** a user tabs through any auth page
- **THEN** all interactive elements (input / button / link) are reachable via Tab key
- **AND** focus ring is visible (Tailwind `focus-visible:ring-2 focus-visible:ring-brand-primary`)
- **AND** no keyboard trap exists

#### Scenario: Mobile Touch Targets Minimum 44px

- **WHEN** a viewport width < 640px renders any auth form button or link
- **THEN** the touch target is at least 44px tall
- **AND** input text uses 16px font-size to prevent iOS zoom on focus

#### Scenario: Verification Code Input Is Single Field With Pattern Hint

- **WHEN** the 6-digit verification code input renders
- **THEN** a single `<input>` with `inputMode="numeric"`, `pattern="[0-9]{6}"`, `maxLength={6}`, and `autoComplete="one-time-code"` is used
- **AND** the input has an associated `<label htmlFor>`
- **AND** `aria-describedby` points to a hint element explaining "6-digit code"

#### Scenario: Submit Button Disabled State Communicates Loading

- **WHEN** a form submission is in flight
- **THEN** the submit button has `disabled` attribute AND `aria-busy="true"`
- **AND** the button text changes to indicate progress (e.g., "Signing in…")

#### Scenario: Error Banner Uses Alert Role

- **WHEN** an `AuthErrorBanner` renders any error message
- **THEN** the root element has `role="alert"` (assertive) for errors AND `role="status"` (polite) for info
- **AND** the banner is dismissible via a close button with `aria-label="Dismiss"`

> **Implementation note**: centralize this as `components/auth/AuthErrorBanner.tsx`. Variants: `error` (red), `info` (amber), `success` (green). Props: `{variant, message, onDismiss?, testId?}`. All three auth pages use this instead of inline `<div role="alert">`.

### Requirement: Page Navigation Flow

The auth pages MUST orchestrate explicit, predictable navigation transitions so users always know where they are and where they're going next. Navigation MUST use `router.push` for forward flows and `router.replace` for flows where the back button should NOT return to the source page.

#### Scenario: Login Success Navigates To Home Or Redirect Target

- **WHEN** login succeeds on `/login`
- **THEN** the browser navigates to the path in `?redirect=` query param if present and starts with `/`
- **AND** otherwise navigates to `/` (homepage)
- **AND** the history entry uses `router.replace` (so back button does not return to `/login`)

#### Scenario: Login Honors Safe Redirect Targets Only

- **WHEN** `?redirect=https://evil.example.com/...` is set (external URL)
- **THEN** the redirect target is rejected (treated as no `?redirect`)
- **AND** the browser navigates to `/` instead
- **AND** only paths starting with `/` AND not starting with `//` are accepted (open-redirect protection)

#### Scenario: Register Step 1 Stays On Page (Step Transition)

- **WHEN** the first step of register submits successfully
- **THEN** the URL does NOT change (in-page state transition via `setStep('verify')`)
- **AND** the form re-renders to show the verification code input
- **AND** no full page navigation occurs

#### Scenario: Register Step 2 Success Navigates To Login

- **WHEN** the second step of register (verification code) succeeds
- **THEN** the browser navigates to `/login?verified=1`
- **AND** the login page reads `?verified=1` and shows a success banner: "Email verified! Please sign in"
- **AND** history uses `router.push` (back button returns to register step 2, expected)

#### Scenario: Standalone Verify-Email Page Success Navigates To Login

- **WHEN** `/verify-email` (with or without `?email=` query) submits successfully
- **THEN** the browser navigates to `/login?verified=1`
- **AND** history uses `router.push`

#### Scenario: Sign Out Navigates To Home

- **WHEN** the user clicks "Sign out" in the Header dropdown
- **THEN** `signOut()` is called (clears AuthProvider state + localStorage)
- **AND** the browser navigates to `/`
- **AND** history uses `router.replace`

#### Scenario: Already-Authenticated User Visiting Auth Pages Redirects Home

- **WHEN** a user with `useAuth().isAuthenticated === true` navigates to `/login` OR `/register`
- **THEN** the auth page's effect hook redirects to `/` (via `router.replace`)
- **AND** the auth form is NOT rendered
- **AND** this check runs only after `hydrated === true` to avoid a flash on page load

#### Scenario: Verification Code Expired (410) Shows Re-Register CTA

- **WHEN** the verification endpoint returns 410 ("Verification code expired")
- **THEN** the AuthErrorBanner shows "Verification code expired. Please register again"
- **AND** a CTA button "Register Again" links to `/register`
- **AND** clicking it uses `router.push`

#### Scenario: Back Button After Login Does Not Return To Login

- **WHEN** the user successfully logs in and then presses browser back
- **THEN** the browser navigates to whatever page was BEFORE `/login` (e.g., homepage or external referrer)
- **AND** NOT back to the login form (because `router.replace` was used)

#### Scenario: Browser Refresh On Auth Pages Preserves Form State

- **WHEN** the user has typed into a form on `/login`, `/register`, or `/verify-email` and refreshes the browser
- **THEN** the form state is NOT persisted across refresh in this iteration (intentional simplification)
- **AND** the user is presented with an empty form

> **Mock vs Real Note**: When real backend lands, add `POST /auth/logout` server-side token blacklist AND introduce `(protected)/*` route group layout for protected-route redirect (Scenario: Already-Authenticated + Unauthenticated-Visiting-Protected flow). For this iteration, the redirect check is purely client-side inside the page components.

### Requirement: Loading State Indicators

The auth pages MUST provide unambiguous loading state at three layers: (1) page-level hydration skeleton, (2) form-level inputs disabled, (3) submit button text + aria-busy. This ensures users always know whether their action registered and whether they can re-submit.

#### Scenario: Pre-Hydration Page Skeleton

- **WHEN** an auth page (`/login`, `/register`, `/verify-email`) mounts and `useAuth().hydrated === false`
- **THEN** the page renders a non-interactive skeleton: a centered card-shaped placeholder with `<div className="animate-pulse">` containing muted blocks for logo, labels, inputs, and button
- **AND** the skeleton has `aria-hidden="true"` and `data-testid="page-skeleton"`
- **AND** no form fields are focusable while the skeleton is shown
- **AND** after hydration completes, the real form replaces the skeleton without layout shift

#### Scenario: Form Inputs Disabled During Submission

- **WHEN** a form submission is in flight
- **THEN** ALL inputs in that form have `disabled` attribute set
- **AND** the submit button has `disabled` attribute set
- **AND** pressing Enter inside an input does NOT trigger a second submission
- **AND** clicking the submit button again is a no-op (the disabled state prevents re-entry)

#### Scenario: Submit Button Text And aria-busy During Submission

- **WHEN** a form submission is in flight
- **THEN** the submit button text changes to a progress phrase: "Signing in…" / "Creating account…" / "Verifying…"
- **AND** the button has `aria-busy="true"`
- **AND** the button keeps the same width as the static text (prevents button resize during state change; achieved via `min-width`)

#### Scenario: Loading State Clears On Error

- **WHEN** the API returns an error response (any 4xx / 5xx)
- **THEN** all inputs are re-enabled
- **AND** the submit button is re-enabled with its original text
- **AND** the AuthErrorBanner shows the error message
- **AND** focus moves to the first input that contains an error (or the AuthErrorBanner if form-level error)

#### Scenario: Loading State Clears On Success Before Navigation

- **WHEN** the API returns a 200 success response
- **THEN** inputs and submit button are NOT re-enabled (page navigates away immediately)
- **AND** `router.push` / `router.replace` happens inside the `try` block, AFTER `setSubmitting(false)` would have run but BEFORE the next render — practically: navigate immediately, skip the cleanup step

#### Scenario: Loading State Survives Slow Network

- **WHEN** the API call takes > 2 seconds to respond
- **THEN** the form remains in submitting state with the progress button text visible
- **AND** no timeout is enforced client-side (the mock + real backend set their own timeouts)
- **AND** the user can manually navigate away (e.g., press back) to abandon the request

#### Scenario: Code Input Stays Enabled While Verify Button Is Busy

- **WHEN** the user has typed a 6-digit code and clicks "Verify email"
- **THEN** the code input remains visible AND re-enabled (user may want to edit before retry)
- **AND** ONLY the submit button shows the busy state
- **AND** `aria-describedby` on the input continues to point to the hint element

> **Implementation note**: introduce a `useSubmitting()` hook (or just `useState<boolean>` per page) that returns `{ submitting, withSubmitting<T>(fn): Promise<T> }`. The wrapper function sets `submitting=true` → runs `fn()` → on completion sets `submitting=false` (or lets navigation unmount the component first). Avoids manual `try/finally` boilerplate across 3 pages.

---

## Module Boundaries

### Included ✅

- 3 public pages: `app/login/page.tsx`, `app/register/page.tsx`, `app/verify-email/page.tsx`
- 1 reusable component: `components/auth/AuthErrorBanner.tsx`
- 1 context: `components/auth/AuthProvider.tsx` + `useAuth()` hook
- 1 API client wrapper: `lib/api/auth.ts` (delegates to mock)
- 1 mock backend: `lib/data/auth.ts` (in-memory Map, 4-state machine)
- Type definitions: `types/auth.ts` (UserVO / UserStatus / ApiResult / request shapes)
- Header integration: `components/layout/Header.tsx` (skeleton + signed-out + signed-in + mobile)
- Demo seed: `demo@wanderchina.com` / `Demo1234!`
- Verification flow: 2-step register → verify (6-digit code, 15-min TTL)

### Excluded ❌

- Real backend implementation (`/api/auth/{register, verify-email, login, me}`)
- `POST /auth/refresh` — token TTL 15 min, no auto-refresh in this iteration
- `POST /auth/logout` (server-side token blacklist) — client-side `signOut()` only
- `POST /auth/resend-code` — referenced in deadlock scenario, not implemented
- Password recovery / forgot password / third-party login / MFA
- Server-side rendering guards (`(protected)/*` route groups) — no protected routes yet
- i18n — English-only UI text in this iteration
- Email template customization (mock just logs to console)
- CSRF tokens / `Secure` cookie flag — out of scope until real backend

### External Dependencies

- Mock backend is self-contained in `lib/data/auth.ts`; no external API calls
- `crypto.randomUUID()` (browser native, with fallback) for traceId
- `react`, `next`, `lucide-react` (icons), Tailwind CSS — all already in `wanderchina` deps

---

## Verification Checklist

### Implementation ✅

- [ ] `types/auth.ts` exports `UserVO`, `UserStatus`, `ApiResult`, request shapes, `AUTH_HTTP`, `RESULT_CODE`
- [ ] `lib/data/auth.ts` exports `register`, `verifyEmail`, `login`, `me`, `seedDemoUser`
- [ ] `lib/api/auth.ts` propagates `headers`, `accessToken`, `retryAfter` through `AuthApiResult`
- [ ] `components/auth/AuthProvider.tsx` exposes `useAuth()` with `{user, accessToken, signIn, signOut, isAuthenticated, needsVerification, hydrated}`
- [ ] `components/auth/AuthErrorBanner.tsx` renders 3 variants (error/info/success) with role + dismiss
- [ ] `app/login/page.tsx` handles 200/400/401/403/423/429; uses AuthErrorBanner; a11y-compliant
- [ ] `app/register/page.tsx` 2-step (send code → enter code); handles 200/400/410/423/429
- [ ] `app/verify-email/page.tsx` standalone; reads `?email=` query param
- [ ] `components/layout/Header.tsx` renders skeleton before hydration, mobile + desktop auth UI
- [ ] `app/providers.tsx` wraps `<AuthProvider>` around children

### Security ✅

- [ ] All 401 responses for login (unknown / deleted / wrong password) are byte-identical
- [ ] All 401 responses for verify-email (unknown / deleted / wrong code) are byte-identical
- [ ] No `passwordHash`, `verificationCode`, `failedLoginAttempts`, `lockedUntil`, `emailVerifiedAt`, `verificationCodeAttempts` fields appear in any `UserVO` returned to the client
- [ ] E2E test asserts no sensitive substrings: `passwordHash`, `verificationCode`, `verification_code`, `verificationCodeAttempts`, `verification_code_attempts`, `failedLoginAttempts`, `failed_login_attempts`, `lockedUntil`, `locked_until`, `emailVerifiedAt`, `email_verified_at`, `deleted`
- [ ] Rate limit buckets enforced per the 8-line table in `lib/data/auth.ts:RATE_LIMITS`
- [ ] Verification code expiry: 15 min; lockout window: 30 min; 5-attempt threshold

### Accessibility ✅

- [ ] All form inputs have `<label htmlFor>` associated
- [ ] Error messages linked via `aria-describedby`; inputs have `aria-invalid` on error
- [ ] Submit buttons: `disabled` + `aria-busy` + dynamic text during in-flight
- [ ] Touch targets ≥ 44px on viewports < 640px
- [ ] Input font-size 16px on mobile (prevents iOS zoom)
- [ ] Header skeleton has `aria-hidden="true"` + `data-testid="auth-skeleton"`

### OpenSpec ✅

- [ ] `openspec validate auth-module --strict` passes
- [ ] After implementation, run `openspec archive auth-module --yes` to merge spec into `openspec/specs/auth-module/spec.md`

---

**版本**: 1.1.0
**最后更新**: 2026-08-24
**关联**: `proposal.md` / `design.md` / `tasks.md`
**后续 OpenSpec 入口**: `refresh-token` / `logout-blacklist` / `account-deletion` / `resend-verification-code` / `mail-sender-production` / `auth-cookie-path-refinement` / `real-auth-backend` / `auth-frontend-prod` (HttpOnly cookie + Zod migration, drafted separately)
