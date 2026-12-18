# Proposal: conventions-extraction（编码约定抽取 + BaseEntity 抽象）

> **Change**: conventions-extraction  
> **Version**: 1.0.0  
> **Last Updated**: 2026-09-01  
> **Priority**: P1  
> **Workload**: ~0.1 人天（文档+ Java 抽象类，无新业务）  
> **Related**: design.md / tasks.md / [specs/conventions-extraction/spec.md](specs/conventions-extraction/spec.md)

---

## Why

wanderchina 仓库当前没有任何**项目级编码规则文档**，但 `auth` 模块已落地大量隐含模式（`ApiResult<T>` 响应壳、`@PrePersist/@PreUpdate` 时间戳管理、`@JsonIgnore` 防御、`GlobalExceptionHandler` 统一异常映射、Tailwind brand token、React Context + httpOnly cookie 等）。直接进入第二个业务模块（行程 / 景点 / 社区）开发时：

1. **新 Entity 会重复实现 5 个公共字段**（id + createdAt + updatedAt + deletedAt + version），每个 Entity 都内联 `@PrePersist`/`@PreUpdate` 钩子，违反 DRY
2. **新模块响应格式会偏离 `ApiResult<T>` envelope**——前端调用代码假设 envelope shape，遗漏时前端需手动适配
3. **新模块错误码语义不统一**——`GlobalExceptionHandler` 已建立 200/400/401/403/410/423/429 映射表，新模块可能发明新状态码或漏掉 `Retry-After` header
4. **前端组件库引入无门槛**——可能直接 `npm install @radix-ui/...` 但未评估与 Tailwind brand token 冲突
5. **Agent 写新模块没有"项目规则"参考**——只能 grep 现有代码反推，效率低 + 容易漏掉跨模块约定（如 401 byte-identical 防枚举）

## What Changes

| 动作 | 路径 | 说明 |
|---|---|---|
| **新建** | `openspec/conventions/backend-conventions.md` | 后端分层 / DTO / Entity / 异常 / 响应（基于 auth 模块归纳） |
| **新建** | `openspec/conventions/frontend-conventions.md` | 前端目录 / `'use client'` 边界 / 状态管理 / 后端调用 / 类型来源 |
| **新建** | `openspec/conventions/styling-conventions.md` | Tailwind brand token / 视觉模式 / 响应式 / UI 库引入门槛 |
| **新建** | `openspec/conventions/database-conventions.md` | BaseEntity 继承 / 字段命名 / 状态机 / 软删除 / Flyway 脚本 |
| **新建** | `openspec/conventions/api-conventions.md` | ApiResult envelope / 状态码 / 401 防枚举 / X-Trace-Id / OpenAPI 生成 |
| **新建** | `backend/src/main/java/com/wanderchina/common/domain/BaseEntity.java` | `@MappedSuperclass` + 公共字段（id + createdAt + updatedAt + deletedAt + version）+ `softDelete()` API |
| **不修改** | `backend/src/main/java/com/wanderchina/auth/domain/User.java` | User 当前内联公共字段（legacy）—— 单独 future change 处理迁移 |

## Capabilities

### New Capabilities

| ID | Capability | 包含 |
|----|-----------|------|
| `conventions-documentation` | 项目级编码规则 5 份 .md | backend / frontend / styling / database / api 各 1 份 |
| `base-entity-abstraction` | JPA BaseEntity 抽象类 | `MappedSuperclass` + 5 公共字段 + `@PrePersist/@PreUpdate` 钩子 + `softDelete()` |
| `base-entity-compiles` | BaseEntity 编译验证 | `mvn clean package -DskipTests` BUILD SUCCESS |

### Modified Capabilities

无（不影响 `auth-module` / `real-auth-backend` 等已有 capability；User.java 未动）

### Out of Scope（本 change 不包含）

- ❌ **迁移 User.java 继承 BaseEntity**（breaking change + 需验证 Flyway V1 兼容性 + 单独 future change）
- ❌ **JPA Auditing 自动配置**（`@EnableJpaAuditing` + `AuditingEntityListener`）—— BaseEntity 显式 `@PrePersist/@PreUpdate` 已足够，YAGNI
- ❌ **引入 shadcn/ui / MUI / Ant Design**（规则文件明确"引入需开新 change"作为门槛）
- ❌ **第二个业务模块（行程 / 景点）开发**——本 change 只为未来模块铺路

## Impact

**新增文件**（6 个）：

```
openspec/conventions/
├── backend-conventions.md          # 104 行
├── frontend-conventions.md         # 100 行
├── styling-conventions.md          # 72 行
├── database-conventions.md         # 118 行
└── api-conventions.md              # 110 行

backend/src/main/java/com/wanderchina/common/
└── domain/BaseEntity.java          # 94 行
```

**依赖关系**：

- `conventions-documentation` → 互不依赖，可并行写
- `base-entity-abstraction` → 依赖 `database-conventions.md`（声明继承模式）
- `base-entity-compiles` → 依赖 `base-entity-abstraction`

**团队影响**：

- Agent 写新业务模块前**先读** `openspec/conventions/` 5 份 .md
- 新 Entity 必须 `extends BaseEntity`，禁止内联公共字段
- 新 DTO 必须是 Java `record` + Bean Validation 注解
- 新 controller 必须返回 `ResponseEntity<ApiResult<T>>`
- 新增 HTTP 状态码必须开新 change（不在本 change 范围内）

---

## 团队评审清单（Acceptance Criteria）

### 文档 ✅

- [x] 5 份 .md 全部创建在 `openspec/conventions/`（每份 70-120 行）
- [x] 每条规则标注代码来源（`User.java:38-39`、`ApiResult.java:36` 等具体行号）
- [x] 明确说明"项目当前未使用 shadcn/ui"（纠正潜在误解）

### BaseEntity ✅

- [x] `BaseEntity.java` 创建在 `common/domain/` 包
- [x] `@MappedSuperclass` + 5 公共字段 + `@PrePersist/@PreUpdate` + `softDelete()`
- [x] 泛型 `<T extends BaseEntity<T>>` 让 `softDelete()` 返回子类类型（fluent API）
- [x] 包私有 setter（JPA 内部用），业务代码只能调 `softDelete()`
- [x] `mvn clean package -DskipTests` BUILD SUCCESS（验证编译）

### 兼容性 ✅

- [x] User.java 零修改（保留 legacy 内联字段）
- [x] `lib/api/*.ts` / `lib/hooks/*` / `components/*` 零修改
- [x] 前端 `npm run build` 仍通过（零依赖变化）

---

**版本**: 1.0.0  
**最后更新**: 2026-09-01  
**关联**: `auth-module`（归纳源）→ 本 change（抽取 + BaseEntity）→ 未来 `user-base-entity-migration`（User.java 迁移）