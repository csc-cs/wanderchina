# Posts Interactions Specification

## Purpose

`posts-interactions` capability 为 wanderchina 帖子提供社区互动能力：
评论（顶层 + 回复）、投票（UP / DOWN 切换）、收藏（toggle + 我的列表）。

与 `posts-backend` capability 解耦：posts-interactions 只通过 `postId`
外键引用 posts 表，不在自身数据模型里复制帖子字段。本 capability 与
`real-auth-backend` 共享 JWT cookie 主体身份。

`GET /api/posts/{id}` 端点（`posts-backend` 内）的响应 `PostVO` 被本
spec 扩展 6 个交互字段（`upCount` / `downCount` / `commentCount` /
`favoriteCount` / `userVote` / `userFavorited`），让帖子详情页一次
拿全所有数据，避免客户端 N+1。

### 核心交付

1. **3 张新表** + UNIQUE 约束 + 索引（Flyway V4 / V5 / V6）
2. **3 个新 entity** `Comment` / `PostVote` / `PostFavorite`，
   均 `extends BaseEntity<Self>`
3. **7 个新 HTTP 端点**：
   - 评论：`GET /api/posts/{postId}/comments`、
     `GET /api/posts/{postId}/comments/{commentId}/replies`、
     `POST /api/posts/{postId}/comments`、
     `DELETE /api/comments/{id}`
   - 投票：`POST /api/posts/{postId}/vote`、
     `GET /api/posts/{postId}/votes`
   - 收藏：`POST /api/posts/{postId}/favorite`（toggle）、
     `GET /api/users/me/favorites?page=&pageSize=`
4. **扩展 `posts-backend` 的 `GET /api/posts/{id}` 响应**：
   6 个交互字段一并返回
5. **`ApiResult<T>` 统一响应 envelope** 复用 `posts-backend` 同款

### Out of Scope

- **Markdown 渲染**：评论 content 与帖子一样为 raw Markdown，前端渲染
- **@mention / 通知**：评论的 `@username` 解析与推送通知
- **举报 / 内容审核**：违规评论举报与封禁流
- **实时广播 / WebSocket**：投票数变化、评论新增的实时推送
- **订阅 / Feed**：用户关注作者后的新帖 feed
- **评论编辑**：发布后仅软删，不支持编辑
- **PostVO 列表端点同步**：分页列表 `GET /api/posts` 的 PostVO
  是否包含交互字段，本次**仅扩展详情**，列表留待后续 change 单独决策

## Requirements

### Requirement: 评论发布

`POST /api/posts/{postId}/comments` MUST 支持发布顶层评论与回复。
请求体 `{ content: string, parentCommentId: number | null }`：

- `parentCommentId` 为 null → 顶层评论
- `parentCommentId` 非 null → 该 commentId MUST 是同一个 `postId` 下的
  现有有效评论；否则 400
- `content` 必填，1–2000 字符（`@NotBlank` + `@Size(max=2000)`），超长 400
- 缺 JWT → 401（anti-enumeration envelope）
- 对 draft 帖评论 → 401（与 posts-backend 草稿可见性一致）
- 不存在的 postId → 404

成功响应 `CommentVO { id, postId, userId, content, parentCommentId, replyCount, createdAt }`。

#### Scenario: Anonymous Publish Rejected

- **WHEN** 未携带 `accessToken` cookie 调用 `POST /api/posts/1/comments`
- **THEN** HTTP 401，body byte-equals `ApiResult.unauthorized(traceId)`

#### Scenario: Authenticated Publish Top-Level

- **WHEN** user A 携带有效 JWT 调用 `POST /api/posts/1/comments` body `{ content: "好文", parentCommentId: null }`
- **THEN** HTTP 200，`data.content === "好文"`、`data.parentCommentId === null`、`data.userId === A.id`

#### Scenario: Reply To Existing Comment

- **WHEN** user A 对 commentId=10（postId=1 下顶层）发 `{ content: "+1", parentCommentId: 10 }`
- **THEN** HTTP 200，`data.parentCommentId === 10`、`data.postId === 1`

#### Scenario: Reply To Non-Existent Comment Rejected

- **WHEN** user A 发 `{ content: "x", parentCommentId: 99999 }`
- **THEN** HTTP 400，`data.message` 含 "parentCommentId not found"

#### Scenario: Reply Across Different Post Rejected

- **WHEN** commentId=10 属于 postId=1，user A 在 postId=2 发 `parentCommentId: 10`
- **THEN** HTTP 400

#### Scenario: Content Too Long Rejected

- **WHEN** user A 发 `content` 为 2001 字符的评论
- **THEN** HTTP 400（Bean Validation `@Size(max=2000)`）

#### Scenario: Draft Post Comment Rejected

- **WHEN** postId=1 当前 status='draft'，user A 调 `POST /api/posts/1/comments`
- **THEN** HTTP 401（与 posts-backend §Author-Only Draft Visibility byte-identical envelope）

#### Scenario: Non-Existent Post Comment Rejected

- **WHEN** user A 调 `POST /api/posts/99999999/comments`
- **THEN** HTTP 404

---

### Requirement: 评论查询

评论查询 MUST 走两个分层 endpoint：

- `GET /api/posts/{postId}/comments?page=1&pageSize=20` →
  顶层评论分页（`parent_comment_id IS NULL`），
  返回 `CommentPage { items: CommentVO[], total, page, pageSize }`，
  每条 CommentVO 含 `replyCount`
- `GET /api/posts/{postId}/comments/{commentId}/replies` →
  该父评论下所有回复（按 `created_at ASC`），最多 50 条；
  超过则 `items.length === 50` 且后续实现侧可加重试机制（spec 仅约束可见行为）
- 已软删评论不出现在列表与回复中
- draft 帖子的评论查询：作者可读，其他人 401

#### Scenario: Top-Level Comments Paginated

- **WHEN** postId=1 有 30 条顶层评论，匿名 `GET /api/posts/1/comments?page=1&pageSize=20`
- **THEN** HTTP 200，`items.length === 20`、`total === 30`、`page === 1`

#### Scenario: Soft-Deleted Comments Hidden

- **WHEN** commentId=5 已被作者软删
- **THEN** 不出现在 `GET /api/posts/1/comments` 或 `GET /api/posts/1/comments/{any}/replies` 中

#### Scenario: Reply List Truncated At 50

- **WHEN** parentCommentId=5 有 80 条回复
- **THEN** `GET /api/posts/1/comments/5/replies` 返回的 `items.length <= 50`（按 `created_at ASC` 取前 50 条）

#### Scenario: Invalid Pagination Rejected

- **WHEN** `page=0` 或 `pageSize>100`
- **THEN** HTTP 400

#### Scenario: Draft Post Public Comments Rejected

- **WHEN** postId=1 是 draft，匿名 `GET /api/posts/1/comments`
- **THEN** HTTP 401（anti-enumeration envelope）

---

### Requirement: 评论软删

`DELETE /api/comments/{id}` MUST 由评论作者软删（写 `deleted_at`）。

- 缺 JWT → 401
- 评论非作者 → 403
- 不存在的 commentId → 404
- 已软删评论再删 → 404

#### Scenario: Author Soft Delete

- **WHEN** user A 是 commentId=10 的作者，调 `DELETE /api/comments/10`
- **THEN** HTTP 200；之后任何 `GET` 列表/回复都不再返回该条

#### Scenario: Non-Author Delete Rejected

- **WHEN** user B（非作者）调 `DELETE /api/comments/10`
- **THEN** HTTP 403

#### Scenario: Anonymous Delete Rejected

- **WHEN** 匿名调 `DELETE /api/comments/10`
- **THEN** HTTP 401

---

### Requirement: 投票

`POST /api/posts/{postId}/vote` MUST 一人一票（`UNIQUE (post_id, user_id)` 在 `post_votes` 表）。
请求体 `{ voteType: 'up' | 'down' }`：

| 当前状态 | 操作 | 行为 |
|---|---|---|
| 不存在 | 投 UP | 创建 UP 记录 |
| 不存在 | 投 DOWN | 创建 DOWN 记录 |
| 当前 UP | 投 UP | 删除记录（取消） |
| 当前 UP | 投 DOWN | 切换为 DOWN |
| 当前 DOWN | 投 DOWN | 删除记录（取消） |
| 当前 DOWN | 投 UP | 切换为 UP |

成功后响应 `VoteStatsVO { upCount: long, downCount: long, userVote: 'up' | 'down' | null }`
（`userVote` = 这次操作最终落库的状态；删除时为 `null`）。

- 缺 JWT → 401
- 对不存在的 postId → 404
- 对 draft 帖投票 → 401（与 posts-backend draft visibility 一致）
- 对已软删帖投票 → 404
- `voteType` 不在 `{'up','down'}` → 400
- 并发同一用户多次投票切换：通过事务内 `em.find(..., LockModeType.PESSIMISTIC_WRITE)` 锁现有记录 + DB `UNIQUE (post_id, user_id)` 约束兜底

#### Scenario: First Vote Creates Record

- **WHEN** user A 在 postId=1 上首次投 `'up'`
- **THEN** HTTP 200，`data.userVote === 'up'`

#### Scenario: Same Vote Cancels

- **WHEN** user A 已在 postId=1 投 `'up'`，再投 `'up'`
- **THEN** HTTP 200，`data.userVote === null`（已删除）

#### Scenario: Different Vote Switches

- **WHEN** user A 投 `'up'`，再投 `'down'`
- **THEN** 第二次响应 `data.userVote === 'down'`

#### Scenario: Anonymous Vote Rejected

- **WHEN** 匿名 `POST /api/posts/1/vote`
- **THEN** HTTP 401

#### Scenario: Non-Existent Post Vote Rejected

- **WHEN** user A 调 `POST /api/posts/99999999/vote`
- **THEN** HTTP 404

#### Scenario: Invalid Vote Type Rejected

- **WHEN** user A 发 `voteType: 'left'`
- **THEN** HTTP 400（Bean Validation）

---

### Requirement: 投票统计

`GET /api/posts/{postId}/votes` MUST 返回当前帖子的投票计数与当前用户已投票类型（匿名时 `userVote === null`）。

- 匿名可读（published 帖子）
- draft 帖子投票统计：作者可读，其他人 401
- 不存在的 postId → 404
- 已软删帖 → 404

#### Scenario: Anonymous Stats

- **WHEN** 匿名 `GET /api/posts/1/votes` 在一个 3 up / 1 down 的帖子
- **THEN** HTTP 200，`data.upCount === 3`、`data.downCount === 1`、`data.userVote === null`

#### Scenario: Authenticated User Stats

- **WHEN** user A 投过 `'up'`，`GET /api/posts/1/votes`
- **THEN** HTTP 200，`data.userVote === 'up'`

---

### Requirement: 收藏 toggle

`POST /api/posts/{postId}/favorite` MUST 在当前用户与帖子之间切换收藏关系：

- 不存在 → 创建 + 返回 `{ favorited: true, favoriteCount: <new> }`
- 已收藏 → 软删（写 `deleted_at`） + 返回 `{ favorited: false, favoriteCount: <new> }`
- 缺 JWT → 401
- 不存在的 postId → 404
- draft 帖收藏 → 401（与 posts-backend 一致）
- 已软删帖 → 404
- 收藏关系用 `UNIQUE (post_id, user_id)` 兜底并发

#### Scenario: First Favorite Creates

- **WHEN** user A 首次 `POST /api/posts/1/favorite`（favoriteCount 当前 7）
- **THEN** HTTP 200，`data.favorited === true`、`data.favoriteCount === 8`

#### Scenario: Second Toggle Removes

- **WHEN** user A 已收藏，`POST /api/posts/1/favorite`
- **THEN** HTTP 200，`data.favorited === false`、`data.favoriteCount === 7`

#### Scenario: Anonymous Favorite Rejected

- **WHEN** 匿名调 `POST /api/posts/1/favorite`
- **THEN** HTTP 401

---

### Requirement: 我的收藏列表

`GET /api/users/me/favorites?page=1&pageSize=20` MUST 返回当前用户收藏的帖子列表（按 `post_favorites.created_at DESC`）：

- 缺 JWT → 401
- 分页参数非法（`page<1`、`pageSize>100`、`pageSize<1`）→ 400
- 复用 `posts-backend` 的 `PostVO` — **本次决策：本 endpoint 的 items 不包含交互字段**（与详情端点区别开）；后续若需要再单独 change
- 已软删的 `post_favorites` 行不出现
- 已软删的帖子不出现（JOIN 时过滤 `posts.deleted_at IS NULL`）

#### Scenario: Authenticated Empty List

- **WHEN** user A 没有收藏，`GET /api/users/me/favorites?page=1&pageSize=20`
- **THEN** HTTP 200，`items.length === 0`、`total === 0`

#### Scenario: Sorted By Favorite Time Desc

- **WHEN** user A 收藏了三帖，分别在 T1/T2/T3（T3 最新）
- **THEN** `items[0].id` 是 T3 对应的 postId

#### Scenario: Soft-Deleted Post Hidden

- **WHEN** user A 收藏过的某个 post 已被作者软删
- **THEN** 该 post 不在 `items` 出现

---

### Requirement: 帖子详情合并交互字段

系统 MUST 修改 `posts-backend` 的 `GET /api/posts/{id}` 响应：
`PostVO` 在原有字段基础上新增 6 个字段：

- `upCount: long`
- `downCount: long`
- `commentCount: long`（包括所有未软删评论，含回复）
- `favoriteCount: long`
- `userVote: 'up' | 'down' | null`（匿名 = null；JWT 但没投 = null）
- `userFavorited: boolean`（匿名 = false）

字段语义：

- 草稿帖访问者非作者 → 401（沿用 posts-backend draft visibility），以上字段自然不会暴露
- 字段值在 PostVO 中**总是存在**（不为 null），但允许 `userVote === null`
- `commentCount` 最终一致（实现侧用 JPA @PostUpdate 或类似；最终一致可接受，spec 不约束窗口）

#### Scenario: Anonymous Detail With Counts

- **WHEN** 匿名 `GET /api/posts/1`（已 publish，3 up / 1 down / 5 comment / 2 favorite）
- **THEN** HTTP 200，`data.upCount === 3`、`data.downCount === 1`、`data.commentCount === 5`、`data.favoriteCount === 2`、`data.userVote === null`、`data.userFavorited === false`

#### Scenario: Authenticated User With Existing Vote And Favorite

- **WHEN** user A 投过 `'up'` 且收藏过，再 `GET /api/posts/1`
- **THEN** HTTP 200，`data.userVote === 'up'`、`data.userFavorited === true`

#### Scenario: CommentCount Includes Replies

- **WHEN** postId=1 有 10 个顶层评论 + 25 个回复，所有未软删
- **THEN** `data.commentCount === 35`

#### Scenario: Draft Post Hidden Returns 401

- **WHEN** postId=1 是 draft，user B（非作者）`GET /api/posts/1`
- **THEN** HTTP 401（byte-identical anti-enumeration envelope）

#### Scenario: List Endpoint Unaffected

- **WHEN** 匿名 `GET /api/posts`（分页）
- **THEN** HTTP 200，`items[i]` 仍为不包含交互字段的 `PostVO`（本次决策仅扩展详情；列表后续单独 change 决策）

---

### Requirement: ApiResult 统一响应 Envelope

所有 posts-interactions 端点（评论 4 + 投票 2 + 收藏 2 + 扩展后的 `GET /api/posts/{id}`）MUST 复用 `com.wanderchina.auth.dto.ApiResult<T>` record `{ code, message, data, traceId }`，对齐 [`api-conventions.md §1`](../../conventions/api-conventions.md)：

- `code` MUST 等于 HTTP status
- `data === null` 当且仅当失败（401 也保持 null，anti-enumeration）
- `traceId` 从 MDC 读，缺失则新 UUID
- `X-Trace-Id` 响应头 round-trip 与 body `traceId` 一致

#### Scenario: Success Envelope

- **WHEN** 任何 posts-interactions 端点成功
- **THEN** body 是 `{ code: 200, message: "OK", data: <payload>, traceId: <uuid> }`

#### Scenario: Bean Validation Failure

- **WHEN** 请求触发 `@Valid` 失败（如评论 content 超长、voteType 非法）
- **THEN** HTTP 400，`data === null`，`message` 含字段级原因

#### Scenario: Unauthorized Anti-Enumeration

- **WHEN** 任何需要 JWT 的端点缺 cookie（如 `POST /api/posts/1/comments`）
- **THEN** HTTP 401，body byte-equals `{ code: 401, message: "Unauthorized", data: null, traceId: <varies> }`

#### Scenario: Forbidden Rejects Non-Author

- **WHEN** user B 试图删除 user A 的评论 `DELETE /api/comments/10`
- **THEN** HTTP 403，`data === null`，`message` 含 "not author"

#### Scenario: Not Found Rejects Missing Resource

- **WHEN** 任何读/写端点对应 postId 或 commentId 不存在或已软删
- **THEN** HTTP 404，`data === null`

---

## 版本与关联

**版本**: 0.1.0
**最后更新**: 2026-09-02

**关联**:

- [`proposal.md`](../../changes/2026-09-02-posts-interactions/proposal.md) — 本 change 的 proposal
- [`real-auth-backend/spec.md`](../real-auth-backend/spec.md) — JWT 用户身份来源（缺 cookie → 401 共用 anti-enumeration envelope）
- [`posts-backend/spec.md`](../posts-backend/spec.md) — Post / PostVO 主契约；本 spec 扩展 `PostVO` 6 字段
- [`api-conventions.md`](../../conventions/api-conventions.md) — §1 envelope / §2 错误码 / §3 anti-enumeration
- [`database-conventions.md`](../../conventions/database-conventions.md) — §1 BaseEntity / §2 字段约定 / §5 Flyway / §6 索引
- [`backend-conventions.md`](../../conventions/backend-conventions.md) — §1–§6 通用约定
