# Proposal: integrate-openapi（OpenAPI 集成 + 前端类型化 client）

> **Change**: integrate-openapi  
> **Version**: 1.0.0  
> **Last Updated**: 2026-08-27  
> **Priority**: P1  
> **Workload**: ~0.5 人天（springdoc 已落地，剩 client 生成 + 验证）  
> **Related**: design.md / tasks.md / [specs/integrate-openapi/spec.md](specs/integrate-openapi/spec.md)  
> **上游**: 已归档 [real-auth-backend](../archive/2026-08-27-real-auth-backend/)（后端 4 端点契约）  
> **下游**:
- 业务模块 ≥2 个时可直接复用 `/v3/api-docs` 自动生成 client（不再手写 types/）

---

## Why

当前 wanderchina 后端有 4 个公开 auth 端点（`/api/auth/{register,verify-email,login,me}`），但**完全无 API 文档**。前端联调靠 `types/auth.ts` 手写类型 + 注释，且类型与后端 DTO 存在漂移风险：

1. **文档缺口**：新加端点时，前端需要看 controller 源码或 Javadoc 才能知道字段语义
2. **类型漂移**：DTO 改字段（如 `UserVO` 加 `lastLoginAt`），要手动同步 `types/auth.ts`；忘了同步 → 运行时坑
3. **联调效率**：新人 onboarding 要在 IDE 里读 DTO 文件，不能用 Swagger UI 试调
4. **OpenSpec 已多次声明「可选」但从未实施**：`real-auth-backend/tasks.md:213` 标记 OpenAPI 为「可选契约测试」，`adr/008-backend-stack.md` 把它列为栈选型考量因素

**为何拆分为独立 change**：

- 这是**基础设施级**变更，独立于业务模块演进
- springdoc-openapi 自动从 `@RestController` + DTO 推导 spec，零代码侵入（仅注解）
- 前端 client 生成可分两步走：本期只**生成类型**（`types/api.d.ts` 作类型参考），**不改 `lib/api/*` 行为**——避免影响当前真实后端联调流程

---

## What Changes

| 动作 | 路径 | 说明 |
|---|---|---|
| **修改** | `backend/pom.xml` | 加 `springdoc-openapi-starter-webmvc-ui:2.2.0`（兼容 Spring Boot 3.2.5；2.3.0 要求 Spring Boot 3.3.x） |
| **新建** | `backend/src/main/java/com/wanderchina/auth/config/OpenApiConfig.java` | `@Configuration` 提供 `OpenAPI` bean（title/version/description/license） |
| **修改** | `backend/src/main/java/com/wanderchina/auth/web/AuthController.java` | 类级 `@Tag` + 3 个 `@Operation` |
| **修改** | `backend/src/main/java/com/wanderchina/auth/web/MeController.java` | 类级 `@Tag` + `@Operation` |
| **修改** | `backend/src/main/java/com/wanderchina/auth/security/SecurityConfig.java` | `permitAll` 列表加 `/v3/api-docs`、`/swagger-ui/**` |
| **修改** | `package.json` | 加 `openapi-typescript` devDependency + `generate:api` npm script |
| **新建** | `types/api.d.ts` | 从 `/v3/api-docs` 生成的 OpenAPI 3 类型（git tracked） |
| **不修改** | `lib/api/auth.ts` / `lib/api/homepage.ts` | 现有实现零改动；`types/api.d.ts` 作为类型参考，未来重构时逐步迁移 |

> **本 change 范围**：后端 OpenAPI 暴露 + 前端类型生成。**不改**前端 API 调用代码（保留现有 httpOnly cookie 模式 + `X-Trace-Id` header + 401 byte-identical 行为）。

---

## Capabilities

### New Capabilities

| ID | Capability | 包含 |
|----|-----------|------|
| `openapi-spec-exposure` | OpenAPI 3 spec 自动产出 | `/v3/api-docs` JSON + `/v3/api-docs.yaml` YAML + `/swagger-ui/index.html` UI |
| `openapi-metadata` | API 元信息 bean | title=WanderChina Auth API / version=0.1.0 / description 指向 OpenSpec proposal |
| `openapi-controller-tagging` | Controller 注解标记 | `AuthController` / `MeController` 加 `@Tag` + `@Operation`（springdoc 自动推导 DTO schema） |
| `openapi-security-allowlist` | SecurityConfig 放行 | swagger 路径显式列入 `permitAll` 列表（与 actuator 保持一致风格） |
| `openapi-frontend-types` | 前端类型生成 | `openapi-typescript` 跑 `generate:api` → 输出 `types/api.d.ts`（git tracked） |

### Modified Capabilities

无（不影响 `auth-module` / `real-auth-backend` 等已有 capability；后端 DTO 字段不变，前端 `types/auth.ts` 不变）

### Out of Scope（本 change 不包含）

- 前端 client 调用代码迁移到 `types/api.d.ts`（后续 [frontend-openapi-client-migration](../..)）—— 本期只产出类型，不动 `lib/api/*`
- 后端其他模块（homepage / explore）的 controller 注解—— 本期仅 auth 模块
- prod profile 屏蔽 Swagger UI（后续 [swagger-ui-prod-hardening](../..)）—— 加 1 行 yaml 即可，部署前再做
- 把 `/v3/api-docs` 暴露给公网（默认仅 dev/staging 开放，prod 通过 K8s Ingress 路径白名单控制）

---

## Impact

**新增后端文件**：

```
backend/src/main/java/com/wanderchina/auth/config/
└── OpenApiConfig.java        # @Configuration + OpenAPI bean
```

**修改后端文件**（共 4 个）：

| 路径 | 改动 |
|---|---|
| `backend/pom.xml` | 加 `springdoc-openapi-starter-webmvc-ui:2.3.0` |
| `backend/src/main/java/.../web/AuthController.java` | 类级 `@Tag` + 3 个 `@Operation` |
| `backend/src/main/java/.../web/MeController.java` | 类级 `@Tag` + `@Operation` |
| `backend/src/main/java/.../security/SecurityConfig.java` | `permitAll` 列表加 swagger 路径 |

**新增前端文件**：

```
types/
└── api.d.ts                 # openapi-typescript 自动生成（git tracked）
```

**修改前端文件**：

| 路径 | 改动 |
|---|---|
| `package.json` | devDependency 加 `openapi-typescript:^7.4.0`；scripts 加 `"generate:api": "openapi-typescript http://localhost:8080/v3/api-docs -o types/api.d.ts"` |

**依赖关系**：
- `openapi-spec-exposure` → 依赖后端可启动 + Postgres + Redis 已运行
- `openapi-frontend-types` → 依赖 `openapi-spec-exposure`（先有 spec 才能生成类型）

**团队影响**：
- 新人 onboarding 可直接看 Swagger UI（`http://localhost:8080/swagger-ui/index.html`）理解 4 个端点契约
- 后续 DTO 字段变更需跑 `npm run generate:api` 刷新 `types/api.d.ts`（CI 可加 lint 提示 staleness）
- 后端 PR review 关注点：DTO Bean Validation 注解完整（决定 spec 字段约束质量）

---

## 团队评审清单（Acceptance Criteria）

### 后端 OpenAPI 暴露 ✅

- [x] `pom.xml` 加 `springdoc-openapi-starter-webmvc-ui:2.2.0` 依赖（Spring Boot 3.2.x 配套；2.3.0 需 3.3.x）
- [x] 新建 `OpenApiConfig.java` 提供 `OpenAPI` bean（title/version/description/license）
- [x] `AuthController` 类级 `@Tag` + 3 个 `@Operation(summary=...)`
- [x] `MeController` 类级 `@Tag` + `@Operation(summary=...)`
- [x] `SecurityConfig` `permitAll` 列表加 `/v3/api-docs`、`/v3/api-docs.yaml`、`/swagger-ui.html`、`/swagger-ui/**`
- [x] `mvn clean compile` BUILD SUCCESS（依赖链含 springdoc 2.2.0 + swagger-core-jakarta 2.2.19）
- [x] Docker 启动 backend 容器，`curl http://localhost:8080/v3/api-docs` HTTP 200，body 含 `info.title="WanderChina Auth API"` + 4 个端点
- [x] `curl -I http://localhost:8080/swagger-ui/index.html` 返回 200
- [ ] `curl http://localhost:8080/v3/api-docs` 返回 JSON 含 4 个端点 + `info.title=WanderChina Auth API`
- [ ] 浏览器打开 `http://localhost:8080/swagger-ui/index.html` 可见交互 UI

### 前端类型生成 ✅

- [ ] `package.json` 加 `openapi-typescript` devDependency + `generate:api` script
- [ ] `npm run generate:api` 产出 `types/api.d.ts`（git tracked）
- [ ] `types/api.d.ts` 包含 `components.schemas` 完整覆盖后端 DTO（`ApiResult`、`AuthData`、`UserVO`、`RegisterRequest`、`VerifyEmailRequest`、`LoginRequest`、`UserStatus`）
- [ ] `types/api.d.ts` 包含 `paths` 覆盖 4 个端点（`/api/auth/{register,verify-email,login,me}`）
- [ ] 现有 `lib/api/auth.ts` / `types/auth.ts` 零修改（兼容性确认）

### 端到端验证 ✅

- [ ] `npm run dev` 启动前端 → `/register` 流程与改动前完全一致（cookie 写入 + traceId 传播未破坏）
- [ ] DTO 字段变更后跑 `generate:api`，`types/api.d.ts` 同步刷新
- [ ] OpenSpec 4 件套完整（`openspec status --change integrate-openapi` 显示 `4/4 artifacts complete`）

### 部署 ✅

- [ ] 当前**仅** dev / staging 暴露 Swagger UI（默认 springdoc 配置）
- [ ] prod 部署前加 `springdoc.swagger-ui.enabled: false` 到 prod profile（[swagger-ui-prod-hardening](../..)）

---

**版本**: 1.0.0  
**最后更新**: 2026-08-27  
**关联**: 已归档 `real-auth-backend`（4 端点契约源）→ 本 change（OpenAPI 暴露 + 客户端类型）→ 后续 `frontend-openapi-client-migration`（按需迁移 `lib/api/*`）