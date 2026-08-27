# fix-auth-success-envelope Specification (Change-Level)

## Purpose

本 change-level spec 是给已应用 [real-auth-backend spec §Requirement: ApiResult Unified Response Envelope](../../../../specs/real-auth-backend/spec.md) 补上后端 success 路径实现缺口。real-auth-backend spec 已经要求所有 4 端点响应（包括 success）都包 ApiResult 信封，但后端 controller 4 个 success 方法签名返回 `AuthData`，导致裸 `{user:...}` 序列化为 response body。本 change 不引入新 capability，是把现有 spec 落实。

**核心交付**:
1. `AuthController` 3 个 success 方法返回 `ApiResult<AuthData>` envelope
2. `MeController` 1 个 success 方法返回 `ApiResult<AuthData>` envelope
3. 两个 controller 的 `currentTraceId()` MDC 缺失时 fallback `UUID.randomUUID().toString()`（仿 GlobalExceptionHandler）
4. `X-Trace-Id` 客户端 header 在 success 响应 body `traceId` 字段回显（实现 §TraceId Round-Trip Scenario）
5. springdoc `/v3/api-docs` 自动把 4 端点 200 响应 schema 推导为 envelope

**Out of Scope**:
- 前端代码改动（已存在 6 个 envelope 期望的调用点；fix 后自动生效）
- `lib/data/auth.ts`（已 deprecated，0 import）
- 错误路径（已正确返回 envelope）
- e2e / 单元测试（项目 0 个 auth 测试覆盖，建立测试套件是独立 change）
- Cookie / TraceId 机制（已实现，本 change 不动）

---

## Requirements

### Requirement: Success Responses Wrap In ApiResult Envelope

The system MUST return `ApiResult<AuthData>` envelope for all 4 auth endpoints on success (HTTP 200), matching the [real-auth-backend spec §Requirement: ApiResult Unified Response Envelope](../../../../specs/real-auth-backend/spec.md).

#### Scenario: Register Success Returns Envelope

- **WHEN** the client sends `POST /api/auth/register` with valid email + password AND the user is created
- **THEN** the HTTP status is `200`
- **AND** the response body has shape `{ code: 200, message: "OK", data: { user: UserVO }, traceId: string }`
- **AND** `code === 200`
- **AND** `message === "OK"`
- **AND** `data.user` is a valid UserVO
- **AND** `traceId` is a non-empty UUID string (or the client's `X-Trace-Id` if provided)

#### Scenario: Verify-Email Success Returns Envelope

- **WHEN** the client sends `POST /api/auth/verify-email` with correct 6-digit code
- **THEN** the HTTP status is `200`
- **AND** the response body is `{ code: 200, message: "OK", data: { user: UserVO }, traceId: string }`
- **AND** `data.user.status === 'active'`

#### Scenario: Login Success Returns Envelope

- **WHEN** the client sends `POST /api/auth/login` with correct credentials for an active user
- **THEN** the HTTP status is `200`
- **AND** the response body is `{ code: 200, message: "OK", data: { user: UserVO }, traceId: string }`
- **AND** the `Set-Cookie: accessToken=<jwt>; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=900` header is present (unchanged from existing behavior)

#### Scenario: Me Success Returns Envelope

- **WHEN** the client sends `GET /api/auth/me` with a valid `accessToken` cookie AND the corresponding user exists with `status !== 'deleted'`
- **THEN** the HTTP status is `200`
- **AND** the response body is `{ code: 200, message: "OK", data: { user: UserVO }, traceId: string }`

### Requirement: TraceId Round-Trip On Success

The system MUST propagate the client's `X-Trace-Id` header into the `traceId` field of the success response body.

#### Scenario: Client X-Trace-Id Reflected In Success Body

- **WHEN** the client sends any auth request with header `X-Trace-Id: <some-uuid>`
- **THEN** the success response (or error response) body's `traceId` field equals `<some-uuid>`

#### Scenario: No Client Header → Server-Generated UUID

- **WHEN** the client sends an auth request WITHOUT the `X-Trace-Id` header
- **THEN** the response body's `traceId` field is a valid UUID v4 string (NOT empty string, NOT null)

### Requirement: Frontend Receives Real AuthData On Success

前端 MUST  在 success 响应里拿到 `data.user`（不再静默收到 `undefined`）。

#### Scenario: Me User Helper Returns Non-Null User

- **WHEN** the browser loads any page using `AuthProvider` AND the `accessToken` cookie is valid AND the backend `/api/auth/me` returns 200
- **THEN** `useAuth().user` is a valid UserVO within 1 hydration cycle
- **AND** `useAuth().isAuthenticated === true`

#### Scenario: Login SignIn Receives Real User

- **WHEN** the user submits valid credentials at `/login`
- **THEN** `signIn(res.body.data.user)` is called with a real UserVO (id, email, status, etc.)
- **AND** `localStorage["wanderchina.auth.user"]` is set to the JSON of that UserVO

---

**版本**: 1.0.0
**最后更新**: 2026-08-27
**关联**: 已应用 capability [real-auth-backend spec](../../../../specs/real-auth-backend/spec.md) §Requirement: ApiResult Unified Response Envelope
**适用代码**: `backend/src/main/java/com/wanderchina/auth/web/AuthController.java`、`backend/src/main/java/com/wanderchina/auth/web/MeController.java`