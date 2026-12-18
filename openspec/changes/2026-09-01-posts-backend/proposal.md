# Proposal: posts-backend（帖子后端落地）

> **Change**: 2026-09-01-posts-backend  
> **Version**: 1.0.0 (Draft)  
> **Last Updated**: 2026-09-01  
> **Priority**: P0  
> **Workload**: ~2.0 人天（后端）+ 0.5 人天（前端适配）  
> **Related**: [design.md](design.md) / [tasks.md](tasks.md) / [specs/posts-backend/spec.md](specs/posts-backend/spec.md)  
> **上游**: [`real-auth-backend`](../archive/2026-08-27-real-auth-backend/)（JWT 颁发 + 用户身份）

---

## Why

wanderchina 当前的"帖子"内容**仅**存在于前端只读视图（`HotPostItem`，见 [`types/homepage.ts`](../../../types/homepage.ts)）。没有任何写路径——作者无法在站内创建、编辑或发布攻略帖，也没有后端持久层。数据没有 `Markdown` 富文本、没有 `tags` 字段、也没有 `draft`/`published` 状态机。

**问题**：

1. **作者侧无能力**：社区攻略型内容需要 author 写路径，目前完全缺失
2. **Markdown 内容无落地**：现有 `HotPostItem.cover_url` 仅承载封面图，无正文
3. **草稿/发布状态缺失**：所有帖子只能用恒定模板注入，状态不可演进
4. **现有 API 风格未对齐**：缺 `ApiResult<T>` 统一响应壳、与 auth JWT 鉴权不兼容

**为何拆分为独立 change**：

- 复用 [`real-auth-backend`](../archive/2026-08-27-real-auth-backend/) 颁发的 `accessToken` JWT cookie，无需重新实施身份
- 内容能力是社区模块的**第一个**写路径，行为契约需独立存档
- 与后续"comments / up-votes / tag library"等能力**正交**：本 change 不引入这些

---

## What Changes

| 动作 | 路径 |
|---|---|
| **新建** | `backend/src/main/java/com/wanderchina/posts/` |
| 新建 | `backend/.../posts/web/{PostController.java}` |
| 新建 | `backend/.../posts/service/{PostService.java, RateLimitService.java}` |
| 新建 | `backend/.../posts/repository/PostRepository.java`（JPA） |
| 新建 | `backend/.../posts/domain/{Post.java, PostStatus.java}`（Entity + enum） |
| 新建 | `backend/.../posts/dto/{CreatePostRequest.java, UpdatePostRequest.java, PostVO.java, PageEnvelope.java}` |
| 新建 | `backend/.../posts/exception/{NotFoundException.java, ForbiddenException.java}`（已有 `UnauthorizedException` 复用） |
| 新建 | `backend/src/main/resources/db/migration/V3__create_posts.sql`（Flyway） |
| 修改 | `backend/.../auth/exception/GlobalExceptionHandler.java`（注册 404 / 403 / 429 handlers） |
| 新建 | 前端 `lib/api/posts.ts`（`fetch('/api/posts/...', { credentials: 'include' })`） |
| 修改 | 前端 `types/post.ts`（扩展 `PostVO`，与 `HotPostItem` 字段兼容） |
| 修改 | 前端 `app/posts/*` 页面（`Editor` / `Detail` 接入真实 API） |

> **本 change 范围**：后端 4 端点 + DTO + 状态机 + 限流 + 前端切换适配。前端业务逻辑（编辑器 UI / 列表页 / 详情页）零重构，因为契约已冻结。

---

## Capabilities

### New Capabilities

| ID | Capability | 包含 |
|----|-----------|------|
| `posts-api-contract` | 4 个 REST 端点 | `POST /api/posts` / `PATCH /:id` / `GET /` / `GET /:id` |
| `posts-data-model` | Post 数据模型 + 状态机 | `title` / `content`(Markdown) / `coverImage` / `tags` / `status` + 双向转换 |
| `posts-jwt-auth` | JWT 复用 | 调用 `real-auth-backend` 的 `JwtTokenProvider` 验 `accessToken` cookie |
| `posts-rate-limit` | 写限流 1 桶 | `posts:write:user:{userId}` 10/min 滑动窗口 |
| `posts-author-visibility` | draft 仅作者可见 | `GET /:id` 对 draft 在三种调用者下分别 200 / 401 / 401（anti-enum） |

### Modified Capabilities

无 — `real-auth-backend` 的 JWT 颁发接口未变动，仅在本 change **复用**其 `JwtTokenProvider` 类。

### Out of Scope（本 change 不包含）

- 评论（`POST /api/posts/:id/comments`）— 后续 [`posts-comments`](../..)
- 点赞（`POST /api/posts/:id/upvote`）— 后续 [`posts-upvotes`](../..)
- 标签库（`tags` 表关联查询 / 标签云）— 后续 [`posts-tags-library`](../..)
- 图片上传（`POST /api/media/upload`）— 后续 [`media-upload`](../..)；本 change `coverImage` 仅 URL
- 软删除 / 撤回 / 草稿箱 — 后续 [`posts-trash`](../..)

---

## Impact

**后端栈**：与 [`real-auth-backend`](../archive/2026-08-27-real-auth-backend/) 同一栈（Spring Boot 3.x + JPA + PostgreSQL + Redis + Flyway，见 ADR-008），**不引入**新依赖。

**数据库 schema（V3 迁移示意）**：

```sql
CREATE TABLE posts (
  id            BIGSERIAL PRIMARY KEY,
  author_id     BIGINT NOT NULL REFERENCES users(id),
  title         VARCHAR(200) NOT NULL,
  content       TEXT NOT NULL,                       -- 原始 Markdown
  cover_image   TEXT,                                -- URL（不限长度，留 CDN URL 用）
  tags          TEXT[] NOT NULL DEFAULT '{}',        -- PostgreSQL 数组
  status        VARCHAR(16) NOT NULL CHECK (status IN ('draft','published')),
  city_code     VARCHAR(8),
  upvote_count  INT NOT NULL DEFAULT 0,
  comment_count INT NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  published_at  TIMESTAMPTZ                          -- status='published' 时写入，列表排序用
);

CREATE INDEX idx_posts_published_created
  ON posts (created_at DESC)
  WHERE status = 'published';                         -- 部分索引：列表只查 published

CREATE INDEX idx_posts_author
  ON posts (author_id, created_at DESC)
  WHERE status = 'draft';                             -- 作者查自己草稿用
```

**Redis key 设计**：

```
posts:rl:write:user:{userId}:{window_start}  →  ZADD + ZCARD + EXPIRE
                                              (限流 1 桶，10/min per user_id)
```

**前端依赖**：纯 `fetch()`，无新依赖。

---

## 团队评审清单（Acceptance Criteria）

### 后端契约对齐 ✅

- [ ] 4 个端点契约与 [specs/posts-backend/spec.md](specs/posts-backend/spec.md) 完全对齐
- [ ] HTTP 状态码语义：200 / 400 / 401 / 403 / 404 / 429
- [ ] `ApiResult<T>` 统一响应壳在所有 4 个端点生效
- [ ] draft 不可见场景：401 byte-identical 与 [`real-auth-backend §Security`](../archive/2026-08-27-real-auth-backend/spec.md) 对齐
- [ ] `Retry-After` header 在 429 精确返回秒数

### 数据模型 ✅

- [ ] `posts` 表 12 字段对齐 spec §Requirement `Post Status State Machine`
- [ ] `status` CHECK 约束 `IN ('draft','published')`
- [ ] `tags` PostgreSQL `TEXT[]` + 默认空数组
- [ ] `content` 存原始 Markdown，无 HTML 转换
- [ ] `published_at` 仅在 `draft → published` 转换时写入

### 安全 ✅

- [ ] 写操作必须有效 `accessToken` cookie，复用 `real-auth-backend` 的 `JwtTokenProvider`
- [ ] draft 可见性三位一体：作者本人 200、他人 / 匿名 401 byte-identical
- [ ] 所有 UPDATE 用单条 SQL（含 `status` 转换 + `published_at` 同步）
- [ ] 错误响应不泄漏 `author_id` 等内部字段

### 性能 ✅

- [ ] `GET /api/posts` 列表查询走 `idx_posts_published_created` 部分索引
- [ ] 作者查自己草稿走 `idx_posts_author`
- [ ] 单端点 P95 < 200ms（与 auth 对齐）

### OpenSpec ✅

- [ ] `openspec change validate 2026-09-01-posts-backend --strict` 通过
- [ ] `openspec archive 2026-09-01-posts-backend --yes` 归档

---

**版本**: 1.0.0 (Draft)  
**最后更新**: 2026-09-01  
**关联**: [design.md](design.md) / [tasks.md](tasks.md) / [specs/posts-backend/spec.md](specs/posts-backend/spec.md) / [`real-auth-backend/spec.md`](../../specs/real-auth-backend/spec.md)
