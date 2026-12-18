# Spec: real-auth-backend（WanderChina 真实后端认证 API 草案）

> **Capability**: real-auth-backend
> **Change**: real-auth-backend
> **Version**: 1.0.0 (Draft)
> **Last Updated**: 2026-08-25
> **Status**: 🟡 **Draft** — 待团队评审(ADR-008 ✅ Accepted 2026-08-25;实现启动中)
> **Related**: proposal.md / design.md / tasks.md
> **上游**: [auth-module v1.1.0 (mock 前端)](../../archive/2026-08-25-auth-module/specs/auth-module/spec.md)
> **下游**:
> - `auth-frontend-prod` — 前端切换 `lib/api/auth.ts` 实现指向真实后端
> - `auth-cookie-path-refinement` — Cookie Path 细粒度拆分
> - `auth-refresh-token` / `auth-logout-blacklist` / `auth-resend-code` 等后续变更

---

## Purpose

WanderChina 后端认证 API 提供 4 个 REST 端点(`POST /api/auth/register`、`POST /api/auth/verify-email`、`POST /api/auth/login`、`GET /api/auth/me`),实现与 [auth-module v1.1.0 mock](../../archive/2026-08-25-auth-module/specs/auth-module/spec.md) **字节级对齐** 的业务契约,服务 4 状态用户机(`active` / `locked` / `deleted` / `email_unverified`)、6 个限流桶(per-IP + per-email × 3 端点)、字节级 401 反枚举、JWT httpOnly cookie 颁发。

**核心交付**(本期):
1. ✅ 4 端点契约 100% 对齐 mock
2. ✅ 4 状态机 + lazy unlock + 5-attempt lockout
3. ✅ 6 限流桶(Redis 滑动窗口)
4. ✅ JWT HS256 + 15min TTL + httpOnly cookie
5. ✅ 密码规则升级:**必须大小写 + 8-64 字符**(vs mock 旧规则 "至少 2 种 / 8-64")
6. ✅ bcrypt cost=12 密码哈希
7. ✅ MailSender 抽象 + dev/prod 双实现

**Out of Scope**(本 spec 不覆盖):
- 后端代码实现(由独立后端团队负责)
- `POST /api/auth/refresh` / `/logout` / `/resend-code`(后续变更)
- 找回密码 / 第三方登录 / MFA / i18n(后续变更)

---

## Conventions

### Base URL

```
Production:  https://api.wanderchina.com
Staging:     https://api-staging.wanderchina.com
Development: http://localhost:8080
```

### Common Request Headers

| Header | Required | 说明 |
|---|---|---|
| `Content-Type` | ✅ | `application/json; charset=utf-8` |
| `X-Trace-Id` | ❌ | UUID v4,前端生成;服务端回填响应体 `traceId` 字段,贯穿日志 |
| `Origin` | ✅ | CORS 校验,仅允许 wanderchina.com 子域 |

### Common Response Headers

| Header | 何时返回 | 说明 |
|---|---|---|
| `Content-Type` | 永远 | `application/json; charset=utf-8` |
| `Set-Cookie` | login 200 | `accessToken=<jwt>; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=900` |
| `Retry-After` | 423 / 429 | 整数(秒),客户端用于倒计时 UI |

### ApiResult 统一响应壳

**所有 4 端点** 成功 / 失败响应均使用如下结构:

```typescript
interface ApiResult<T> {
  code: number;           // 与 HTTP status 语义对齐(200/400/401/403/410/423/429)
  message: string;        // 人类可读英文文案(本期 i18n 后续)
  data: T | null;         // 成功时填业务对象,失败时为 null
  traceId: string;        // UUID v4,串联全链路
}
```

---

## ADDED Requirements

### Requirement: Email + Password Registration

The system MUST allow a visitor to register with an email and password. The endpoint MUST validate email format and password strength (per [Requirement: Password Rule](#requirement-password-rule)), generate a 6-digit numeric verification code, persist the user with `status='email_unverified'`, and trigger email delivery through the `MailSender` abstraction. The endpoint MUST respond with byte-identical 200 for both new and existing emails (anti-enumeration).

#### Scenario: New Email Registration

- **WHEN** the client sends `POST /api/auth/register` with `{ email: "alice@example.com", password: "ValidPass1" }` (well-formed email + password satisfying rule) AND the email is not in the user store
- **THEN** the HTTP status is `200`
- **AND** `data.user.status === 'email_unverified'`
- **AND** a 6-digit numeric verification code is generated using `SecureRandom` and persisted with `expires_at = now + 15 minutes`
- **AND** `MailSender.send(to="alice@example.com", subject="Verify your email", body="Your code is <code> (15 minutes)")` is invoked (dev: console log; prod: SES)
- **AND** the user row is inserted with `password_hash = bcrypt(password, cost=12)`

#### Scenario: Existing Email Anti-enumeration

- **WHEN** the client sends `POST /api/auth/register` with an email that already exists (any status: `active` / `locked` / `email_unverified` / `deleted`)
- **THEN** the HTTP status is `200` (silent success)
- **AND** `data.user` reflects the existing user's CURRENT status (no state mutation)
- **AND** `password_hash` is NOT updated (existing password preserved)
- **AND** NO new verification code is generated
- **AND** NO email is sent
- **AND** the response body shape is byte-identical to a fresh registration response (modulo `user.status`)

#### Scenario: Invalid Email Format Returns 400

- **WHEN** the client sends a payload where `email` is blank, exceeds 255 chars, or fails `^[^\s@]+@[^\s@]+\.[^\s]+$`
- **THEN** the HTTP status is `400`
- **AND** `message` identifies the failing field, e.g., `"email: must be a well-formed email address"`
- **AND** no user row is created or modified
- **AND** no email is sent

#### Scenario: Weak Password Returns 400

- **WHEN** the client sends a payload where `password` violates the [Password Rule](#requirement-password-rule) (missing uppercase, missing lowercase, or length outside [8, 64])
- **THEN** the HTTP status is `400`
- **AND** `message` identifies the failing rule, e.g., `"password: must contain at least one uppercase letter and one lowercase letter, length must be 8 to 64"`
- **AND** no user row is created

#### Scenario: Email Normalization

- **WHEN** the client sends an email with mixed case or surrounding whitespace, e.g., `"  Alice@Example.COM  "`
- **THEN** the stored `email` is `trim()` + `toLowerCase()` before any DB operation
- **AND** duplicate detection is case-insensitive

#### Scenario: Rate Limited Returns 429

- **WHEN** more than 5 register requests originate from the same IP within 1 hour
- **OR** more than 3 register requests target the same email within 1 hour
- **THEN** the HTTP status is `429`
- **AND** the `Retry-After` header indicates seconds until the bucket resets (integer ≥ 1)
- **AND** the response body is `{ code: 429, message: "Too many requests", data: null, traceId: ... }`

#### Scenario: Validation Errors Are Field-Level

- **WHEN** both `email` AND `password` are invalid
- **THEN** the first validation error is reported (single error per request, not aggregated)
- **AND** the order of validation is: email format → password rule → rate limit → business logic

---

### Requirement: Email Verification

The system MUST accept a 6-digit verification code to activate an `email_unverified` user. The endpoint MUST drive the state machine (`email_unverified → active` on correct code, `email_unverified → locked` on 5 wrong codes), enforce idempotency for already-active users, and return byte-identical 401 for three anti-enumeration scenarios (unknown email / deleted user / wrong code).

#### Scenario: Correct Verification Code Activates Account

- **WHEN** the client sends `POST /api/auth/verify-email` with `{ email, verificationCode }` matching the persisted code, before expiry
- **THEN** the HTTP status is `200`
- **AND** `data.user.status === 'active'`
- **AND** `verification_code`, `verification_code_expires_at`, `verification_code_attempts` are reset to NULL / 0
- **AND** `email_verified_at = now`

#### Scenario: Wrong Verification Code (Attempts < 5)

- **WHEN** the client sends a wrong 6-digit code AND `verification_code_attempts < 4`
- **THEN** the HTTP status is `401`
- **AND** `verification_code_attempts` is incremented by 1
- **AND** `updated_at` is bumped

#### Scenario: Fifth Wrong Code Locks Account

- **WHEN** the client sends a wrong code AND `verification_code_attempts` is already 4
- **THEN** the HTTP status is `423`
- **AND** `message === 'Account locked'`
- **AND** the `Retry-After` header equals `ceil((locked_until - now) / 1000)` (≥ 1 second)
- **AND** `status` transitions to `'locked'` with `locked_until = now + 30 minutes`

#### Scenario: Expired Or Null Code Returns 410

- **WHEN** the client submits a code when `verification_code_expires_at <= now` OR `verification_code` is NULL
- **THEN** the HTTP status is `410`
- **AND** `message === 'Verification code expired'`
- **AND** `verification_code_attempts` is NOT incremented

#### Scenario: Idempotent Verification Of Already-Active User

- **WHEN** the client submits a code for a user with `status === 'active'`
- **THEN** the HTTP status is `200`
- **AND** `data.user.status === 'active'` (no state mutation, no email re-sent)

#### Scenario: Locked User Always Returns 423

- **WHEN** the client submits a code (any code, even correct) for a user with `status === 'locked'`
- **THEN** the HTTP status is `423`
- **AND** the response is the same regardless of code correctness (invariant: locked check happens BEFORE code comparison)

#### Scenario: Deleted User Returns 401 (Anti-enumeration)

- **WHEN** the client submits a code for a user with `status === 'deleted'`
- **THEN** the HTTP status is `401`
- **AND** the response body is byte-identical to "unknown email" / "wrong code" scenarios (only `traceId` differs)

#### Scenario: Unknown Email Returns 401 (Anti-enumeration)

- **WHEN** the client submits a code for an email not in the user store
- **THEN** the HTTP status is `401`
- **AND** the response body is byte-identical to "deleted user" / "wrong code" scenarios

#### Scenario: Rate Limited Returns 429

- **WHEN** more than 10 verify-email requests originate from the same IP within 1 minute
- **OR** more than 10 verify-email requests target the same email within 1 hour
- **THEN** the HTTP status is `429`
- **AND** the `Retry-After` header is present

---

### Requirement: Email + Password Login

The system MUST authenticate a user with email + password, drive the state machine (`active → active` on correct password with token issuance, `active → locked` on 5 wrong passwords, `locked → active` via lazy unlock), enforce `email_unverified → 403` regardless of password correctness, and issue a JWT in an httpOnly cookie on success.

#### Scenario: Correct Password Login Issues JWT Cookie

- **WHEN** an `active` user submits `POST /api/auth/login` with correct email + password
- **THEN** the HTTP status is `200`
- **AND** `data.user.status === 'active'`
- **AND** the response header `Set-Cookie: accessToken=<jwt>; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=900` is present
- **AND** `failed_login_attempts` is reset to 0
- **AND** `locked_until` is set to NULL

#### Scenario: Wrong Password Increments Counter

- **WHEN** an `active` user submits a wrong password AND `failed_login_attempts < 4`
- **THEN** the HTTP status is `401`
- **AND** `failed_login_attempts` is incremented by 1
- **AND** the response body is byte-identical to "unknown email" / "deleted user" scenarios

#### Scenario: Fifth Wrong Password Locks Account

- **WHEN** an `active` user submits a wrong password AND `failed_login_attempts` is already 4
- **THEN** the HTTP status is `423`
- **AND** `status` transitions to `'locked'` with `locked_until = now + 30 minutes`
- **AND** the `Retry-After` header is present

#### Scenario: Lazy Unlock When Lockout Expired

- **WHEN** a user with `status === 'locked'` and `locked_until <= now` submits correct credentials
- **THEN** BEFORE password evaluation: `status → 'active'`, `failed_login_attempts → 0`, `locked_until → NULL`
- **AND** the request proceeds with the now-active user (correct password → 200 with JWT; wrong password → 401 with counter reset)
- **AND** this lazy unlock is recorded in `updated_at` and audit log

#### Scenario: Locked User With Active Lockout Returns 423

- **WHEN** the client submits credentials for a user with `status === 'locked'` AND `locked_until > now`
- **THEN** the HTTP status is `423` regardless of password correctness
- **AND** the `Retry-After` header equals `ceil((locked_until - now) / 1000)` (≥ 1)

#### Scenario: Email Unverified User Always Returns 403

- **WHEN** the client submits credentials for a user with `status === 'email_unverified'`
- **THEN** the HTTP status is `403`
- **AND** `message === 'Email not verified'`
- **AND** `failed_login_attempts` and `locked_until` are NOT read or modified (invariant)

#### Scenario: Deleted User Returns 401 (Anti-enumeration)

- **WHEN** the client submits credentials for a user with `status === 'deleted'`
- **THEN** the HTTP status is `401`
- **AND** the response body is byte-identical to "unknown email" / "wrong password" scenarios

#### Scenario: Unknown Email Returns 401 (Anti-enumeration)

- **WHEN** the client submits credentials for an email not in the user store
- **THEN** the HTTP status is `401`
- **AND** the response body is byte-identical to "deleted user" / "wrong password" scenarios

#### Scenario: Invalid Email Format Returns 400

- **WHEN** the client submits a payload with malformed email
- **THEN** the HTTP status is `400` (validation happens BEFORE any user lookup)
- **AND** no `failed_login_attempts` is modified

#### Scenario: Empty Password Returns 400

- **WHEN** the client submits a payload with blank password
- **THEN** the HTTP status is `400`
- **AND** no user lookup occurs

#### Scenario: Rate Limited Returns 429

- **WHEN** more than 10 login requests originate from the same IP within 1 minute
- **OR** more than 20 login requests target the same email within 1 hour
- **THEN** the HTTP status is `429`
- **AND** the `Retry-After` header is present

---

### Requirement: Current User Lookup

The system MUST provide `GET /api/auth/me` for the frontend to rehydrate the current user from the httpOnly cookie. The endpoint MUST validate JWT signature + expiry + clock skew, lookup the user by `sub` claim, and reject deleted users with 401.

#### Scenario: Valid Cookie Returns Current User

- **WHEN** the client sends `GET /api/auth/me` with a valid `accessToken` cookie AND the corresponding user exists with `status !== 'deleted'`
- **THEN** the HTTP status is `200`
- **AND** `data.user` contains the current `UserVO` (id, username, email, status, createdAt, updatedAt)
- **AND** `status` reflects the current state (may be `active` / `locked` / `email_unverified`)

#### Scenario: Missing Cookie Returns 401

- **WHEN** the client sends `GET /api/auth/me` without an `accessToken` cookie
- **THEN** the HTTP status is `401`
- **AND** `message === 'Unauthorized'`
- **AND** the response body is byte-identical to "invalid token" / "deleted user" scenarios

#### Scenario: Invalid Or Expired Token Returns 401

- **WHEN** the cookie contains a JWT with invalid signature, malformed claims, or `exp <= now - 30s`
- **THEN** the HTTP status is `401`
- **AND** the response body is byte-identical to "missing cookie" / "deleted user" scenarios

#### Scenario: Deleted User Returns 401

- **WHEN** the JWT `sub` claim resolves to a user with `status === 'deleted'`
- **THEN** the HTTP status is `401`
- **AND** the response body is byte-identical to "missing cookie" / "invalid token" scenarios

#### Scenario: No Sensitive Fields In Response

- **WHEN** the endpoint returns a 200 response
- **THEN** the response body MUST NOT contain any of: `passwordHash`, `password_hash`, `verificationCode`, `verification_code`, `verificationCodeAttempts`, `verification_code_attempts`, `failedLoginAttempts`, `failed_login_attempts`, `lockedUntil`, `locked_until`, `emailVerifiedAt`, `email_verified_at`, `deleted_at`, `verificationCodeExpiresAt`
- **AND** this is enforced by Jackson MixIn on `User` entity (defense-in-depth)

---

### Requirement: ApiResult Unified Response Envelope

The system MUST wrap every 4-endpoint response (success or error) in a uniform envelope shape. HTTP status code MUST align semantically with the `code` field. The `traceId` field MUST be present in every response and propagated through server logs.

#### Scenario: All Responses Carry ApiResult Envelope

- **WHEN** any of the 4 auth endpoints is invoked
- **THEN** the response body has shape `{ code: number, message: string, data: T | null, traceId: string }`
- **AND** `code` equals the HTTP status for the 200/400/401/403/410/423/429 range

#### Scenario: TraceId Round-Trip From Request To Response

- **WHEN** the client sends `X-Trace-Id: <uuid>` header
- **THEN** the response body `traceId` field equals the same UUID
- **AND** server logs (MDC) for the request include the same UUID
- **AND** if no `X-Trace-Id` is sent, the server generates a UUID v4 and uses it consistently

#### Scenario: Validation Errors Use 400 With Field-Level Message

- **WHEN** any field validation fails (email format, password rule, verification code shape)
- **THEN** the HTTP status is `400`
- **AND** `message` is in the form `"<field>: <constraint description>"`, e.g., `"email: must be a well-formed email address"`, `"password: must contain at least one uppercase letter and one lowercase letter, length must be 8 to 64"`
- **AND** `data` is `null`

---

### Requirement: User State Machine

The system MUST maintain a 4-state machine on the `users.status` column: `active`, `locked`, `deleted`, `email_unverified`. Transitions MUST be atomic (single UPDATE statement) and MUST NOT violate the documented invariants. The state machine MUST drive all 4 endpoints' behavior.

#### Scenario: State Transitions Allowed

- **WHEN** the state machine processes events
- **THEN** the following transitions are allowed:
  - `email_unverified → active`(verify-email with correct code)
  - `email_unverified → locked`(5 wrong verification codes)
  - `active → active`(login with correct password, idempotent)
  - `active → locked`(5 wrong passwords)
  - `locked → active`(lazy unlock via login when `locked_until <= now`)
  - `locked → locked`(login attempt while `locked_until > now`, no state change)
  - `* → deleted`(user-initiated deletion, subsequent change)
- **AND** all other transitions are invalid and rejected with appropriate HTTP status

#### Scenario: Email Unverified Login Invariant

- **WHEN** a user with `status === 'email_unverified'` invokes `POST /api/auth/login` with ANY password (correct or wrong)
- **THEN** the response is `403 Email not verified`
- **AND** `failed_login_attempts` is NOT read or modified
- **AND** `locked_until` is NOT read or modified
- **AND** this invariant MUST be enforced in a single SQL UPDATE (not SELECT + UPDATE race)

#### Scenario: Locked Verify-Email Invariant

- **WHEN** a user with `status === 'locked'` invokes `POST /api/auth/verify-email` with ANY code
- **THEN** the response is `423 Account locked` with `Retry-After`
- **AND** the verification code is NOT compared (no match attempt)
- **AND** `verification_code_attempts` is NOT modified

#### Scenario: Lockout Window Is 30 Minutes

- **WHEN** any account transitions to `locked` (from wrong password OR wrong verification code)
- **THEN** `locked_until = now + 30 * 60 * 1000` (ms)
- **AND** the `Retry-After` header equals `ceil((locked_until - now) / 1000)` (≥ 1)

#### Scenario: Atomic State Transition With Single UPDATE

- **WHEN** the service increments a counter that may trigger state change (e.g., `failed_login_attempts + 1` → status change)
- **THEN** the operation MUST be a single SQL `UPDATE` statement (not SELECT + UPDATE)
- **AND** the SQL pattern is:
  ```sql
  UPDATE users
  SET failed_login_attempts = failed_login_attempts + 1,
      status = CASE WHEN failed_login_attempts + 1 >= 5 THEN 'locked' ELSE status END,
      locked_until = CASE WHEN failed_login_attempts + 1 >= 5 THEN NOW() + INTERVAL '30 minutes' ELSE locked_until END,
      updated_at = NOW()
  WHERE id = ? AND status = 'active'
  ```

---

### Requirement: Password Rule

The system MUST enforce a strict password policy on the `/api/auth/register` endpoint. The password MUST contain at least one uppercase English letter AND at least one lowercase English letter AND have length between 8 and 64 characters (inclusive). Digits and special characters are OPTIONAL but permitted.

> **Note**: This is a **strengthening** of the auth-module v1.1.0 mock rule (which required "at least 2 of [letter, digit, special]"). The new rule is required by the product team to ensure password entropy without forcing non-Latin keyboards (CJK users may not have easy access to digits/specials on certain input methods).

#### Scenario: All Uppercase Rejected

- **WHEN** the client submits `password: "ABCDEFGH"` (8 chars, all uppercase)
- **THEN** the HTTP status is `400`
- **AND** `message === "password: must contain at least one uppercase letter and one lowercase letter, length must be 8 to 64"`
- **AND** no user row is created

#### Scenario: All Lowercase Rejected

- **WHEN** the client submits `password: "abcdefgh"` (8 chars, all lowercase)
- **THEN** the HTTP status is `400`
- **AND** the same message as above

#### Scenario: All Digits Rejected

- **WHEN** the client submits `password: "12345678"` (8 chars, all digits)
- **THEN** the HTTP status is `400`
- **AND** the same message as above (no uppercase AND no lowercase)

#### Scenario: Mixed Case 8 Chars Accepted

- **WHEN** the client submits `password: "Password"` (8 chars, mixed case)
- **THEN** the password passes validation
- **AND** the user row is created with `password_hash = bcrypt("Password", cost=12)`

#### Scenario: Mixed Case With Digit And Special Accepted

- **WHEN** the client submits `password: "MyP@ssw0rd"` (mixed case + digit + special)
- **THEN** the password passes validation (digits/specials are optional)

#### Scenario: 7 Chars Rejected

- **WHEN** the client submits a 7-character password satisfying case requirements
- **THEN** the HTTP status is `400`
- **AND** `message` indicates length constraint

#### Scenario: 65 Chars Rejected

- **WHEN** the client submits a 65-character password satisfying all other rules
- **THEN** the HTTP status is `400`
- **AND** `message` indicates length constraint

#### Scenario: Login Endpoint Does Not Enforce Complexity

- **WHEN** a user with a previously-registered (weaker) password attempts to log in (mock-stage legacy data)
- **THEN** the login endpoint does NOT re-validate password format
- **AND** login success/failure depends purely on bcrypt hash comparison
- **AND** wrong passwords increment `failed_login_attempts` regardless of format

---

### Requirement: Rate Limiting (6 Buckets)

The system MUST enforce per-IP and per-email rate limits on all 3 write endpoints (register / verify-email / login), totaling 6 buckets. Rate limit state MUST be stored in Redis with sliding-window algorithm and Lua-atomic operations. When a bucket is exhausted, the response MUST be `429` with `Retry-After` header.

#### Scenario: Rate Limit Bucket Configuration

- **WHEN** the rate limit service is queried for the active configuration
- **THEN** the 6 buckets are configured as:

  | 端点 | per-IP | per-email |
  |---|---|---|
  | register | 5 / hour | 3 / hour |
  | verify-email | 10 / minute | 10 / hour |
  | login | 10 / minute | 20 / hour |

- **AND** these limits are hard-coded constants in `RATE_LIMITS` config (not env vars, until prod tuning is needed)

#### Scenario: Sliding Window Algorithm

- **WHEN** a request arrives at a rate-limited endpoint
- **THEN** the service:
  1. Computes `window_start = floor(now / windowMs) * windowMs`
  2. Constructs Redis key `auth:rl:{op}:{bucket_type}:{value}:{window_start}`
  3. Executes a Lua script atomically: `ZREMRANGEBYSCORE` to evict entries older than `now - windowMs`, `ZADD` current timestamp, `ZCARD` to get current count
  4. If count > perWindow → returns 429 with `Retry-After = ceil((oldest_entry_in_window + windowMs - now) / 1000)`
  5. Otherwise allows the request

#### Scenario: Redis Fallback To Database

- **WHEN** Redis is unavailable (connection timeout, eviction, etc.)
- **THEN** the rate limit service falls back to writing to `rate_limit_events` table
- **AND** a degraded-mode warning is logged with `traceId`
- **AND** the request still proceeds (fail-open for availability; alert fires for ops)

#### Scenario: IP Extraction From X-Forwarded-For

- **WHEN** the request includes `X-Forwarded-For: 1.2.3.4, 10.0.0.1` header
- **THEN** the leftmost IP (`1.2.3.4`) is used as the client IP for rate limiting
- **AND** only trusted proxies (configured in `TRUSTED_PROXIES` env var) are allowed to set this header
- **AND** requests without `X-Forwarded-For` use the direct connection IP

---

### Requirement: Security — JWT + Cookie + Password Hashing

The system MUST issue a JWT (HS256, 15-minute TTL) on successful login, deliver it via httpOnly cookie, hash passwords with bcrypt cost=12, and enforce CORS on the configured domain.

#### Scenario: JWT Claims And Signature

- **WHEN** the service issues a JWT on successful login
- **THEN** the JWT header is `{ alg: "HS256", typ: "JWT" }`
- **AND** the JWT payload contains: `sub` (user id), `email`, `status`, `iat`, `exp`, `traceId`
- **AND** the signature is HMAC-SHA256 using `JWT_SECRET` env var (256-bit minimum)
- **AND** `exp - iat === 900` (15 minutes)

#### Scenario: HttpOnly Cookie Attributes

- **WHEN** the service sets the `Set-Cookie` header on login 200
- **THEN** the cookie string is `accessToken=<jwt>; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=900`
- **AND** `HttpOnly` is always present (JS cannot read)
- **AND** `Secure` is always present in production profile (HTTPS only)
- **AND** `SameSite=Lax` allows top-level navigation (e.g., email link verification) but blocks third-party CSRF

#### Scenario: Bcrypt Password Hashing

- **WHEN** the service hashes a password during user creation or update
- **THEN** the hashing algorithm is `bcrypt(password, cost=12)`
- **AND** the stored `password_hash` format is the standard bcrypt string (`$2a$12$...`)
- **AND** the comparison on login uses `BCrypt.verify(password, hash)` with constant-time comparison

#### Scenario: Clock Skew Tolerance

- **WHEN** a JWT is verified with `exp` slightly in the past (≤ 30 seconds)
- **THEN** the token is still considered valid (clock skew tolerance)
- **AND** beyond ±30s, the token is rejected with 401

#### Scenario: CORS Origin Restriction

- **WHEN** the API receives a request with `Origin` header not in the allowed list
- **THEN** the response does NOT include `Access-Control-Allow-Origin`
- **AND** the browser blocks the response
- **AND** allowed origins: `https://wanderchina.com`, `https://*.wanderchina.com`, dev: `http://localhost:3000`

---

### Requirement: Mail Sender Abstraction

The system MUST provide a `MailSender` interface with two implementations: `ConsoleMailSender` (dev profile, logs to stdout) and `SesMailSender` (prod profile, calls AWS SES SDK). Email send failures MUST be retried 3 times with exponential backoff before logging a warning.

#### Scenario: Dev Profile Logs Email To Console

- **WHEN** the service is running with `SPRING_PROFILES_ACTIVE=dev` AND a registration triggers an email
- **THEN** the console output contains a line in the format `[MAIL] to=<email> subject="<subject>" body="<body>"` (matches mock behavior for parity)
- **AND** the HTTP response is NOT blocked by mail send (send is best-effort, errors logged not raised)

#### Scenario: Prod Profile Calls SES

- **WHEN** the service is running with `SPRING_PROFILES_ACTIVE=prod` AND a registration triggers an email
- **THEN** the SES SDK `sendEmail` API is invoked with the template HTML body
- **AND** a SES message ID is logged for tracking

#### Scenario: Mail Send Retries With Exponential Backoff

- **WHEN** `MailSender.send()` throws (SES temporary failure, network timeout)
- **THEN** the service retries up to 3 times with delays of 1s, 2s, 4s
- **AND** after 3 failures, a `WARN` log entry is written with `traceId` and the error
- **AND** the user registration STILL succeeds (200 response; user can request resend-code in a future change)

---

### Requirement: Soft Deletion

The system MUST support user-initiated account deletion via `status='deleted'` + `deleted_at` timestamp, treating deleted users as equivalent to "unknown email" in all 4 endpoints (anti-enumeration consistency). A background job MUST physically delete users after 30 days.

#### Scenario: Deleted User Treated As Unknown

- **WHEN** any of the 4 endpoints receives a request targeting a user with `status === 'deleted'`
- **THEN** the response is byte-identical to the "unknown email" / "wrong credential" case for that endpoint
- **AND** no distinction is made between "deleted" and "never existed" (anti-enumeration invariant)

#### Scenario: 30-Day Grace Period For Physical Deletion

- **WHEN** the daily cleanup job runs
- **THEN** `DELETE FROM users WHERE status = 'deleted' AND deleted_at < NOW() - INTERVAL '30 days'`
- **AND** the job runs at 03:00 UTC daily (configurable via `CLEANUP_CRON` env var)
- **AND** the deletion count is logged for audit

---

## Module Boundaries

### Included ✅

- 4 REST endpoints: `POST /api/auth/register` / `verify-email` / `login` + `GET /api/auth/me`
- 4-state user machine: `active` / `locked` / `deleted` / `email_unverified`
- 6 rate limit buckets (Redis sliding window)
- 401 byte-level anti-enumeration for 3 scenarios × 2 endpoints
- JWT HS256 + httpOnly cookie issuance + verification
- bcrypt cost=12 password hashing
- MailSender abstraction + Console (dev) / SES (prod) implementations
- Soft delete + 30-day cleanup job
- ApiResult unified response envelope
- Trace ID propagation (X-Trace-Id → server MDC → response body → logs)

### Excluded ❌

- `POST /api/auth/refresh` + refresh token rotation(后续 [auth-refresh-token](../../))
- `POST /api/auth/logout` server-side token blacklist(后续 [auth-logout-blacklist](../../))
- `POST /api/auth/resend-code` verification email resend(后续 [auth-resend-code](../../))
- `POST /api/auth/forgot-password` + `reset-password` flow(后续 [auth-password-recovery](../../))
- Third-party OAuth (Google / 微信 / Apple)(后续 [auth-oauth-providers](../../))
- MFA / TOTP / WebAuthn(后续 [auth-mfa](../../))
- i18n email templates / SMS verification(后续 [auth-i18n](../../) + [auth-sms-2fa](../../))
- Admin console for user management(后续 [auth-admin-console](../../))
- Frontend changes to consume this API(后续 [auth-frontend-prod](../../))

### External Dependencies

- PostgreSQL 15+ — user store + rate limit event fallback
- Redis 7+ — primary rate limit store
- AWS SES (prod) — email delivery
- SMTP server (alternative for prod if SES unavailable) — optional
- bcrypt library — password hashing
- nimbus-jose-jwt (Java) / equivalent — JWT signing and verification

---

## Verification Checklist

### API Contract ✅

- [ ] `POST /api/auth/register` matches [Requirement: Email + Password Registration](#requirement-email-password-registration) all 7 Scenarios
- [ ] `POST /api/auth/verify-email` matches [Requirement: Email Verification](#requirement-email-verification) all 9 Scenarios
- [ ] `POST /api/auth/login` matches [Requirement: Email + Password Login](#requirement-email-password-login) all 11 Scenarios
- [ ] `GET /api/auth/me` matches [Requirement: Current User Lookup](#requirement-current-user-lookup) all 5 Scenarios
- [ ] All responses conform to [Requirement: ApiResult Unified Response Envelope](#requirement-apiresult-unified-response-envelope) 3 Scenarios
- [ ] **Password rule** matches [Requirement: Password Rule](#requirement-password-rule) 8 Scenarios
- [ ] State machine matches [Requirement: User State Machine](#requirement-user-state-machine) 5 Scenarios
- [ ] Rate limits match [Requirement: Rate Limiting (6 Buckets)](#requirement-rate-limiting-6-buckets) 4 Scenarios
- [ ] Security matches [Requirement: Security — JWT + Cookie + Password Hashing](#requirement-security--jwt--cookie--password-hashing) 5 Scenarios
- [ ] Mail sender matches [Requirement: Mail Sender Abstraction](#requirement-mail-sender-abstraction) 3 Scenarios
- [ ] Soft delete matches [Requirement: Soft Deletion](#requirement-soft-deletion) 2 Scenarios

### Security ✅

- [ ] Passwords stored as bcrypt cost=12, never plaintext
- [ ] JWT signed with HS256, secret ≥ 256 bits, stored in K8s Secret
- [ ] `Set-Cookie` includes HttpOnly + Secure + SameSite=Lax + Path=/ + Max-Age=900
- [ ] CORS restricted to wanderchina.com (no wildcard)
- [ ] All 401 responses are byte-identical for 3 anti-enumeration scenarios (verified via integration test)
- [ ] No sensitive fields (passwordHash / verificationCode / etc.) appear in any response body (verified via Jackson MixIn + integration test)
- [ ] SQL injection prevented (all queries use PreparedStatement / JPA / parameterized)
- [ ] 401 never leaks via `WWW-Authenticate` header (mock-stage check)

### Database ✅

- [ ] `users` table has 13 fields per spec
- [ ] `email` UNIQUE constraint + `(LOWER(email))` index
- [ ] `status` CHECK constraint for 4 valid values
- [ ] `(status) WHERE status != 'deleted'` partial index
- [ ] `rate_limit_events` table exists with `(bucket_key, occurred_at DESC)` index
- [ ] Flyway migration V1__create_users.sql runs cleanly on empty DB
- [ ] 30-day cleanup job is scheduled and tested

### Observability ✅

- [ ] Every endpoint emits Prometheus metrics: request count, latency (p50/p95/p99), error rate by status code
- [ ] Structured logs include traceId in MDC
- [ ] 4xx/5xx error rate alert configured (threshold TBD with ops)
- [ ] Rate limit trigger count metric exposed for tuning
- [ ] Mail send failure rate metric exposed

### Testing ✅

- [ ] Unit tests for each service class > 80% line coverage
- [ ] Integration tests (`@SpringBootTest`) cover all 4 endpoints' happy path
- [ ] Integration tests cover all error branches per spec Scenarios
- [ ] Anti-enumeration byte-identical tests pass for 3 scenarios × 2 endpoints = 6 assertions
- [ ] Rate limit tests use Testcontainers Redis to verify sliding window behavior under 1000 concurrent requests
- [ ] Contract tests (optional, via OpenAPI or Pact) align with frontend types in `types/auth.ts`
- [ ] End-to-end manual verification via curl / Postman covers full registration → verification → login flow

### OpenSpec ✅

- [ ] `openspec validate real-auth-backend --strict` passes
- [ ] After backend implementation, frontend migration PR switches `lib/api/auth.ts` to real backend
- [ ] `openspec archive real-auth-backend --yes` after frontend migration PR is merged

---

**版本**: 1.0.0 (Draft)
**最后更新**: 2026-08-25
**关联能力**: [auth-module v1.1.0 (mock 前端)](../../archive/2026-08-25-auth-module/specs/auth-module/spec.md)
**后续变更**: auth-frontend-prod / auth-refresh-token / auth-logout-blacklist / auth-resend-code / auth-password-recovery / auth-i18n / auth-mfa / auth-admin-console
**ADR 待办**: 008 (后端栈选型)/ 009 (JWT secret + 轮转)/ 010 (限流算法)