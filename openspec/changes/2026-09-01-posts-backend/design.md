# Design: posts-backend（实现层决策）

> **Change**: 2026-09-01-posts-backend  
> **Version**: 1.0.0 (Draft)  
> **Last Updated**: 2026-09-01  
> **Related**: [proposal.md](proposal.md) / [tasks.md](tasks.md) / [specs/posts-backend/spec.md](specs/posts-backend/spec.md)

---

## Context

契约层已在 [spec.md](specs/posts-backend/spec.md) 锁定。本文档记录实现层决策（与 [`real-auth-backend/design.md`](../archive/2026-08-27-real-auth-backend/design.md) 同级粒度，但 posts 是新模块，无历史包袱）。

---

## Goals / Non-Goals

### Goals

- 4 端点契约 100% 对齐 spec
- `draft` ↔ `published` 双向状态机（PATCH 单条 SQL 原子更新）
- 仅作者可写、仅作者可读 draft、其他人一律 byte-identical 401
- 复用 `real-auth-backend` 的 `JwtTokenProvider`（HS256 + 15min TTL + httpOnly cookie）
- 1 桶写限流 10/min per user_id（Redis 滑动窗口，沿用 auth 的 Lua 脚本）
- `ApiResult<T>` 统一响应壳
- `PostVO` 字段与 `HotPostItem`（`types/homepage.ts:1-20`）兼容
- Markdown 原文持久化 + 原文返回（前端渲染）

### Non-Goals

- 不做评论（独立 capability）
- 不做点赞（独立 capability）
- 不做标签库（v1 flat 数组足够）
- 不做图片上传（`coverImage` 是 URL）
- 不做软删除（v1 无 delete 端点）
- 不做 Markdown → HTML 渲染（前端责任）
- 不做 tag 全文搜索（v1 用 `ILIKE` 数组包含，未来 ES 索引升级）

---

## Decisions

### Decision 1: Markdown 原文存储 + 前端渲染

- **Context**: `content` 字段语义是 rich text
- **Decision**: DB 存**原始** Markdown（`TEXT` 列），响应里直接回原文，**不**在 backend 做 HTML 转换
- **Rationale**: 安全边界更简单（无 HTML 注入面）、性能更可控（无渲染 CPU 成本）、前后端职责清晰
- **副作用**: Jackson 序列化天然 JSON-escape，Markdown 里的 `"` 和 `\n` 不会破坏 JSON 包络
- **Alternatives**: backend 渲染（`marked` + DOMPurify）→ 拒绝：扩大 XSS 面 + 增加后端依赖

### Decision 2: `status` 持久化为 VARCHAR + CHECK，不升级为 PG ENUM

- **Context**: 状态值集 v1 内固定为 `{ draft, published }`
- **Decision**: `VARCHAR(16) CHECK (status IN ('draft','published'))`
- **Rationale**: 加值/改名通过 ALTER 即可，不必 `ALTER TYPE`（PG ENUM 的痛点）
- **Alternatives**: PG `ENUM` 类型 → 拒绝：schema 演进更痛

### Decision 3: tags 用 PostgreSQL `TEXT[]`，不开标签库表

- **Context**: v1 tags 是 string 数组，无 facet 搜索需求
- **Decision**: 单列 `tags TEXT[] NOT NULL DEFAULT '{}'`
- **Rationale**: YAGNI；若未来需要按 tag 浏览/计数，单开 `posts-tags-library` change 加关联表
- **Alternatives**: 关联 `post_tags` + `tags` 表 → 拒绝：v1 过度设计

### Decision 4: draft 可见性 → 三调用者统一 401 byte-identical

- **Context**: draft 对非作者必须隐藏（含匿名与其他用户），且需防枚举
- **Decision**:
  - 作者本人（JWT `sub === post.author_id`）→ 200
  - 匿名（无 cookie）→ 401 byte-identical
  - 其他人（JWT `sub !== post.author_id`）→ 401 **同一份 byte-identical** envelope（`code=401, message="Unauthorized", data=null, traceId=<uuid>`）
- **Rationale**: 与 [`real-auth-backend`](../archive/2026-08-27-real-auth-backend/spec.md) §Anti-enumeration 一致；无法通过 draft 响应区分"不存在"与"存在但未授权"
- **实现**: 在 service 层先校验 JWT，再比较 `sub`；非作者立即抛 `PostAccessDeniedException`（handler 抛 `ApiResult.unauthorized(traceId)`），**不区分**匿名与认证用户

### Decision 5: 1 个写限流桶 + Redis 滑动窗口

- **Context**: spec 要求 10/min per user_id 写限流
- **Decision**:
  - 桶 key: `posts:rl:write:user:{userId}:{window_start}`
  - 算法: 滑动窗口（沿用 [`real-auth-backend`](../archive/2026-08-27-real-auth-backend/design.md) Decision 3 的 Lua 脚本）
  - 失败降级: Redis 不可用 → fail-open（写日志，不阻塞请求）
- **Rationale**: 复用 Lua 脚本与 Redis 配置，避免新增基础设施
- **Alternatives**: 每端点独立桶（`posts-create` / `posts-edit`）→ 拒绝：spec 明确"合并 10/min"

### Decision 6: 部分索引 + 单条 SQL UPDATE

- **Context**: 列表查询高频、状态转换需原子性
- **Decision**:
  - 部分索引 `idx_posts_published_created WHERE status='published'`（列表走它）
  - 部分索引 `idx_posts_author ON posts (author_id) WHERE status='draft'`（作者查 draft 走它）
  - 状态转换用单条 `UPDATE`：一次性写 `status` + `published_at` + `updated_at`，避免 race
- **Rationale**: 部分索引节省存储 + 加速查询；单条 SQL 保证转换原子

### Decision 7: `coverImage` 仅为 URL，不实施上传

- **Context**: spec 明确 coverImage 是 URL
- **Decision**: DB 列是 `TEXT`，**不**校验 `http(s)` scheme（让 CDN / 测试 mock URL 灵活）
- **Rationale**: 上传交给独立的 media capability；posts 模块不感知存储细节
- **风险**: 用户可以传任意 URL（包括非图片）→ 责任转嫁给前端 `<img onError>` 兜底

### Decision 8: 创建帖子不消耗发布配额

- **Context**: draft 与 published 都要消耗写配额
- **Decision**: `POST` 和 `PATCH` 都计入同一桶 `posts:rl:write:user:{userId}`
- **Rationale**: 防止用户用 POST 滥刷 draft
- **可演进**: 未来若需分开，扩 [`posts-rate-limit-split`](../..) change 加桶

### Decision 9: traceId 沿用现有 filter

- **Context**: [`real-auth-backend`](../archive/2026-08-27-real-auth-backend/design.md) Decision 10 已有 `TraceIdFilter`
- **Decision**: 直接复用 — `MDC.get('traceId')`，缺失则 `UUID.randomUUID()`
- **Rationale**: 与 auth 链路共用一个 traceId，方便客服端到端排查

---

## Risks / Trade-offs

| Risk | Impact | Mitigation |
|---|---|---|
| Markdown 原文存储便于编辑，但若作者粘贴 HTML 标签需前端剥离 | 前端 sanitizer 缺失 → 用户意外引入 `<script>`（前端渲染时 XSS） | 前端 `lib/sanitize.ts` 用 `marked` + `DOMPurify` 渲染——前端 responsibility |
| `tags TEXT[]` 不支持按 tag 浏览 | 用户找不到"成都美食"专题 | 未来 [`posts-tags-library`](../..) |
| 限流 Redis 故障 fail-open | 攻击窗口期 | 已在 [`real-auth-backend/design.md`](../archive/2026-08-27-real-auth-backend/design.md) Decision 3 评估 |
| Draft 全部 UUID 不可枚举但 id 自增 | 自增 id 是数字，可枚举哪些 id 存在 | 401 envelope 不区分"不存在"vs"无权限"（一致） |
| 部分索引 `WHERE status='published'` 在 draft 占比高时仍高效 | 大部分帖子 draft 时索引退化为全表 | 现实场景 99% 是 published；预留监控 |

---

**版本**: 1.0.0 (Draft)  
**最后更新**: 2026-09-01  
**关联**: [proposal.md](proposal.md) / [tasks.md](tasks.md) / [specs/posts-backend/spec.md](specs/posts-backend/spec.md)
