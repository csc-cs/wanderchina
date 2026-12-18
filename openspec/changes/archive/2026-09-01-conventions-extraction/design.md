# Design: conventions-extraction（编码约定抽取单元内设计决策）

> **Change**: conventions-extraction  
> **Version**: 1.0.0  
> **Last Updated**: 2026-09-01  
> **Related**: proposal.md / tasks.md / specs/conventions-extraction/spec.md

---

## Context

- 仓库当前零项目级编码规则文档；所有模式仅存在于 auth 模块代码中
- 已落地模式：`ApiResult<T>` / `GlobalExceptionHandler` 9 个异常 handler / `User.java` 内联公共字段 + `@PrePersist/@PreUpdate` + `@Version` 乐观锁 + 软删除 / Tailwind brand token（`brand-primary` 等 5 个色）/ React Context + httpOnly cookie + localStorage cache
- 计划进入第二个业务模块（行程 / 景点 / 社区）开发，需要统一约定避免每个模块各自发明模式

## Goals / Non-Goals

**Goals:**

- 抽取 5 份 .md 规则文档，每份 70-120 行，**只归纳现状**不发明新模式
- 创建 `BaseEntity` 抽象类作为新 Entity 的统一基类
- `BaseEntity` 编译通过验证（`mvn clean package -DskipTests` BUILD SUCCESS）
- 每条规则标注代码来源（具体 `file:line` 引用），便于 review 时验证

**Non-Goals:**

- 不迁移 User.java 继承 BaseEntity（breaking change + 单独 future change）
- 不强制 JPA Auditing 自动配置（BaseEntity 显式 lifecycle hook 已足够）
- 不引入任何 UI 组件库（shadcn/ui / MUI / Ant Design 都未使用）
- 不实现分页具体方式（api-conventions.md 推荐 3 种按数据量选，不硬性规定）
- 不开 OpenSpec change 跟踪当前 conventions（**本期完成会 archive**——它们本身就是 spec）

---

## Decisions

### Decision 1: 规则文件放 `openspec/conventions/`，不开新 change 包

**Context**: 选项有 `.qoder/rules/` / `docs/conventions/` / `openspec/conventions/`。

**Decision**: 放 `openspec/conventions/`。

**Rationale**:

- 与现有 `openspec/changes/` / `openspec/specs/` / `openspec/explore-report-*.md` 同级
- OpenSpec 工作流目录本来就约定"规范驱动开发"，规则文件放这里语义最贴切
- 不依赖 Qoder IDE（`.qoder/`）——任何 agent / IDE / 开发者都能 grep 到

**Alternatives Considered**:

- `.qoder/rules/` → **拒绝**（Qoder IDE 特定目录，其他 agent 加载不到；用户原话提到但实际不存在）
- `docs/conventions/` → **拒绝**（与 `openspec/` 分离，agent 需要多记一个位置）

### Decision 2: BaseEntity 用 `@MappedSuperclass` + 显式 `@PrePersist/@PreUpdate`，不开 JPA Auditing

**Context**: JPA Auditing 自动配置（`@EnableJpaAuditing` + `AuditingEntityListener` + `@CreatedDate` / `@LastModifiedDate`）可让 BaseEntity 更简洁，但需要在 `application.yml` 加配置。

**Decision**: 显式 `@PrePersist` / `@PreUpdate` 钩子，模仿 `User.java:96-107`。

**Rationale**:

- `User.java` 现有模式就是显式钩子，保持风格一致
- 不引入新概念（agent 看一眼就能理解）
- 不依赖 application.yml（避免配置漂移风险）
- YAGNI——自动 Auditing 需要时再加

**Alternatives Considered**:

- `@CreatedDate` / `@LastModifiedDate` + `@EnableJpaAuditing` → **拒绝**（增加学习成本 + 配置耦合）
- Lombok `@Getter` 自动生成 → **拒绝**（项目未引入 Lombok，保持现状）

### Decision 3: BaseEntity 泛型 `<T extends BaseEntity<T>>` 实现 fluent `softDelete()`

**Context**: `softDelete()` 通常返回 `void` 或 `BaseEntity`，但调用者拿不到具体子类类型。

**Decision**: `BaseEntity<T extends BaseEntity<T>>` + `softDelete()` 返回 `T`。

**Rationale**:

- 允许 `user.softDelete().setStatus(...)` 链式调用（虽然 User 暂未迁移）
- CRTP（curiously recurring template pattern）Java 通用做法
- 不增加运行时开销（泛型擦除）

**Alternatives Considered**:

- 返回 `BaseEntity`（子类需强转）→ **拒绝**（破坏链式调用）
- 返回 `void` → **拒绝**（不能链式）

### Decision 4: 不迁移 User.java，保持内联字段

**Context**: User.java 当前内联 5 个公共字段（id + createdAt + updatedAt + deletedAt + version）+ `@PrePersist/@PreUpdate`。理论上应迁移到 `extends BaseEntity`。

**Decision**: User.java 零修改。

**Rationale**:

- 迁移涉及 Flyway V1__create_users.sql 兼容性验证（列名是否变化、是否需要 NOT NULL DEFAULT 等）
- Auth 模块已通过 `auth-frontend-prod` 归档，正在生产联调——动它风险大于收益
- 单独 future change `user-base-entity-migration` 处理（含 Flyway 验证 + smoke test）
- 本 change 价值在"为未来模块铺路"，不在"清理历史"

**Alternatives Considered**:

- 同步迁移 User.java → **拒绝**（breaking change 风险高 + 超出范围）

### Decision 5: 不引入 JPA Auditing、不引入 Lombok、不引入 MapStruct

**Context**: BaseEntity 显式钩子看起来"重复"，可能想用 Lombok 或 Auditing 减少代码。

**Decision**: 都不引入。

**Rationale**:

- 项目当前零依赖增加历史（`build-jar.bat` Docker 镜像构建，每次加依赖都要重拉）
- 显式钩子 6 行代码（`@PrePersist` + `@PreUpdate` 各 3 行），不是负担
- YAGNI——任何抽象在第二次重复出现时再加

**Alternatives Considered**:

- Lombok `@Getter` → **拒绝**（零业务引入 + 增加编译时依赖）
- MapStruct DTO 转换器 → **拒绝**（当前 DTO→VO 是手写 1-2 行 setter，不值得引入）

### Decision 6: 规则文件只描述现状，不发明"理想模式"

**Context**: agent 可能想顺手改进（"应该用 record Entity"、"应该用 builder 模式"）。

**Decision**: 规则文件**只**归纳现状。每条规则标注实际 `file:line` 来源。

**Rationale**:

- 现状 = 已有模式 = 已通过 review 的代码 = 风险最低的参考
- 发明"理想模式"会引入未经实战检验的约定
- agent 想发明新模式应开独立 OpenSpec change

**Alternatives Considered**:

- 描述"理想模式" → **拒绝**（spec-driven 原则：先 spec 后代码，不能反向）

---

## Risks / Trade-offs

| Risk | Impact | Mitigation |
|---|---|---|
| 规则文件过期（auth 模块改动但 .md 未更新） | Agent 按过期规则写新模块 | 规则文件加"状态：v0.1.0 · 2026-09-01"头；后续每次 auth 模块变更同步 review |
| BaseEntity 与 User 字段重复 | 两份公共字段维护成本 | User 迁移单独 future change（本 change 不动） |
| 规则文件未来膨胀（每个新模式都加条目） | 100 行限制被破坏 | 规则文件按模块拆分（当前 5 份）；未来可扩到 backend-<module>.md |
| `@MappedSuperclass` + 泛型在某些 ORM 工具下表现不一致 | 运行时查询/序列异常 | 编译验证已通过；运行时验证由 next module 实战 |

## 与跨单元决策的对接

| 跨单元决策（继承自 auth-module） | 本 change 落地方式 |
|---|---|
| 9 个 HTTP 状态码语义 | `api-conventions.md` 表格化呈现（200/400/401/403/410/423/429/500）|
| `ApiResult<T>` envelope | `api-conventions.md` §1 + `backend-conventions.md` §5 |
| 401 byte-identical 防枚举 | `api-conventions.md` §3（明确禁止 message/data 泄露）|
| X-Trace-Id round-trip | `api-conventions.md` §4（前端生成 + 后端 MDC）|
| Tailwind brand token | `styling-conventions.md` §1（明确禁止写 hex 值）|
| `@JsonIgnore` 防御 | `database-conventions.md` §2 + `backend-conventions.md` §2 |
| Flyway 迁移脚本 | `database-conventions.md` §5 |

---

**版本**: 1.0.0  
**最后更新**: 2026-09-01  
**关联**: `auth-module`（归纳源）/ `openspec/conventions/*.md`（本 change 产物）/ 未来 `user-base-entity-migration`（User.java 迁移）