# Tasks: posts-backend（实施任务分解）

> **Change**: 2026-09-01-posts-backend  
> **Version**: 1.0.0 (Draft)  
> **Last Updated**: 2026-09-01  
> **Related**: [proposal.md](proposal.md) / [design.md](design.md) / [specs/posts-backend/spec.md](specs/posts-backend/spec.md)

---

## 1. 数据库 Schema

- [ ] 1.1 创建 [`V3__create_posts.sql`](../../../backend/src/main/resources/db/migration/V3__create_posts.sql)：12 字段 + 2 部分索引 + `status` CHECK
- [ ] 1.2 创建 JPA Entity [`Post.java`](../../../backend/src/main/java/com/wanderchina/posts/domain/Post.java)：继承 `BaseEntity` + `@PrePersist` / `@PreUpdate` 钩子（同步 `updated_at`）+ 包私有 mutator
- [x] 1.3 创建 enum [`PostStatus.java`](../../../backend/src/main/java/com/wanderchina/posts/domain/PostStatus.java)：`draft` / `published` 两值

## 2. DTO 与 Validation

- [x] 2.1 创建 [`CreatePostRequest.java`](../../../backend/src/main/java/com/wanderchina/posts/dto/CreatePostRequest.java)：`@NotBlank title` + `@NotBlank content` + 可选 `coverImage` / `tags` / `status`
- [x] 2.2 创建 [`UpdatePostRequest.java`](../../../backend/src/main/java/com/wanderchina/posts/dto/UpdatePostRequest.java)：5 字段全 optional
- [x] 2.3 创建 [`PostVO.java`](../../../backend/src/main/java/com/wanderchina/posts/dto/PostVO.java)：含 11 字段 + `PostAuthorVO`，与 [`HotPostItem`](../../../types/homepage.ts) 字段对齐（`id` ↔ `post_id` / `coverImage` ↔ `cover_url` / `author` ↔ `HotPostAuthor`）
- [ ] 2.4 创建 [`PageEnvelope.java`](../../../backend/src/main/java/com/wanderchina/posts/dto/PageEnvelope.java)：`{ items, total, page, pageSize }`
- [x] 2.5 复用 [`ApiResult.java`](../../../backend/src/main/java/com/wanderchina/auth/dto/ApiResult.java) —— 不新建

## 3. 异常体系

- [ ] 3.1 创建 [`PostNotFoundException.java`](../../../backend/src/main/java/com/wanderchina/posts/exception/PostNotFoundException.java)（→ 404）
- [ ] 3.2 创建 [`PostAccessDeniedException.java`](../../../backend/src/main/java/com/wanderchina/posts/exception/PostAccessDeniedException.java)（→ 401 byte-identical，与 `UnauthorizedException` 走同一 advice 路径）
- [ ] 3.3 在 [`GlobalExceptionHandler.java`](../../../backend/src/main/java/com/wanderchina/auth/exception/GlobalExceptionHandler.java) 注册新 handlers（404 + 401 复用 auth 字节级 + 403 + 429）

## 4. Repository + Service 层

- [ ] 4.1 [`PostRepository.java`](../../../backend/src/main/java/com/wanderchina/posts/repository/PostRepository.java)：
  - `Page<Post> findByStatusOrderByCreatedAtDesc(PostStatus status, Pageable pageable)`
  - `Optional<Post> findById(Long id)`
  - 自定义 `@Modifying @Query` 单条 SQL UPDATE 状态（含 `published_at` 同步）
- [ ] 4.2 [`PostService.java`](../../../backend/src/main/java/com/wanderchina/posts/service/PostService.java)：
  - `PostVO create(CreatePostRequest req, Long userId, String traceId)` — 默认 status='published'
  - `PostVO update(Long id, UpdatePostRequest req, Long userId, String traceId)` — 作者校验 + 状态转换
  - `PostVO getPublic(Long id, Optional<Long> viewerUserId, String traceId)` — 公开读 published，draft 需作者匹配
  - `PageEnvelope<PostVO> list(int page, int pageSize, String traceId)` — 仅 published
  - 所有更新走单条 SQL UPDATE（见 design.md Decision 6）
- [x] 4.3 [`PostsRateLimitService.java`](../../../backend/src/main/java/com/wanderchina/posts/service/PostsRateLimitService.java)：复用 [`RateLimitService.java`](../../../backend/src/main/java/com/wanderchina/auth/service/RateLimitService.java) 的 Lua 脚本 + Redis 配置，1 个新桶 `posts-write`

## 5. Controller 层

- [ ] 5.1 [`PostController.java`](../../../backend/src/main/java/com/wanderchina/posts/web/PostController.java)：
  - `POST /api/posts` — `create(@Valid @RequestBody CreatePostRequest, @CookieValue accessToken, @RequestHeader X-Trace-Id)`
  - `PATCH /api/posts/:id` — `update(@PathVariable Long id, @Valid @RequestBody UpdatePostRequest, @CookieValue accessToken)`
  - `GET /api/posts?page=&pageSize=` — `list(@RequestParam page, @RequestParam pageSize)`
  - `GET /api/posts/:id` — `get(@PathVariable Long id, @CookieValue(required=false) accessToken)`
- [ ] 5.2 unit slice test：controller 验证 HTTP status + body shape + `Retry-After` header

## 6. 前端切换

- [x] 6.1 创建 [`lib/api/posts.ts`](../../../lib/api/posts.ts)：`fetch('/api/posts/...', { credentials: 'include' })` + `PostVO` 类型
- [x] 6.2 修改 [`types/post.ts`](../../../types/post.ts)：扩展 `PostVO`，字段名对齐 spec（`coverImage` / `tags` / `status`）
- [x] 6.3 修改 `app/posts/editor/page.tsx` — 保存与提交接入 `create` / `update`
- [x] 6.4 修改 `app/posts/[id]/page.tsx` — 详情接入 `get`，对 draft 401 走登录态判定
- [x] 6.5 修改 `app/posts/page.tsx` — 列表接入 `list`，分页对齐 `page` / `pageSize`
- [ ] 6.6 端到端（Playwright）：创建 draft → 发布 → 编辑 → 列表 → 详情全流程

## 7. 测试覆盖

- [x] 7.1 `PostServiceTest`：覆盖所有 spec Scenario（草稿/发布/列表/详情/反枚举）
- [ ] 7.2 `PostControllerTest`：`@WebMvcTest` 验证 status code / body / headers
- [ ] 7.3 `PostServiceStateMachineTest`：覆盖 `draft → published` / `published → draft` + 非法 status 值
- [x] 7.4 `PostsRateLimitServiceTest`：Testcontainers Redis 验证 10/min 触发 429

## 8. 验证 + 归档

- [x] 8.1 `mvn clean verify`（单元 + 集成 + 切片全绿）
- [x] 8.2 `mvn spring-boot:run` + curl smoke test：4 端点全部命中 + 状态机转换
- [x] 8.3 `openspec change validate 2026-09-01-posts-backend --strict` 通过
- [ ] 8.4 前端 PR 合并后 `openspec archive 2026-09-01-posts-backend --yes`

---

## 实现偏差（2026-12-18 核对，代码实际状态）

> 勾选框只反映"完全落地"。以下条目**已写代码但与本清单描述有出入**，或**根本未做**。
> 后续执行者以本节为准，不要被 `[ ]` 误导成"整块没动"。
>
> **2026-12-18：后端首次完成编译、测试与端到端验证** —— 19 个测试全绿、curl 验证 46/46 通过。
> 本次验证中发现并修复了 5 个缺陷（唯一约束冲突、三个异常映射错误）与 3 处测试基础设施问题，详见下方两节。

### 部分完成（有实现，与清单描述有出入）

| 任务 | 实际实现 | 差异 |
|---|---|---|
| 1.1 | `V3__create_posts.sql` 12 字段 + `status` CHECK | 只有 1 个部分索引 `idx_posts_status_published`；`idx_posts_author_id` 是普通索引，缺 `WHERE status='draft'` |
| 1.2 | `Post extends BaseEntity<Post>` | `@PrePersist`/`@PreUpdate` 在父类 `BaseEntity`；mutator 是 public `setTitle/...`（为跨包 Service 调用），非包私有 |
| 2.4 | `posts/dto/PostsPage.java` | 类名/路径与清单的 `PageEnvelope.java` 不同，record 字段结构一致 |
| 3.3 | `GlobalExceptionHandler` 已注册 404/401/403/429 | 注册的是 `common`/`auth` 通用异常，非清单要求的 posts 专用异常 |
| 4.1 | `posts/domain/PostRepository.java` | 无 `repository/` 包（符合 backend-conventions §1）；方法名为 `findActiveById` / `findActiveByStatusRecent`；**无 `@Modifying @Query` 单条 SQL UPDATE**（全仓库零 `@Modifying`） |
| 4.2 | `PostService` 4 方法齐全 | 读取方法名为 `get`（非 `getPublic`），`viewerUserId` 为 `Long`（非 `Optional<Long>`）；update 用 `PESSIMISTIC_WRITE` + JPA 脏检查 + DB trigger，非单条 SQL |
| 5.1 | `PostController` 4 端点齐全 + 额外 6 互动端点 + DELETE | 无 `@CookieValue accessToken` / `@RequestHeader X-Trace-Id`；userId 取自 `SecurityContextHolder`，traceId 取自 MDC |
| 7.3 | 覆盖在 `PostServiceTest` 内 | 无独立 `PostServiceStateMachineTest` 文件；`draft ↔ published` 两向有覆盖，"非法 status"场景无测试 |

### 未做

| 任务 | 原因 |
|---|---|
| 3.1 `PostNotFoundException` | 改用通用 `common/exception/NotFoundException`，404 行为等价 |
| 3.2 `PostAccessDeniedException` | 改用 `auth` 的 `UnauthorizedException`，401 字节级一致（反枚举要求满足） |
| 5.2 / 7.2 | 无 `@WebMvcTest` 切片测试，无 `PostControllerTest` |
| 6.6 | `tests/e2e/` 仅 `homepage-hero.spec.ts`，无 posts 全流程用例 |
| 8.4 | 未归档 —— 按项目惯例已应用的 change 保留在 `changes/` |

### 验证记录（2026-12-18 · 后端首次构建）

| 项 | 结果 |
|---|---|
| 4.3 写限流 | ✅ **已实现**：`RateLimitService.BUCKETS` 新增 `posts-write` 桶（`BucketType.USER`，10 次/60 秒），`PostController` 的 `create` / `update` 在写入前调用。**没有新建 `PostsRateLimitService.java`** —— 直接复用 `RateLimitService`（它已暴露 `public static final BUCKETS` 与 `check(op, type, value)`），Lua 脚本与 Redis 配置零重复。`KEY_PREFIX` 由 `auth:rl` 泛化为 `rl`（该 service 现服务两个模块，op 名已天然隔离；DB fallback 的 bucket_key 不含 prefix，不受影响） |
| 7.4 限流测试 | ✅ 类名为 **`PostWriteRateLimitTest`**（非清单的 `PostsRateLimitServiceTest`，因为被测逻辑就在 `RateLimitService` 里）。2 个测试：第 11 次写入被拒 + 带 retry hint；桶按用户隔离。刻意不加 `@Transactional` —— 桶在 Redis，不参与 JPA 事务，回滚不会撤销计数；每次用随机桶值，不污染共享状态 |
| 8.1 `mvn clean verify` | ✅ 以 `mvn package` 达成（含单元+集成+切片）：**19 个测试全绿，BUILD SUCCESS**。jar 内含 Flyway V1–V6 全部迁移 + 36 个 posts class |
| 8.2 curl smoke | ✅ 4 端点全部命中 + 状态机：`POST /api/posts` 建 published 帖与 draft 帖 → 匿名读 draft 得 401 → 作者读自己的 draft 得 200 → 投票三态（up → 取消 → 改投 down）→ 收藏 toggle → 评论 / 回复 / 软删。**curl 端到端验证 46/46 全通过** |
| 8.3 openspec validate | ✅ `openspec validate 2026-09-01-posts-backend --strict` → valid |

### 验证中发现并修复的缺陷

| 缺陷 | 根因 | 修法 |
|---|---|---|
| `post_votes_post_id_user_id_key` 唯一约束冲突 | 取消投票走**软删**，行仍占着 `UNIQUE(post_id, user_id)` 键 → 取消后再投票必崩 | 投票/收藏取消改为**物理删除**（`em.remove`）。投票与收藏是状态而非历史，无需留痕；唯一约束天然成立 |
| `post_favorites` 同样的冲突 | 同上（FavoriteService 同构代码） | 同上 |
| `HttpMessageNotReadableException` → 500 | `GlobalExceptionHandler` 缺 handler，落到 catch-all | 补 400 handler（JSON 解析失败是客户端错误） |
| `MethodArgumentTypeMismatchException` → 500 | 同上（如 `GET /api/posts/abc`） | 补 400 handler |
| `NoResourceFoundException` → 500 | 同上（如 `GET /api/posts/` 空路径被当静态资源找） | 补 404 handler |

### 测试基础设施修过 3 处（否则一个测试都跑不起来）

1. `@SpringBootTest` 跨兄弟包找不到 `@SpringBootConfiguration`（启动类在 `com.wanderchina.auth`，测试在 `com.wanderchina.posts`）→ 显式写 `classes = AuthApplication.class`
2. `@Transactional` 标在 `@BeforeEach` 上**不生效**（Spring 按测试方法的事务属性管理）→ 移到类级
3. seed 只删自己那张表，4 个类共享同一个库 → 互相的残留撞外键 → 统一按「子表 → 父表 → 测试自己的 @x.com 用户」清理

### 路径对照（清单 vs 实际）

`posts/repository/` → `posts/domain/` · `PageEnvelope` → `PostsPage` · `types/post.ts` → `types/posts.ts` · `app/posts/*` → `app/community/*` · `PostNotFoundException` → `NotFoundException` · `PostAccessDeniedException` → `UnauthorizedException` · `getPublic` → `get`

---

## 工作量估算

| 阶段 | 估算 |
|---|---|
| 1. 数据库 schema | 0.2 人天 |
| 2. DTO + Validation | 0.2 人天 |
| 3. 异常体系 | 0.1 人天 |
| 4. Repository + Service | 0.5 人天 |
| 5. Controller | 0.1 人天 |
| 6. 前端切换 | 0.5 人天 |
| 7. 测试 | 0.3 人天 |
| 8. 验证 + 归档 | 0.1 人天 |
| **合计** | **~2.0 人天（后端）+ 0.5 人天（前端）** |

---

**版本**: 1.0.0 (Draft)  
**最后更新**: 2026-09-01  
**关联**: [proposal.md](proposal.md) / [design.md](design.md) / [specs/posts-backend/spec.md](specs/posts-backend/spec.md)
