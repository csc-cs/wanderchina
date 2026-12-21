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

- [x] `cd backend && ./build-jar.bat` 编译通过
- [x] `mvn test`（带测试）通过
- [x] 启动应用，Flyway V4/V5/V6 全部 apply
- [x] `curl http://localhost:8080/v3/api-docs` 看到 7 个新 endpoint
- [x] 用新注册用户跑端到端：评论 / 投票三态 / 收藏 toggle / 我的收藏列表（2026-12-18 验证时用的是新注册账号而非 DemoUserSeeder 的两个种子用户）

## 实现偏差（2026-12-18 核对，代码实际状态）

> 34 项中 33 项完全落地。实现质量整体良好 —— Entity/DTO/Repository/Service 的方法名与签名基本逐条对齐。
> **后端已于 2026-12-18 首次完成编译、测试与端到端验证**（此前从未构建过）。

### 部分完成

| 任务 | 实际实现 | 差异 |
|---|---|---|
| Controller `GET /api/users/me/favorites` | 落在**新增**的 `posts/web/FavoritesController.java`（`@RequestMapping("/api/users/me")` + `@GetMapping("/favorites")`） | 清单要求改 `PostController` 归其名下（其类级 `@RequestMapping("/api/posts")` 装不下该路径）；端点路径本身正确 |
| `CommentVO.from(Comment)` | 实际签名 `from(Comment c, long replyCount)` | 多一个入参、无单参重载 —— 属超集非缺失，`replyCount` 本就需外部查询填入 |

### 验证记录（2026-12-18）

| 项 | 结果 |
|---|---|
| `./build-jar.bat` 编译通过 | ✅ BUILD SUCCESS（16.8s）。jar 内含 Flyway V1–V6 全部迁移 + 36 个 posts class |
| `mvn test` 通过 | ✅ **19 个测试全绿，BUILD SUCCESS**（CommentServiceTest 1 / FavoriteServiceTest 1 / PostServiceTest 14 / PostWriteRateLimitTest 2 / VoteServiceTest 1） |
| Flyway V4/V5/V6 全部 apply | ✅ `Current version of schema "public": 6`，`No migration necessary` |
| `curl /v3/api-docs` 见新 endpoint | ✅ 静态 8 个（PostController 6 + CommentController 1 + FavoritesController 1），比清单的"7 个"多 1 个 —— 清单口径笔误 |
| 端到端（评论 / 投票三态 / 收藏 / 我的收藏） | ✅ **curl 验证 46/46 全通过** |

### 验证中发现并修复的缺陷

| 缺陷 | 根因 | 修法 |
|---|---|---|
| `post_votes_post_id_user_id_key` 唯一约束冲突 | 取消投票走**软删**，行仍占着 `UNIQUE(post_id, user_id)` 键 → 取消后再投票必崩 | 投票/收藏取消改为**物理删除**（`em.remove`）。投票与收藏是状态而非历史，无需留痕；唯一约束天然成立 |
| `post_favorites` 同样的冲突 | 同上（FavoriteService 同构代码） | 同上 |
| `HttpMessageNotReadableException` → 500 | GlobalExceptionHandler 缺 handler，落到 catch-all | 补 400 handler（JSON 解析失败是客户端错误） |
| `MethodArgumentTypeMismatchException` → 500 | 同上（如 `GET /api/posts/abc`） | 补 400 handler |
| `NoResourceFoundException` → 500 | 同上（如 `GET /api/posts/` 空路径被当静态资源找） | 补 404 handler |

### 附带修正

- 清单里"加 5 个 endpoint"实为 6 条（tasks 笔误），实际 6 条齐全。
- `findRepliesByParent` 的 `LIMIT 50` 由 `CommentService.REPLY_PAGE_SIZE_CAP` + `PageRequest.of(0,50)` 实现，仓库 javadoc 写"由 controller 应用"属文档笔误。
- 测试基础设施修过 3 处，否则一个测试都跑不起来：
  1. `@SpringBootTest` 跨兄弟包找不到 `@SpringBootConfiguration`（启动类在 `com.wanderchina.auth`，测试在 `com.wanderchina.posts`）→ 显式写 `classes = AuthApplication.class`
  2. `@Transactional` 标在 `@BeforeEach` 上**不生效**（Spring 按测试方法的事务属性管理）→ 移到类级
  3. seed 只删自己那张表，4 个类共享同一个库 → 互相的残留撞外键 → 统一按「子表→父表→测试自己的 @x.com 用户」清理

---

## Dependency Order

```
1 (Schema) → 2 (Entity) → 3 (Repository) → 4 (DTO) → 5 (Service) → 6 (Controller) → 7 (Test) → 8 (Verify)
```

每步内可并行；步骤间严格串行。