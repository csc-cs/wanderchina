# Design: posts-interactions-frontend（前端集成单元内设计决策）

> **Change**: posts-interactions-frontend
> **Version**: 1.0.0
> **Last Updated**: 2026-09-16
> **Related**: proposal.md / tasks.md / specs/posts-interactions-frontend/spec.md
> **跨约束继承自**: `openspec/conventions/frontend-conventions.md` §1/§3/§4/§5/§6

---

## Context

- 本 change 是 `posts-interactions` 后端 capability（2026-09-02）的**前端落地单元**
- 后端契约已在 [`openspec/specs/posts-interactions/spec.md`](../../specs/posts-interactions/spec.md) 锁定（7 endpoint + 6 字段 + ApiResult envelope）
- 本 change 不重定义后端字段 / endpoint / 错误码，仅在前端侧落地：组件 + hooks + lib/api 封装 + 类型生成
- 现有详情页 `app/community/post/[id]/PostDetailClient.tsx` 主体由 server component + client component 组成，新增 3 个 client 组件插入在 `PostBody` 后

## Goals / Non-Goals

**Goals:**

- 在 `/community/post/[id]` 详情页正文下方显示投票条（UP / DOWN + 数字 + 当前态高亮）
- 显示收藏按钮（★ / ☆ + count），匿名用户点击跳登录（复用 `useRequireAuth`）
- 显示评论区（顶层评论分页 + 回复展开 + 发布表单 + 作者软删）
- React Query mutation onSuccess 自动 invalidate 父 query，组件**不调** `refetch()`
- 8 个新 fetch 全部封装在 `lib/api/posts-interactions.ts`，组件**禁止直接 fetch**
- `npm run generate:api` 跑通，`types/api.d.ts` 含 6 字段 + 7 DTO

**Non-Goals:**

- 不做评论 Markdown 渲染（content 仍为 raw Markdown，前端用纯文本 `<p>` 展示，渲染策略留给后续 change）
- 不做 `@mention` 解析与通知推送
- 不做评论 / 投票 / 收藏的实时 WebSocket 推送
- 不做**列表页 `PostCard` 显示交互数字**（PostVO 列表端点同步问题留待后续 change 决策，本 change 不修改 `app/community/PostListClient.tsx`）
- 不做"我的收藏"列表页 UI（仅 hooks + lib/api 函数就绪，UI 留给后续 change）
- 不做评论编辑（与后端 spec 一致：发布后仅软删）
- 不引入新 npm 依赖（React Query / lucide-react 已在 package.json）

## Decisions

### Decision 1: 拆 4 个 hooks 文件 + 1 个 lib/api 文件

**Context**: 7 个新 endpoint 涉及 3 类资源（评论 / 投票 / 收藏），按资源拆 hooks 文件便于后续维护与 tree-shaking。

**Decision**:

- `lib/api/posts-interactions.ts`：8 个纯函数封装 fetch + 解析 `ApiResult` envelope + 抛 `ApiError`（同 `lib/api/posts.ts` 模式）
- `hooks/useComments.ts`：3 个 hook（`useCommentsQuery` / `useCreateCommentMutation` / `useDeleteCommentMutation`）
- `hooks/useVotes.ts`：2 个 hook（`useVoteStatsQuery` / `useVoteMutation`）
- `hooks/useFavorites.ts`：2 个 hook（`useFavoriteToggleMutation` / `useMyFavoritesQuery`）

**Rationale**:
- 与 `hooks/usePosts.ts` 同款按资源拆文件惯例
- React Query keys 集中在各自 hooks 文件内（`KEYS.comments.list / KEYS.detail` 等），避免跨文件耦合
- `useMyFavoritesQuery` 本 change 只暴露 hook，UI 留给后续 change

**Alternatives Considered**:
- 单 `hooks/usePostsInteractions.ts` 集中 7 hook → **拒绝**（文件过大，单一关注点违反）
- 不抽 `lib/api`，hooks 直接 fetch → **拒绝**（违反 `frontend-conventions.md §4` 硬约束）

### Decision 2: 类型来源 = `npm run generate:api` 自动生成

**Context**: 后端 `PostVO` 新增 6 字段 + 7 个新 DTO（`CommentVO` / `VoteStatsVO` / `FavoriteToggleVO` / `CreateCommentRequest` / `VoteRequest` / `CommentPage` / `FavoritesPage`）。

**Decision**:

- `types/api.d.ts` 通过 `npm run generate:api`（openapi-typescript 读 `http://localhost:8080/v3/api-docs`）自动生成
- `types/posts.ts` 中的手写 `PostVO` **不扩展** 6 字段；如需在 hooks 中引用，用 `type ApiPostVO = components['schemas']['PostVO']` 类型别名（与 openapi-typescript 生成风格一致）
- 新组件 props 类型（`VoteStats` / `Comment`）直接复用 `api.d.ts` 的 schema

**Rationale**:
- 符合 `frontend-conventions.md §6` 优先级（自动生成 > 手写 > 内联）
- 避免"手写与后端漂移"，新增 / 删除字段后跑一次 `generate:api` 即同步
- 与 `types/posts.ts` 已有的 `PostVO` 不重复定义

**Alternatives Considered**:
- 手动扩展 `types/posts.ts` 加 6 字段 → **拒绝**（违反 §6 优先级，且容易与 api.d.ts 漂移）
- 全部用 `components['schemas']['*']` 内联 → **拒绝**（可读性差，且 props 名称无类型补全）

### Decision 3: 复用 `useRequireAuth` 处理"匿名点击跳登录"

**Context**: 投票 / 收藏 / 评论都需要 JWT；匿名用户点击应跳 `/login?redirect=<encoded>`，不弹错误。

**Decision**:

- `VoteBar` / `FavoriteToggle` / `CommentComposer` 在按钮 `onClick` 第一行调用 `useRequireAuth()`
- `useRequireAuth` 内部 `useEffect` 检测 `!user && hydrated` → `router.replace(\`/login?redirect=${encodeURIComponent(pathname)}\`)`
- **不**在 hooks mutation 内做判断（mutation 只在 onClick 触发后跑；若未登录 useRequireAuth 已先 redirect）

**Rationale**:
- `useRequireAuth` 已在 `hooks/useRequireAuth.ts` 落地，是 auth-frontend-prod capability 的产物
- 在组件层面拦截，避免污染 hooks 层（hooks 应只关心"已登录用户的 mutation"）
- 与 `app/login/page.tsx` 已登录反向 redirect逻辑对称

**Alternatives Considered**:
- hooks 内 401 错误触发 redirect → **拒绝**（错误处理路径与登录引导路径混在一起，难测）

### Decision 4: 拆 5 个组件文件而非 3 个

**Context**: 评论区是详情页最大的新功能区，内含"列表 + 回复展开 + 发布 + 软删"多种交互。

**Decision**:

- `components/posts/CommentList.tsx`：仅渲染顶层评论列表 + "查看回复" 按钮 + 软删按钮 + 回复展开区
- `components/posts/CommentComposer.tsx`：发布表单（textarea + 字数 + 提交 + 取消回复）
- `components/posts/CommentSection.tsx`：容器（`useCommentsQuery` + 加载态 + 空态 + `<CommentList>` + `<CommentComposer>`）
- `components/posts/VoteBar.tsx`：UP/DOWN 按钮
- `components/posts/FavoriteToggle.tsx`：收藏按钮

**Rationale**:
- `page.tsx < 30 行` 约束（`frontend-conventions.md §1`）：拆细才能保证 PostDetailClient 不超
- 5 个组件各自独立可测（`CommentList` 可独立 snapshot，Composer 可独立 snapshot）
- 单一关注点：List 只读、Composer 只写、Section 编排

**Alternatives Considered**:
- 单 `CommentSection.tsx` 含全部逻辑 → **拒绝**（文件 > 200 行，违反 §1 page.tsx < 30 行约束的精神）
- 把 VoteBar / FavoriteToggle 合并为 `PostInteractionBar.tsx` → **拒绝**（投票与收藏语义不同，复用率低，拆开更易扩展）

### Decision 5: mutation onSuccess 自动 invalidate，组件不调 refetch

**Context**: `hooks/usePosts.ts` 现有模式：`useUpdatePostMutation` 在 `onSuccess` 内 `qc.setQueryData + invalidateQueries`，调用方不调 `refetch()`。

**Decision**:

- `useCreateCommentMutation` onSuccess → `qc.invalidateQueries({ queryKey: KEYS.comments.list(postId) })` + `qc.invalidateQueries({ queryKey: KEYS.posts.detail(postId) })`（让 PostVO.commentCount 自动重算）
- `useDeleteCommentMutation` onSuccess → 同上
- `useVoteMutation` onSuccess → `qc.invalidateQueries({ queryKey: KEYS.posts.detail(postId) })`（VoteStatsVO 替代品）
- `useFavoriteToggleMutation` onSuccess → `qc.invalidateQueries({ queryKey: KEYS.posts.detail(postId) })`

**Rationale**:
- 与现有 `useUpdatePostMutation` 同款，调用方零成本
- `usePostQuery` 的 `staleTime: 5min` 让"用户停留期间数字滞后"成为可接受 UX（首次显示可能 stale，但用户点投票后 onSuccess 立即 invalidate）

**Alternatives Considered**:
- 用 `qc.setQueryData` 精确写入新值 → **拒绝**（post detail 的 6 字段关联较多，setQueryData 易漏字段；invalidate 是最保守正确的策略）
- 组件手动 `refetch()` → **拒绝**（违反 PostDetailActions 已建立的反模式）

## Risks / Trade-offs

| Risk | Impact | Mitigation |
|---|---|---|
| `npm run generate:api` 跑通需后端服务在线 | 离线开发受阻 | 在 tasks.md 阶段 5 列为前置条件；CI 不依赖该命令 |
| 评论嵌套回复层级无限 | UI 视觉崩溃 | 后端 spec 已限制 replies 最多 50 条；前端 "查看回复" 默认折叠，点击展开 |
| 投票条匿名点击跳登录后返回 | 用户预期"投过但消失了" | `useRequireAuth` redirect URL 含当前 `pathname`，登录成功后跳回，`<VoteBar>` 自动重渲染读取 userVote |
| 我的收藏列表 hook 写了但 UI 不用 | 看似 dead code | 在 design.md 与 spec.md 显式标注"hook 已就绪，UI 留给后续 change"；避免后续读者误删 |
| 5 个新组件全部 `'use client'`，增加 client bundle | LCP / TBT 受影响 | 列表与详情页本身就是 client component（已有 PostDetailClient），新增 +3 组件 bundle 增量 < 5KB gzip（估算） |
| PostVO 6 字段在 api.d.ts 而 PostCard 不读 | 类型不一致风险 | `types/posts.ts` 的 `PostVO` 与 api.d.ts 的 `PostVO` 字段集本 change **不重叠**（手写版 11 字段 + 自动版 17 字段），避免误用 |

## 与跨约束的对接

| 跨约束（frontend-conventions） | 本 change 落地方式 |
|---|---|
| §1 目录边界（page.tsx < 30 行） | `PostDetailClient` 插入 3 个 `<Xxx />` 标签，不写业务逻辑 |
| §2 'use client' 边界 | 5 个新组件全部 `'use client'`（含 useState / useEffect / React Query）；`PostDetailClient` 现状已是 client |
| §3 状态管理（React Query） | 7 个新 hook 全部用 React Query，与现有 `usePosts.ts` 一致 |
| §4 后端调用模式（lib/api/<module>.ts） | 新建 `lib/api/posts-interactions.ts`，8 个函数封装 fetch + envelope 解析 + ApiError；组件**禁止直接 fetch** |
| §5 组件结构（一文件一组件，default export，interface XxxProps） | 5 个新组件均遵循；类型从 api.d.ts 取 |
| §6 类型来源优先级（自动生成 > 手写） | 6 字段 + 7 DTO 来自 `types/api.d.ts`，不手写 |
| §7 命名 | Hooks `use<Xxx>.ts` / API `<verb><Entity>`（listComments/createComment 等） / 常量 `SCREAMING_SNAKE_CASE` |

---

**版本**: 1.0.0
**最后更新**: 2026-09-16
**关联**: `proposal.md` / `tasks.md` / `specs/posts-interactions-frontend/spec.md` / `posts-interactions/spec.md` / `frontend-conventions.md`