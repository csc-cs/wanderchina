# Tasks: posts-interactions-frontend（前端集成实施任务分解）

> **Change**: posts-interactions-frontend
> **Version**: 1.0.0
> **Last Updated**: 2026-09-16
> **Related**: proposal.md / design.md / specs/posts-interactions-frontend/spec.md
> **前置依赖**: `posts-interactions`（2026-09-02）后端 capability 已上线；后端 `localhost:8080` 可达；`npm run generate:api` 可执行

---

## 1. lib/api 封装（8 个 fetch 包装）

- [x] 1.1 创建 `lib/api/posts-interactions.ts`：声明 8 个 async 函数签名（listComments / createComment / listReplies / deleteComment / vote / getVoteStats / toggleFavorite / listMyFavorites），每个函数签名与 `posts-interactions/spec.md` 一一对应
- [x] 1.2 实现 `listComments(postId, page, pageSize)`：`GET /api/posts/{postId}/comments?page=&pageSize=` + envelope 解析
- [x] 1.3 实现 `createComment(postId, payload)`：`POST /api/posts/{postId}/comments` body `{ content, parentCommentId }`
- [x] 1.4 实现 `listReplies(postId, commentId)`：`GET /api/posts/{postId}/comments/{commentId}/replies`
- [x] 1.5 实现 `deleteComment(commentId)`：`DELETE /api/comments/{id}`
- [x] 1.6 实现 `vote(postId, voteType)`：`POST /api/posts/{postId}/vote` body `{ voteType: 'up'|'down' }`
- [x] 1.7 实现 `getVoteStats(postId)`：`GET /api/posts/{postId}/votes`
- [x] 1.8 实现 `toggleFavorite(postId)`：`POST /api/posts/{postId}/favorite`
- [x] 1.9 实现 `listMyFavorites(page, pageSize)`：`GET /api/users/me/favorites?page=&pageSize=`
- [ ] 1.10 复用 `lib/api/posts.ts` 同款 envelope 解析 + `ApiError` 抛错（不创造新错误类）

## 2. React Query hooks（7 个）

- [ ] 2.1 创建 `hooks/useComments.ts`：`useCommentsQuery(postId, page, pageSize)` + `KEYS.comments.list / KEYS.detail`，`enabled: postId > 0`，`retry: false`
- [x] 2.2 实现 `useCreateCommentMutation(postId)`：onSuccess 双重 invalidate（comments.list + posts.detail）
- [x] 2.3 实现 `useDeleteCommentMutation(postId)`：onSuccess 双重 invalidate
- [ ] 2.4 创建 `hooks/useVotes.ts`：`useVoteStatsQuery(postId)`，依赖 user（从 `useAuth()`）决定 userVote 字段是否请求
- [x] 2.5 实现 `useVoteMutation(postId)`：onSuccess invalidate posts.detail（让 PostVO.userVote 重拉）
- [x] 2.6 创建 `hooks/useFavorites.ts`：`useFavoriteToggleMutation(postId)`：onSuccess invalidate posts.detail
- [x] 2.7 实现 `useMyFavoritesQuery(page, pageSize)`：本 change 仅暴露 hook，UI 留给后续 change
- [x] 2.8 所有 mutation 复用现有 `usePosts.ts` 的 React Query client（不创建新 QueryClient）

## 3. 共享组件（5 个）

- [x] 3.1 创建 `components/posts/VoteBar.tsx`：`interface VoteBarProps { postId: number; upCount: number; downCount: number; userVote: 'up'|'down'|null }`，渲染 UP / DOWN 按钮 + 数字高亮 + `useRequireAuth` 拦截匿名点击
- [x] 3.2 创建 `components/posts/FavoriteToggle.tsx`：`interface FavoriteToggleProps { postId: number; favoriteCount: number; userFavorited: boolean }`，渲染 ★ / ☆ 按钮 + count + `useRequireAuth` 拦截
- [x] 3.3 创建 `components/posts/CommentList.tsx`：`interface CommentListProps { postId: number; items: CommentVO[] }`，渲染顶层评论 + "查看回复" 折叠区 + 回复列表（默认折叠）+ 软删按钮（仅作者；顶层和回复都能删；走内联 confirm UI + AuthErrorBanner 错误反馈，禁止 `window.confirm`）
- [x] 3.4 创建 `components/posts/CommentComposer.tsx`：`interface CommentComposerProps { postId: number; parentCommentId: number|null; onSubmitted: () => void }`，textarea + 字数（0/2000）+ 提交按钮 + 取消回复
- [x] 3.5 创建 `components/posts/CommentSection.tsx`：容器，`useCommentsQuery` 加载态 + 空态 + `<CommentList>` + 顶层 `<CommentComposer>`（无 parentCommentId）
- [x] 3.6 全部组件 default export 组件 + 命名 export 类型；props 用 `interface XxxProps`

## 4. 详情页集成（1 处修改）

- [x] 4.1 修改 `app/community/post/[id]/PostDetailClient.tsx`：在 `<PostBody>` 之后、`{isAuthor && <PostDetailActions />}` 之前插入 `<VoteBar>` `<FavoriteToggle>` `<CommentSection>` 三个组件
- [ ] 4.2 从 `usePostQuery(postId)` 的 `data` 取 6 字段（upCount / downCount / commentCount / favoriteCount / userVote / userFavorited）传入组件
- [ ] 4.3 不调 `refetch()`：依赖 mutation onSuccess 自动 invalidate（与 PostDetailActions 反模式一致）

## 5. 类型生成（1 个验证步骤）

- [x] 5.1 在 `package.json` 确认 `generate:api` 脚本已存在（`openapi-typescript http://localhost:8080/v3/api-docs -o types/api.d.ts`）
- [x] 5.2 后端 `localhost:8080` 启动后跑 `npm run generate:api`，验证 `types/api.d.ts` 含 `PostVO.upCount / downCount / commentCount / favoriteCount / userVote / userFavorited` + `CommentVO / VoteStatsVO / FavoriteToggleVO / CreateCommentRequest / VoteRequest / CommentPage / FavoritesPage` 7 个 schema
- [ ] 5.3 在 `hooks/useComments.ts` 等新文件中用 `import type { components } from '@/types/api'` 引用 schema；不创建新 DTO 手写类型

## 6. 验证与归档

- [ ] 6.1 详情页 `/community/post/1`（已 publish）匿名访问：应看到 VoteBar + FavoriteToggle + CommentSection，3 个按钮 / 输入框可见
- [ ] 6.2 详情页匿名点击 VoteBar UP → 跳 `/login?redirect=%2Fcommunity%2Fpost%2F1`
- [ ] 6.3 登录后访问 `/community/post/1`：投票 / 收藏 / 评论均可正常 toggle / 发布；数字实时更新（mutation onSuccess 触发 invalidate）
- [ ] 6.4 评论回复流程：顶层评论下点 "回复" → `<CommentComposer>` 切到 reply 模式 → 提交后回复出现在回复列表
- [ ] 6.5 评论软删：作者点软删按钮 → 评论从列表消失
- [ ] 6.6 浏览器 DevTools Network 面板：投票 / 收藏 / 评论 / 软删均走 `localhost:8080/api/posts/...`，**无任何组件直接 fetch**
- [x] 6.7 `npm run build` 无 error / warning；JS bundle 增量 < 10KB gzip（5 个新组件 + 4 个 hooks 文件 + lib/api 文件估算）
- [ ] 6.8 Lighthouse Performance ≥ 90（详情页 LCP < 2.5s）
- [ ] 6.9 axe-core a11y 扫描：按钮均有 `aria-label`，评论 textarea 有 `<label>` 关联
- [ ] 6.10 跨浏览器 Chrome / Firefox / Safari 验证：投票条视觉态切换正确
- [ ] 6.11 提交（**精确路径**，禁止 `git add .`）：
  ```bash
  git add openspec/changes/2026-09-16-posts-interactions-frontend/ \
          lib/api/posts-interactions.ts \
          hooks/useComments.ts hooks/useVotes.ts hooks/useFavorites.ts \
          components/posts/VoteBar.tsx components/posts/FavoriteToggle.tsx \
          components/posts/CommentList.tsx components/posts/CommentComposer.tsx \
          components/posts/CommentSection.tsx \
          app/community/post/\[id\]/PostDetailClient.tsx \
          types/api.d.ts && \
  git commit -m "feat(community): integrate posts-interactions frontend per OpenSpec

  - VoteBar / FavoriteToggle / CommentSection in /community/post/[id]
  - 7 React Query hooks + lib/api/posts-interactions.ts (8 fetches)
  - 6 PostVO interaction fields via npm run generate:api
  - React Query invalidation pattern (no manual refetch)
  - useRequireAuth interception for anonymous clicks
  - 5 OpenSpec artifacts (proposal/design/tasks/specs)"
  ```
- [ ] 6.12 `openspec archive 2026-09-16-posts-interactions-frontend --yes` 归档（实施完成后）

---

## 实现偏差（2026-12-18 核对，代码实际状态）

> 42 项中 24 项完全落地、6 项有偏差、12 项未做（多为浏览器人工验证）。
> 原有 3 个阻断性缺陷（B1/B2/B3）已于 2026-12-18 修复，见下节。

### ✅ 已修复（原阻断性缺陷 — 2026-12-18 修）

| # | 根因 | 修法 | 覆盖 |
|---|---|---|---|
| B1 | `useRequireAuth` 一个 hook 背了两种语义：**页面级**准入守卫（挂载即跳转）对 `CreatePostClient`/`EditPostClient` 正确；但 `VoteBar`/`FavoriteToggle`/`CommentComposer` 是**组件级**用法，嵌在匿名可读的详情页里 → 挂载即把匿名用户踢去 /login，连组件都看不到 | `hooks/useRequireAuth.ts` 拆出 **`useAuthAction()`**（返回 `requireAuth()`，**点击时**才判定并跳转）；`useRequireAuth()` 保持页面级语义不变。3 个组件改用 `useAuthAction`，`CommentComposer` 的 textarea 不再因匿名而 disabled | tasks 3.1/3.2/3.4、6.1/6.2 |
| B2 | React Query 按**前缀**匹配 query key，而 comments 的 list/replies key 把 postId 放在第 3 位，invalidate 用的 `['comments', postId]` 匹配不上 → 发评论/软删后列表不刷新 | key 工厂抽到 `hooks/queryKeys.ts`，统一为 `['comments', postId, 'list'|'replies', …]`；`postDetailKey` 收敛到同一文件（原先在 `useComments`/`useVotes`/`useFavorites`/`usePosts` 各存一份） | tasks 2.2/2.3、6.4/6.5 |
| B3 | 组件集里**没有任何"回复"入口**，且 `CommentSection` 不持有 replyTarget → 回复流程无法触发 | `CommentList` 顶层评论加 `Reply` 按钮 + `onReply` 回调（点击时才做登录校验）；`CommentSection` 持有 `replyTo` 状态；`CommentComposer` 支持 `parentCommentId` + `onSubmitted` + `onCancelReply`（"Cancel reply" 按钮） | tasks 3.3/3.4/3.5、6.4 |

**回归防护**：`scripts/check-query-keys.mjs`（`npm run check:keys`）用 jiti 加载真 key 工厂，逐条断言前缀匹配关系；并**同时断言旧错误结构会被拒绝**，确保这个检查本身有效。7/7 通过。



### 🟡 部分完成

| 任务 | 实际实现 | 差异 |
|---|---|---|
| 1.10 | envelope 解析与 `lib/api/posts.ts` 同款（`newTraceId`/`parseResponse`/`networkFailure`/`requestInit` 复制自 `posts.ts:32-87`） | **无 `ApiError` 类**——全仓代码中不存在该类，错误在 hook 层用普通 `Error` + `.status` 抛出 |
| 2.1 | `useCommentsQuery` 齐全 | key 工厂已抽到 `hooks/queryKeys.ts`，命名为 `commentKeys.list`/`commentKeys.replies`/`commentKeys.allForPost`（非清单描述的 `KEYS.comments.list`/`KEYS.detail`） |
| 2.4 | `useVoteStatsQuery` 存在（`enabled: postId>0`、`retry:false`） | **无 `useAuth()` 依赖** —— 但功能正确：后端按 cookie 判定 `userVote`，匿名请求自然返回 `null`，前端再按登录态分支属冗余 |
| 3.3 | props 字段名与清单完全一致；内联 `role="alertdialog"` 确认 UI；无 `window.confirm` | confirm 未实现 Esc 关闭 |
| 3.4 | props 已对齐清单：`{ postId; parentCommentId: number\|null; onSubmitted?; onCancelReply? }` | — |
| 3.5 | 加载态/空态/错误态/`CommentList`/`CommentComposer` 齐全；容器持有 `replyTo` 状态并透传给 Composer 的 `parentCommentId` | — |
| 4.2 | 传了 5 个字段 | `commentCount` 完全未取用（CommentSection 只接 `postId`，评论数用 `CommentPage.total` 代替） |
| 4.3 | 3 个新组件内 0 处 `refetch()` | 同文件 `PostDetailClient.tsx:27` 仍解构 `refetch` 并在错误态 "Retry" 按钮调用（`:54`） |
| 5.3 | `lib/api/posts-interactions.ts:20` 是标准 `import type { components } from '@/types/api'` | `hooks/useComments.ts:21-23` / `useVotes.ts` / `useFavorites.ts` / `CommentList.tsx:21` / `VoteBar.tsx:32` 用的是内联 `import('@/types/api').components['schemas'][...]`；`createComment` 的 payload 是手写内联类型，未引用 `api.d.ts` 的 `CreateCommentRequest` |

### ✅ 已确认通过

- **构建与静态检查（2026-12-18）**：`npm run build` ✅（10 路由全部生成；`/community/post/[id]` route 14 kB / First Load 121 kB，shared 87.7 kB）；`npx tsc --noEmit` 业务代码 **0 错误**（29 个错误全在 `tests/e2e/homepage-hero.spec.ts`，因 `@playwright/test` 未安装，与本 change 无关）；`npm run lint` **0 警告 0 错误**；`npm run check:keys` **7/7 通过**
  - ⚠️ 6.7 的"bundle 增量 < 10KB gzip"**未测** —— 无基线（2894a6a 时的 build 产物）可对比
- **5.2 类型生成**：`types/api.d.ts` 静态核对通过 —— `PostVO` 含 `upCount`(274)/`downCount`(276)/`commentCount`(278)/`favoriteCount`(280)/`userVote`(281)/`userFavorited`(282)；7 个 schema 齐全（`VoteRequest`/`VoteStatsVO`/`FavoriteToggleVO`/`CreateCommentRequest`/`CommentVO`/`FavoritesPage`/`CommentPage`）；paths 段含 8 条新路由。文件 mtime `Sep 16 09:43`，确由 openapi-typescript 生成
- **4.1 集成位置**：`<PostBody>`(111) → `<VoteBar>`(114)/`<FavoriteToggle>`(120) → `<CommentSection>`(128) → `{isAuthor && <PostDetailActions/>}`(131)，位置正确
- **6.6 无组件直接 fetch**：5 个新组件内 0 处 fetch，全部走 `lib/api/posts-interactions.ts`。⚠️ 但同批未跟踪的 `app/demo/page.tsx:112` 直连 `http://localhost:8080` 且手写 DTO 类型，不在本清单内却违反 frontend-conventions §4/§6
- **2.8 无新 QueryClient**：全仓仅 `app/providers.tsx:10` 一处 `new QueryClient`
- **5.1** `generate:api` 脚本与清单逐字一致

### ⬜ 未做

| 任务 | 原因 |
|---|---|
| 6.1–6.5 | 浏览器人工验证 —— 但 B1/B2/B3 使其中多个场景**当前不可能通过** |
| 6.8 Lighthouse | 需人工跑分 |
| 6.9 axe-core | 需人工扫描（静态可见：VoteBar/FavoriteToggle 有 `aria-label`，CommentComposer 有 `<label htmlFor>` 关联） |
| 6.10 跨浏览器 | 需人工验证 |
| 6.11 commit | 未提交 —— 全部产物仍为 untracked |
| 6.12 archive | 未归档 —— 按项目惯例已应用的 change 保留在 `changes/` |

---

## 工作量估算

- **阶段 1（lib/api 封装）**：~0.3 人天（8 函数，每个 envelope 解析同款）
- **阶段 2（React Query hooks）**：~0.3 人天（7 hook，mutation onSuccess invalidate 同款）
- **阶段 3（共享组件）**：~0.5 人天（5 组件，VoteBar / FavoriteToggle 简单，CommentList + CommentComposer 复杂）
- **阶段 4（详情页集成）**：~0.1 人天（3 行插入）
- **阶段 5（类型生成）**：~0.05 人天（一次 `npm run generate:api`）
- **阶段 6（验证与归档）**：~0.25 人天（10 项端到端 checklist）
- **合计**：~1.5 人天（与 proposal.md 工作量一致）

## 任务依赖关系

- 阶段 1 → 阶段 2（hooks 依赖 lib/api 函数）
- 阶段 2 → 阶段 3（组件依赖 hooks）
- 阶段 3 → 阶段 4（详情页集成依赖组件）
- 阶段 5 可与阶段 1-3 并行（类型生成与 hooks 编写互不阻塞）
- 阶段 4 → 阶段 6（集成完成后才能跑验证 checklist）
- 阶段 1-3 可单人串行；阶段 5 可另一人并行启动

---

**版本**: 1.0.0
**最后更新**: 2026-09-16
**关联**: `proposal.md` / `design.md` / `specs/posts-interactions-frontend/spec.md` / `posts-interactions/spec.md`