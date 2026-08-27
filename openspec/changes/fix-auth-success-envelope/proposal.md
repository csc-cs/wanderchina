# Proposal: fix-auth-success-envelope

## Why

[openspec/specs/real-auth-backend/spec.md:269-284](../specs/real-auth-backend/spec.md) §Requirement: ApiResult Unified Response Envelope 明确要求 **all 4 endpoints** (success AND error) 都要返回 `{ code, message, data, traceId }` 信封形状。

实测当前实现违反此 spec：
- `POST /api/auth/register` 200 → `{"user": ...}` 裸 `AuthData`
- `POST /api/auth/verify-email` 200 → 裸 `AuthData`
- `POST /api/auth/login` 200 → 裸 `AuthData`（cookie 仍正确设置）
- `GET /api/auth/me` 200 → 裸 `AuthData`
- 错误路径（400/401/403/410/423/429）→ **已正确** 返回 envelope（来自 `GlobalExceptionHandler`）

**前端影响**：[`lib/api/auth.ts:54-62`](../../lib/api/auth.ts#L54-L62) `parseResponse` 与 [`app/login/page.tsx:59-61`](../../app/login/page.tsx#L59-L61) `signIn(res.body.data.user)` 都按 envelope 写——拿到裸 AuthData 时 `res.body.data === undefined`，**前端 register/login 流程静默失败**（HTTP 200 但 user 未 set）。

这不是新设计——是把已经写好的 spec 实现补完。最小改动范围：4 个 controller 方法各加一行 `return ApiResult.ok(...)`。

## What Changes

- **`AuthController.java`**：`register` / `verifyEmail` / `login` 三个方法把 `return data;` 改成 `return ApiResult.ok(data, traceId);`
- **`MeController.java`**：`me()` 把 `return data;` 改成 `return ApiResult.ok(data, traceId);`
- **两个 controller 的 `currentTraceId()` helper**：MDC 缺失时 fallback 到 `UUID.randomUUID().toString()`（仿 [`GlobalExceptionHandler.java:129-132`](../../backend/src/main/java/com/wanderchina/auth/exception/GlobalExceptionHandler.java#L129-L132)），保证 envelope `traceId` 永不空

## Capabilities

- (none — 这是现有 capability `real-auth-backend` 的实现修正，不引入新 capability)

## Impact

- **后端**：2 个文件、6 行改动（4 return + 2 helper 各加 1 行 fallback）
- **前端**：零修改——6 个调用点全是 envelope 期望（lib/api/auth.ts:159、app/login/page.tsx:59-61、AuthProvider.tsx:65 都已写 `res.body.data.user`），修改后从"静默 null"变成"实际生效"
- **OpenAPI spec**：`AuthController`/`MeController` 方法返回类型从 `AuthData` → `ApiResult<AuthData>`，springdoc 自动把 200 响应 schema 改成 envelope（paths/operations 自更新，无需手动维护）
- **Cookie / TraceId**：零影响——`cookieWriter.writeAuthCookie()` 在 return 之前调用；`X-Trace-Id` 由 `TraceIdFilter` 设入 MDC，与 controller 无关
- **错误路径**：零影响——已经正确返回 envelope
- **性能**：零影响——仅多一次 record 构造（`ApiResult.ok` 是 factory method）

## Acceptance Criteria

- `POST /api/auth/register` 200 返回 `{code:200, message:"OK", data:{user:{...}}, traceId:"<uuid>"}`
- `POST /api/auth/verify-email` 200 返回 envelope
- `POST /api/auth/login` 200 返回 envelope + `Set-Cookie` header 不变
- `GET /api/auth/me` 200 返回 envelope（带 cookie 时）
- 错误路径 envelope 形状不变（400/401/403/410/423/429）
- `X-Trace-Id: <client-uuid>` 头在所有 success 响应 body 的 `traceId` 字段回显（修复 §TraceId Round-Trip Scenario）
- springdoc `/v3/api-docs` 中 4 端点 200 响应 schema 自动变成 `ApiResult<AuthData>` envelope

---

**版本**: 1.0.0
**最后更新**: 2026-08-27
**关联**: [design.md](design.md) / [tasks.md](tasks.md) / [specs/fix-auth-success-envelope/spec.md](specs/fix-auth-success-envelope/spec.md) / 已应用 [real-auth-backend spec § ApiResult Unified Response Envelope](../specs/real-auth-backend/spec.md)