# Change: posts-interactions (评论 / 投票 / 收藏)

## Why

posts-backend capability 已经划清边界 —
`openspec/specs/posts-backend/spec.md` §Out of Scope 明确说明
"Comments / up-votes / follow — separate capabilities; spec only
carries `upvoteCount` / `commentCount` as read-only numeric fields"。

帖子详情页要支撑社区互动，必须新增评论、投票、收藏三个能力。
本次仅产出 OpenSpec 文档作为后续实现的契约，不在本 change 写任何后端代码。

## What Changes

新增 capability **posts-interactions**，定义在
`openspec/specs/posts-interactions/spec.md`：

- **ADDED** `### Requirement: 评论发布`（顶层 + 回复）
- **ADDED** `### Requirement: 评论查询`
- **ADDED** `### Requirement: 评论软删`
- **ADDED** `### Requirement: 投票`
- **ADDED** `### Requirement: 投票统计`
- **ADDED** `### Requirement: 收藏 toggle`
- **ADDED** `### Requirement: 我的收藏列表`
- **ADDED** `### Requirement: 帖子详情合并交互字段` —
  修改 `posts-backend` 的 `PostVO` 与 `GET /api/posts/{id}` 端点
- **ADDED** `### Requirement: ApiResult 统一响应 Envelope`

## Impact

- **API**：新增 7 个 HTTP 端点（评论 4 + 投票 2 + 收藏 2）；
  `GET /api/posts/{id}` 响应扩展 6 字段（`upCount` / `downCount` /
  `commentCount` / `favoriteCount` / `userVote` / `userFavorited`）
- **Schema**：3 张新表 `comments` / `post_votes` /
  `post_favorites`（Flyway V4 / V5 / V6）
- **依赖**：无新增运行时依赖；沿用 JPA / Hibernate / Spring 现有栈
- **数据迁移**：无（新建表，旧数据无影响）
- **回滚**：DROP 3 表 + 还原 `PostVO` 字段
- **Spec**：`posts-backend/spec.md` §Requirement: Public Post Detail
  / Author-Only Draft Visibility 与本 spec §Requirement: 帖子详情合并交互字段
  一致（draft 帖不可见时交互字段不暴露，沿用 401）

## 关联

- [`spec.md`](./spec.md) — 本 change 的成品 spec
- [`real-auth-backend/spec.md`](../../specs/real-auth-backend/spec.md) —
  JWT 用户身份来源
- [`posts-backend/spec.md`](../../specs/posts-backend/spec.md) —
  Post / PostVO 主契约，本 spec 扩展 6 个交互字段
- [`api-conventions.md`](../../conventions/api-conventions.md) —
  §1 envelope / §2 错误码 / §3 anti-enumeration
- [`database-conventions.md`](../../conventions/database-conventions.md) —
  §1 BaseEntity / §2 字段约定 / §5 Flyway / §6 索引
- [`backend-conventions.md`](../../conventions/backend-conventions.md) —
  §1–§6 通用约定
