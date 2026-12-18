# Design: integrate-openapi（OpenAPI 集成单元内设计决策）

> **Change**: integrate-openapi  
> **Version**: 1.0.0  
> **Last Updated**: 2026-08-27  
> **Related**: proposal.md / tasks.md / specs/integrate-openapi/spec.md

---

## Context

- 本 change 是给已归档 [real-auth-backend](../archive/2026-08-27-real-auth-backend/) 4 端点补 OpenAPI 暴露 + 前端类型生成
- **不修改**后端 controller / DTO 行为，**不修改**前端 `lib/api/*` 调用代码
- 核心目标：让 spec 自动从代码派生（不维护两份真相），让前端能用 `types/api.d.ts` 作为类型参考

## Goals / Non-Goals

**Goals:**

- 后端自动暴露 `/v3/api-docs` JSON + `/v3/api-docs.yaml` YAML + `/swagger-ui/index.html` UI
- DTO 字段（含 Bean Validation 约束）自动推导为 OpenAPI schema
- 前端跑一行 npm script 产出 `types/api.d.ts`（git tracked）
- 现有行为零变更（cookie auth / 401 byte-identical / `X-Trace-Id` 传播）

**Non-Goals:**

- 不替换现有 `lib/api/auth.ts` 的 `fetch` 调用（保留 cookie + traceId 逻辑）
- 不生成运行时 client SDK（仅生成类型，不生成调用代码）
- 不暴露其他模块的 controller（本期仅 auth 模块）
- 不配 prod profile 关闭（部署前另起 change）

## Decisions

### Decision 1: 用 springdoc-openapi-starter-webmvc-ui，不手写 openapi.yaml

**Context**: OpenAPI 规范可手写（`openapi.yaml` 静态文件），也可自动派生（springdoc 从 `@RestController` + DTO 扫）。

**Decision**: 用 springdoc-openapi-starter-webmvc-ui 2.2.0（与 Spring Boot 3.2.x 配套；2.3.0 要求 Spring Boot 3.3.x，运行时 `OpenApiAutoConfiguration` 不会注册 controller，`/v3/api-docs` 抛 NoResourceFoundException → 500）。

**Rationale**:

- 一份代码即一份规范，不存在漂移风险
- Java record + Bean Validation 注解自动推导 schema（包括 `@Email` / `@Size(min=6,max=6)` / `@Pattern("\\d{6}")` 等）
- 自动从 JavaDoc 读字段描述（`RegisterRequest.java:8-20` 等已写好）
- 0 个新业务文件（仅 1 个 `OpenApiConfig.java` + 注解）

**Alternatives Considered**:

- 手写 `openapi.yaml` → **拒绝**（维护两份真相是反模式；手写 4 端点 + DTO ≈ 100+ 行 YAML）
- swagger-spring-boot-starter → **拒绝**（旧项目，已被 springdoc-openapi 取代）

### Decision 2: DTO 不加 `@Schema` 注解，让 springdoc 自动推导

**Context**: springdoc 支持用 `@Schema(description, example)` 给字段加元数据。

**Decision**: DTO 不加 `@Schema`，依赖 springdoc 从 Bean Validation 注解 + Java record 字段名推导。

**Rationale**:

- DTO 已用 JavaDoc 写好字段说明（`RegisterRequest.java:8-20`、`ApiResult.java:5-23` 等），springdoc 自动读取
- 加 `@Schema` 是重复劳动；YAGNI
- 例外：`ApiResult<T>.data` 的 generic `T` 不被完全解析——`AuthData` 类型客户端可读性差，但不影响手动使用；日后若 client 生成需精确类型再加

**Alternatives Considered**:

- 给每个字段加 `@Schema(description = "...")` → **拒绝**（与 JavaDoc 重复；review 噪声）

### Decision 3: 前端用 `openapi-typescript` 而非 `openapi-generator` / `orval`

**Context**: OpenAPI → TS 有 4 个主流工具：openapi-typescript（仅 type）、openapi-generator（client + type）、orval（client + type）、swagger-typescript-api。

**Decision**: 用 `openapi-typescript` 7.x（仅产类型，不产调用代码）。

**Rationale**:

- 本期目标只是「类型参考」，不需要 client SDK
- 现有 `lib/api/auth.ts` 已实现完整 `fetch` 封装（httpOnly cookie + traceId header + 401 byte-identical 处理），迁移到生成的 client 是**额外工作**，应独立 change
- `openapi-typescript` 体积小（零运行时依赖）、输出简洁（一个 `types/api.d.ts` 文件）

**Alternatives Considered**:

- `openapi-generator` → **拒绝**（生成完整 client，本期不需要）
- `orval` → **拒绝**（同上，且配置复杂度更高）
- `swagger-typescript-api` → **拒绝**（openapi-typescript 是社区事实标准）

### Decision 4: `types/api.d.ts` git tracked，不在 `.gitignore`

**Context**: 自动生成的产物可选择 commit 或 gitignore + 按需生成。

**Decision**: `types/api.d.ts` **git tracked**。

**Rationale**:

- PR review 可看到 spec 变化（DTO 改字段，diff 立刻可见）
- 避免新人 onboarding 还要先跑 `generate:api`
- CI 不需要再起后端跑生成脚本（更快）
- 文件不大（4 端点 + 7 DTO 约 200-400 行 TS）

**Alternatives Considered**:

- `.gitignore` 忽略 + `prebuild` 跑 → **拒绝**（新人 onboarding 摩擦；CI 复杂度增加）

### Decision 5: `generate:api` 指向本地后端，不引入环境变量

**Context**: `npm run generate:api` 需要访问 `/v3/api-docs`，后端地址可能不同。

**Decision**: 硬编码 `http://localhost:8080/v3/api-docs` 在 npm script。

**Rationale**:

- 项目 dev 流程统一用 `localhost:8080`（前端 `next.config.mjs` rewrite 也是这个地址）
- 团队成员环境一致；不需要 `.env` 配置摩擦
- 生产环境生成不常见——dev/staging 期间跑一次就够

**Alternatives Considered**:

- 用 `process.env.API_BASE` + cross-env → **拒绝**（YAGNI；当前唯一使用场景就是 dev 本地）

### Decision 6: SecurityConfig 用 `permitAll` 列表显式列出 swagger 路径

**Context**: 当前 `SecurityConfig` 是 `.anyRequest().permitAll()`，技术上 swagger 路径已放行。

**Decision**: 在 `permitAll` 列表**显式**加 `/v3/api-docs`、`/v3/api-docs.yaml`、`/swagger-ui.html`、`/swagger-ui/**`。

**Rationale**:

- 与 `actuator/health` 等其他显式放行路径风格一致（注释说明用途）
- 便于日后加 `prod` profile 时精准关闭（不用 `.anyRequest().denyAll()` 配合白名单的复杂配置）
- 代码 review 时一眼看出 swagger 是「故意暴露」

**Alternatives Considered**:

- 依赖 `.anyRequest().permitAll()` 兜底 → **拒绝**（意图不显式；future-proof 性差）

## Risks / Trade-offs

| Risk | Impact | Mitigation |
|---|---|---|
| springdoc 2.2.0 与未来 Spring Boot 升级不兼容 | 升 Boot 3.3.x 时需同步升 springdoc ≥ 2.3.0 | 锁定版本到 `<springdoc.version>` property（待加）；当前固定 2.2.0 |
| prod 环境意外暴露 Swagger UI | 暴露内部端点细节 | 部署前加 `swagger-ui-prod-hardening` change |
| `ApiResult<T>` 的 generic T 解析不完整 | client 生成时类型精度低 | 本期不影响手动使用；client 迁移时若需再细化 |
| `types/api.d.ts` 与后端 DTO 漂移 | CI 编译过但运行时缺字段 | 加 CI lint 提示 staleness（`generate:api --check` 模式，**后续**） |
| `npm run generate:api` 需后端运行 | 离线环境跑不通 | 脚本加 fallback 从 `backend/src/main/resources/static/openapi.json` 读（**后续**，当前 4 端点不必） |

## 与跨单元决策的对接

| 跨单元决策（继承自 real-auth-backend） | 本 change 落地方式 |
|---|---|
| 4 端点契约（spec §R1-R4） | springdoc 自动从 controller + DTO 派生 OpenAPI spec |
| `ApiResult<T>` 统一响应壳 | springdoc 自动记录为 envelope schema；`data` 字段为 nullable（来自 `@JsonInclude(ALWAYS)`） |
| 6 种 HTTP 状态码语义（200/400/401/403/410/423/429） | springdoc 自动从 `@RestControllerAdvice` 的 `@ResponseStatus` 派生 |
| httpOnly cookie + `X-Trace-Id` header | 不在 OpenAPI spec 中显式建模（spec 是契约文档，运行时安全机制是另一层） |
| 401 byte-identical anti-enumeration | springdoc 自动记录 401 响应 schema（与 200 同 envelope，仅 code/message 不同） |

---

**版本**: 1.0.0  
**最后更新**: 2026-08-27  
**关联**: `proposal.md` / `tasks.md` / `specs/integrate-openapi/spec.md` / 已归档 `real-auth-backend`