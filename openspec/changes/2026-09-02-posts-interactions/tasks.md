# Tasks: posts-interactions

按依赖顺序执行；每步完成后跑一次 `cd backend && ./build-jar.bat` 验证编译。

## 1. Schema (Flyway)

- [x] `backend/src/main/resources/db/migration/V4__create_comments.sql`
- [x] `backend/src/main/resources/db/migration/V5__create_post_votes.sql`
- [x] `backend/src/main/resources/db/migration/V6__create_post_favorites.sql`

## 2. Entity

- [x] `posts/domain/Comment.java` — extends BaseEntity<Comment>；post / user / content / parentComment 关联
- [x] `posts/domain/VoteType.java` — enum {up, down}
- [x] `posts/domain/PostVote.java` — extends BaseEntity<PostVote>；post / user / voteType
- [x] `posts/domain/PostFavorite.java` — extends BaseEntity<PostFavorite>；post / user

## 3. Repository

- [x] `posts/domain/CommentRepository.java` — findActiveById / findTopLevelByPost (Page) / findRepliesByParent (LIMIT 50) / countActiveByPost / countRepliesByParent
- [x] `posts/domain/PostVoteRepository.java` — findActiveByPostAndUser / countActiveByPostAndType
- [x] `posts/domain/PostFavoriteRepository.java` — findActiveByPostAndUser / countActiveByPost / existsActiveByPostAndUser / findActiveByUser (Page, DESC by created_at)

## 4. DTO

- [x] `posts/dto/CommentVO.java` — record + `from(Comment)` 静态工厂；含 replyCount
- [x] `posts/dto/CommentPage.java` — record { items, total, page, pageSize }
- [x] `posts/dto/CreateCommentRequest.java` — `@NotBlank @Size(max=2000) content`, nullable parentCommentId
- [x] `posts/dto/VoteRequest.java` — `@NotNull VoteType voteType`
- [x] `posts/dto/VoteStatsVO.java` — record { upCount, downCount, userVote }
- [x] `posts/dto/FavoriteToggleVO.java` — record { favorited, favoriteCount }
- [x] `posts/dto/FavoritesPage.java` — record { items, total, page, pageSize }
- [x] **修改** `posts/dto/PostVO.java` — 新增 6 字段 + `from(Post, InteractionStats)` overload
- [x] `posts/dto/InteractionStats.java` — internal record 用于 service → PostVO 传参

## 5. Service

- [x] `posts/service/CommentService.java` — create (顶层 + 回复 + parentCommentId 校验) / listTopLevel (Page) / listReplies / softDelete (作者)
- [x] `posts/service/VoteService.java` — vote (三态切换 + PESSIMISTIC_WRITE) / stats (upCount + downCount + userVote)
- [x] `posts/service/FavoriteService.java` — toggle (软删 / 创建) / listMine (Page, JOIN posts)
- [x] **修改** `posts/service/PostService.java` — `get(id, viewerId, traceId)` 注入 InteractionStats

## 6. Controller

- [x] **修改** `posts/web/PostController.java` — 加 5 个 endpoint：
  - `GET /api/posts/{postId}/comments`
  - `POST /api/posts/{postId}/comments`
  - `GET /api/posts/{postId}/comments/{commentId}/replies`
  - `POST /api/posts/{postId}/vote`
  - `GET /api/posts/{postId}/votes`
  - `POST /api/posts/{postId}/favorite`
- [x] **新增** `posts/web/CommentController.java` — `DELETE /api/comments/{id}`（独立路径便于未来扩展）
- [ ] **修改** `posts/web/PostController.java` — 加 `GET /api/users/me/favorites`（归 PostController，与 spec endpoint 列表一致）

## 7. Test

- [x] `posts/CommentServiceTest.create_topLevel`
- [x] `posts/VoteServiceTest.vote_threeStates`
- [x] `posts/FavoriteServiceTest.toggle`

## 8. Verification

- [ ] `cd backend && ./build-jar.bat` 编译通过
- [ ] `mvn test`（带测试）通过
- [ ] 启动应用，Flyway V4/V5/V6 全部 apply
- [ ] `curl http://localhost:8080/v3/api-docs` 看到 7 个新 endpoint
- [ ] 用 DemoUserSeeder 的两个用户跑端到端：评论 / 投票三态 / 收藏 toggle / 我的收藏列表

## 实现偏差（2026-12-18 核对，代码实际状态）

> 34 项中 28 项完全落地。实现质量整体良好 —— Entity/DTO/Repository/Service 的方法名与签名基本逐条对齐。

### 部分完成

| 任务 | 实际实现 | 差异 |
|---|---|---|
| Controller `GET /api/users/me/favorites` | 落在**新增**的 `posts/web/FavoritesController.java`（`@RequestMapping("/api/users/me")` + `@GetMapping("/favorites")`） | 清单要求改 `PostController` 归其名下（其类级 `@RequestMapping("/api/posts")` 装不下该路径）；端点路径本身正确 |
| `CommentVO.from(Comment)` | 实际签名 `from(Comment c, long replyCount)` | 多一个入参、无单参重载 —— 属超集非缺失，`replyCount` 本就需外部查询填入 |

### 未做（均为环境阻塞，非代码缺失）

| 任务 | 原因 |
|---|---|
| `./build-jar.bat` 编译通过 | 环境无 maven、Docker daemon 未运行 → **后端从未编译过**。旁证：`backend/target/classes/db/migration/` 仅含 V1、V2 |
| `mvn test` 通过 | 同上。3 个测试文件均已存在（`CommentServiceTest` / `VoteServiceTest` / `FavoriteServiceTest`），但从未执行过 |
| Flyway V4/V5/V6 全部 apply | 需启动应用观察，三个脚本本身语法完整 |
| `curl /v3/api-docs` 见 7 个 endpoint | 需启动服务。静态可数到 **8 个**新映射（PostController 6 + CommentController 1 + FavoritesController 1），与"7 个"口径不一致 |
| DemoUserSeeder 端到端 | 需启动服务跑完整流程；`auth/bootstrap/DemoUserSeeder.java` 已存在 |

### 附带修正

- 清单里"加 5 个 endpoint"实为 6 条（tasks 笔误），实际 6 条齐全。
- `findRepliesByParent` 的 `LIMIT 50` 由 `CommentService.REPLY_PAGE_SIZE_CAP` + `PageRequest.of(0,50)` 实现，仓库 javadoc 写"由 controller 应用"属文档笔误。

---

## Dependency Order

```
1 (Schema) → 2 (Entity) → 3 (Repository) → 4 (DTO) → 5 (Service) → 6 (Controller) → 7 (Test) → 8 (Verify)
```

每步内可并行；步骤间严格串行。