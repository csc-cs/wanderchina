# Proposal: posts-interactions-frontend（帖子详情页社区互动前端集成）

> **Change**: posts-interactions-frontend
> **Version**: 1.0.0
> **Last Updated**: 2026-09-16
> **Module**: 社区 / 帖子详情页 / 评论·投票·收藏 前端集成
> **Priority**: P0
> **Workload**: ~1.5 人天（1 人 + AI 协作可压缩至 6-8 小时）
> **Related**: design.md / tasks.md / specs/posts-interactions-frontend/spec.md
> **依赖**: 2026-09-02-posts-interactions 后端 capability 已上线（Flyway V4/V5/V6 + 7 个 endpoint + PostVO 扩展 6 字段）

---

## Why

后端 `posts-interactions` capability（已落地于 2026-09-02）已暴露 7 个 HTTP 端点 + 在 `GET /api/posts/{id}` 响应中合并 `upCount / downCount / commentCount / favoriteCount / userVote / userFavorited` 6 字段。

但当前前端**只在 `app/demo/page.tsx` 有一份裸 fetch + 内联 state 的验证页**——demo 页不挂在 `app/community/post/[id]/page.tsx` 真实路由上、用户从 `/community` 列表点进帖子详情看不到任何点赞 / 评论 / 收藏 UI，等于"后端能调通，但用户用不到"。

需要把 7 个接口真正集成到 `/community/post/[id]` 详情页，让匿名 / 登录用户都能在帖子正文下方看到投票条、收藏按钮、评论列表+发布框。这是把后端能力"交付给用户"的关键收口 change。

**业务动机**：
- 投票条是首屏下方的视觉焦点，匿名用户点击 UP 跳登录 → 注册转化入口
- 收藏 toggle 是用户回到"我的收藏"的唯一入口；hook 先就绪，列表页后续 change 单做
- 评论区是帖子详情页停留时长的主要驱动力

**为何 OpenSpec 化**：
- 涉及 7 个新 React Query hook + 5 个新 React 组件 + 8 个新 fetch 包装 + 6 个新字段类型 + 1 个错误边界，多维度约束需要规范文档化
- 跨模块耦合：`PostDetailClient` 已有作者专属 `PostDetailActions`，新组件插入位置与作者专属组件的视觉协调需对齐
- 类型来源优先级（`types/api.d.ts` 自动生成 vs 手写 `types/posts.ts`）是项目级约定（`frontend-conventions.md §6`），不能由实现者随意决定

## What Changes

| 动作 | 路径 | 说明 |
|---|---|---|
| 新建 | `openspec/changes/2026-09-16-posts-interactions-frontend/proposal.md`（本文件） | OpenSpec 初始提案 |
| 新建 | `openspec/changes/2026-09-16-posts-interactions-frontend/design.md` | 前端集成单元内设计决策 |
| 新建 | `openspec/changes/2026-09-16-posts-interactions-frontend/tasks.md` | 前端集成实施任务分解 |
| 新建 | `openspec/changes/2026-09-16-posts-interactions-frontend/specs/posts-interactions-frontend/spec.md` | 5 个 Requirement + Scenario |
| 引用 | `openspec/specs/posts-interactions/spec.md` | 后端契约（不修改，仅作为字段 / endpoint 权威源） |
| 引用 | `openspec/conventions/frontend-conventions.md` | §1/§3/§4/§5/§6 强制约束 |

**保留（不重复）**：本 change 不重复定义 `posts-interactions/spec.md` 已写过的后端契约；仅在前端侧补 5 个 Requirement，引用后端字段 / endpoint 名做引用契约。

## Capabilities

### New Capabilities

- `posts-interactions-frontend`：把后端 `posts-interactions` 7 个 endpoint 集成到 `app/community/post/[id]/page.tsx` 详情页。包含以下 Requirement：
  - **详情页投票 UI**：anonymous / 已投 UP / 已投 DOWN 三态切换，复用 `usePostQuery` 自动 invalidate
  - **详情页收藏 toggle UI**：未收藏 / 已收藏两态 + 401 跳登录（复用 `useRequireAuth`）
  - **详情页评论区 UI**：顶层评论列表 + 回复展开 + 发布表单 + 作者软删
  - **React Query cache 一致性**：mutation onSuccess 后父 query 自动 invalidate，组件不调 refetch
  - **`GET /api/users/me/favorites` hooks 就绪**：endpoint hook 实现，**列表页 UI 留给后续 change**

### Modified Capabilities

- `posts-interactions`（2026-09-02 后端 spec）—— **不修改**，仅在前端 spec 中引用其 Requirement 与 endpoint 名

### 详细设计映射

| Capability Requirement | 后端契约（仅引用） | 前端设计来源 |
|---|---|---|
| 详情页投票 UI | `posts-interactions/spec.md §投票` + `§投票统计` | `design.md §Decision D1`（hooks + 组件） |
| 详情页收藏 toggle UI | `posts-interactions/spec.md §收藏 toggle` | `design.md §Decision D1`（hooks + 组件） |
| 详情页评论区 UI | `posts-interactions/spec.md §评论发布/查询/软删` | `design.md §Decision D1`（hooks + 组件） |
| React Query cache 一致性 | `posts-interactions/spec.md §Requirement: ApiResult` | `design.md §Decision D5`（mutation onSuccess 模式） |
| 我的收藏列表 hooks | `posts-interactions/spec.md §我的收藏列表` | `design.md §Decision D1`（hook + listMine 函数） |

## Impact

**新增**：

| 路径 | 用途 |
|---|---|
| `lib/api/posts-interactions.ts` | 8 个 fetch 包装：`listComments / createComment / listReplies / deleteComment / vote / getVoteStats / toggleFavorite / listMyFavorites` |
| `hooks/useComments.ts` | `useCommentsQuery / useCreateCommentMutation / useDeleteCommentMutation` |
| `hooks/useVotes.ts` | `useVoteStatsQuery / useVoteMutation` |
| `hooks/useFavorites.ts` | `useFavoriteToggleMutation / useMyFavoritesQuery` |
| `components/posts/CommentList.tsx` | 顶层评论列表 + 回复展开 + 软删按钮 |
| `components/posts/CommentComposer.tsx` | 评论 / 回复发布框（含字数 / 提交态） |
| `components/posts/CommentSection.tsx` | 评论区容器（List + Composer + Loading + Empty） |
| `components/posts/VoteBar.tsx` | UP / DOWN 按钮 + 数字 + 当前态高亮 |
| `components/posts/FavoriteToggle.tsx` | ★ / ☆ 按钮 + count + 401 跳登录 |
| `openspec/changes/2026-09-16-posts-interactions-frontend/specs/posts-interactions-frontend/spec.md` | 5 个 Requirement |

**修改**：

| 路径 | 改动 |
|---|---|
| `app/community/post/[id]/PostDetailClient.tsx` | 在 `PostBody` 之后、`PostDetailActions` 之前插入 `<VoteBar>` `<FavoriteToggle>` `<CommentSection>` 三个组件 |
| `types/posts.ts` | `PostVO` 不扩展新字段；新字段从 `types/api.d.ts`（`npm run generate:api` 自动生成）取，避免双源 |

**不影响**：

- `app/community/PostListClient.tsx`（列表页）—— PostCard 是否显示交互数字**留给后续 change**
- `app/community/post/[id]/edit/*`（作者编辑页）
- 任何 npm / maven 依赖
- `backend/` 任何 Java / SQL
- 后端 `posts-interactions/spec.md` 任何内容
- `app/demo/page.tsx`（demo 页作为回归 smoke 保留，不删）

**团队影响**：

- 详情页组件树深度 +3（VoteBar / FavoriteToggle / CommentSection），需关注 RSC vs client boundary（全部以 `'use client'` 标注，因含 useState / useEffect / React Query）
- `useRequireAuth` 是跨 capability 共享 hook（auth-frontend-prod），新增依赖其保持现状
- `types/api.d.ts` 在跑 `npm run generate:api` 后会被覆盖一次，提示团队"该文件为自动生成，勿手改"

---

## 团队评审清单（Acceptance Criteria）

- [ ] 5 个 Requirement 覆盖后端 `posts-interactions` 7 个 endpoint 的前端集成（投票 2 + 收藏 toggle 1 + 评论 4）+ cache 一致性
- [ ] `openspec validate 2026-09-16-posts-interactions-frontend --strict` 通过
- [ ] `openspec status --change 2026-09-16-posts-interactions-frontend` 显示 `4/4 artifacts complete`
- [ ] `lib/api/posts-interactions.ts` 8 个函数全部封装 fetch + 解析 `ApiResult` envelope + 抛 `ApiError`，**无组件直接调 fetch**
- [ ] `types/posts.ts` 不扩展 6 字段；6 字段全部从 `types/api.d.ts` 取（`npm run generate:api` 自动生成已落地）
- [ ] 3 个新 React Query mutation 文件均含 `qc.invalidateQueries({ queryKey: KEYS.detail(postId) })`，组件**不**调 `refetch()`
- [ ] Scenario WHEN / THEN / AND 字段统一英文
- [ ] 不修改 `posts-interactions/spec.md`、`types/posts.ts`（除可能的 re-export）、`hooks/usePosts.ts`

---

**版本**: 1.0.0
**最后更新**: 2026-09-16
**关联能力**: `posts-interactions`（2026-09-02 后端）/ `real-auth-backend`（JWT 来源）/ `posts-backend`（Post 主契约）