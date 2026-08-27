# Design: fix-auth-success-envelope

> **Change**: fix-auth-success-envelope
> **Version**: 1.0.0
> **Last Updated**: 2026-08-27
> **Related**: [proposal.md](proposal.md) / [tasks.md](tasks.md) / [specs/fix-auth-success-envelope/spec.md](specs/fix-auth-success-envelope/spec.md)

---

## Context

后端 `GlobalExceptionHandler` 6 个 handler 全部 `ResponseEntity<ApiResult<Object>>`，错误路径已统一 envelope。但 4 个 success 路径（`register` / `verifyEmail` / `login` / `me`）方法签名返回 `AuthData`，Spring 直接序列化为裸 `{user:...}`。

违反 [real-auth-backend spec §Requirement: ApiResult Unified Response Envelope](../specs/real-auth-backend/spec.md) 的 Scenario: All Responses Carry ApiResult Envelope。

**核心约束**：
- 0 个新文件
- 0 个新依赖
- 不破坏 httpOnly cookie 设置时机（[AuthController.java:98](../../backend/src/main/java/com/wanderchina/auth/web/AuthController.java#L98)）
- 不破坏错误路径
- 不修改任何前端代码

## Goals / Non-Goals

**Goals:**

- 4 个 success 路径返回 `ApiResult<AuthData>` envelope
- `traceId` 在 success 响应 body 里存在且与 request 的 `X-Trace-Id` 一致（spec §TraceId Round-Trip Scenario）
- `currentTraceId()` MDC 缺失时 fallback 到 UUID（防御性）
- springdoc `/v3/api-docs` 自动反映新响应 schema

**Non-Goals:**

- 不引入新 spec capability（这是 real-auth-backend 实现修正）
- 不修改前端任何文件（6 个调用点已经是 envelope 期望，**修后立即生效**）
- 不改 HTTP status code 语义（success 仍 200，错误路径不动）
- 不动 `cookieWriter.writeAuthCookie()` 调用时机
- 不动 `lib/data/auth.ts`（已是 deprecated mock，0 个 import）
- 不加 e2e 测试（项目 auth 端点 0 个 e2e 测试覆盖）

## Decisions

### Decision 1: Controller 方法签名返回 `ApiResult<AuthData>` 而不是 `ResponseEntity<ApiResult<AuthData>>`

**Context**: 错误路径用 `ResponseEntity<ApiResult<Object>>`（需要 `ResponseEntity.status(...)`），success 路径只需要 200 + envelope body。

**Decision**: success 路径直接返回 `ApiResult<AuthData>`，Spring 自动设 HTTP 200 + JSON 序列化 envelope。

**Rationale**:
- HTTP 200 是 default；不需要 `ResponseEntity.status(HttpStatus.OK)` 这种冗余
- 与 `GlobalExceptionHandler` 错误路径形成清晰分工：成功 → `ApiResult`，错误 → `ResponseEntity<ApiResult>`
- 构造最简单：`return ApiResult.ok(data, traceId);`

**Alternatives Considered**:
- 全部用 `ResponseEntity<ApiResult<AuthData>>` → **拒绝**（成功路径冗余，无业务价值）
- 引入 AOP 拦截器自动 wrap → **拒绝**（over-engineer；YAGNI；与 springdoc 集成复杂度上升）

### Decision 2: `currentTraceId()` 加 UUID fallback，仿 `GlobalExceptionHandler`

**Context**: 当前 `currentTraceId()` 是 `MDC.get("traceId") == null ? "" : t`——若 MDC 缺失返回 `""`，导致 envelope `traceId=""`。

**Decision**: MDC 缺失时 fallback `UUID.randomUUID().toString()`，与 [`GlobalExceptionHandler.java:129-132`](../../backend/src/main/java/com/wanderchina/auth/exception/GlobalExceptionHandler.java#L129-L132) 一致。

**Rationale**:
- 防御性：理论上 `TraceIdFilter` 应当总是填充 MDC，但万一 filter 没生效（e.g. 单元测试调用、未来中间件改造），`ApiResult.traceId` 永远是合法 UUID
- spec § ApiResult Envelope Scenario 要求 `traceId` "MUST be present"——空串违反

**Alternatives Considered**:
- 抛出 `IllegalStateException` 让 500 → **拒绝**（不该因 traceId 缺失让 success 失败）
- 返回 null 让 Jackson 序列化时省略 → **拒绝**（违反 `ApiResult` 的 `String traceId` 非空约束，且 spec 要求 always present）

### Decision 3: 不写 e2e / 单元测试

**Context**: 当前项目 `tests/**` 0 个引用 `/api/auth/*`——auth 模块 e2e 测试套件尚未建立。

**Decision**: 本 change 不引入测试。

**Rationale**:
- **ponytail**：YAGNI——目前没有任何 auth e2e 测试，加 1 个反而不一致
- 验证靠 live `curl` + `docker compose logs`，见 tasks.md 5.1-5.4
- 真正建立 auth e2e 测试套件是独立 change（应优先建立 `tests/e2e/auth-flow.spec.ts` 覆盖 4 端点 happy path + 6 错误码——不在本 change scope）

**Alternatives Considered**:
- 加 1 个 e2e 测试验证 envelope → **拒绝**（孤立测试不如跟后续 e2e 套件一起加）
- 加 `AuthController` 单元测试 mock service → **拒绝**（Java 项目目前 0 个单元测试，加 1 个会引出整套 JUnit + Mockito 配置）

### Decision 4: 不动 OpenSpec change 流程——直接修 controller

**Context**: 当前 OpenSpec 工作流用 proposal/tasks/design/specs 4 件套（项目惯例）。修 controller 不需要先立新 capability，因为这不是"引入新行为"而是"实现 spec 已经写过的行为"。

**Decision**: 本 change 用 OpenSpec 流程（proposal + tasks + design + 局部 spec 增量），但**不新增 global capability**——这是对现有 `real-auth-backend` capability 的实现补漏。

**Rationale**:
- spec 早就写好了，只是实现漏了——这是实现侧修正，不是契约变更
- 用 change 流程记录决策 + 影响分析，便于未来 code review 看到 rationale
- apply 后 spec 不需要改动（real-auth-backend spec 已经包含正确要求）

**Alternatives Considered**:
- 直接 commit 不走 OpenSpec → **拒绝**（项目惯例违反；未来 reviewer 看不到 context）
- 新建独立 capability `envelope-on-success` → **拒绝**（这是实现 bug 修复，不是新契约）

## Risks / Trade-offs

| Risk | Impact | Mitigation |
|---|---|---|
| 修改后 Spring 序列化 envelope 出错 | 400 错误路径已有先例，可信 | tasks.md 5.3 强制 curl 4 端点验证 |
| `currentTraceId()` UUID fallback 让客户端看不到自己的 X-Trace-Id | 仅在 MDC 缺失时；正常请求不受影响 | tasks.md 5.3 验证 client `X-Trace-Id` round-trip |
| springdoc 把 200 schema 推导成错误形状（generic 失效） | 低——springdoc 从 controller return type 直接推导 | tasks.md 5.4 强制 `/v3/api-docs` 200 响应检查 |
| `ApiResult.ok` 的 generic type 在 record 推导时丢失 | 无——Java record 完整保留 generic | 已验证 `ApiResult<T>.ok(data, traceId)` 调用形式 |
| `lib/api/auth.ts` `parsed.data` 类型是 `T | null` 与真 envelope 兼容 | 兼容——`data` 可以是 `{user:...}` 或 `null`，前端代码 `if (r.body.data)` 判断即可 | 无需修前端 |

## 与跨单元决策的对接

| 跨单元决策（继承自 real-auth-backend） | 本 change 落地方式 |
|---|---|
| ApiResult 信封对所有响应生效 | 4 controller 方法改 return |
| `code` 等于 HTTP status（200/400/401/403/410/423/429） | success 路径 `ApiResult.ok` 内置 `code=200`；错误路径不动 |
| `traceId` 必须在 body + server logs | `currentTraceId()` fallback 保证 envelope 永远有 traceId |
| `X-Trace-Id` 头 round-trip | `currentTraceId()` 读 MDC，MDC 由 `TraceIdFilter` 从 header 填充 |
| httpOnly cookie 设置时机不变 | `cookieWriter.writeAuthCookie()` 在 `return` 前调用 |

---

**版本**: 1.0.0
**最后更新**: 2026-08-27
**关联**: [proposal.md](proposal.md) / [tasks.md](tasks.md) / [specs/fix-auth-success-envelope/spec.md](specs/fix-auth-success-envelope/spec.md) / [real-auth-backend spec](../specs/real-auth-backend/spec.md)