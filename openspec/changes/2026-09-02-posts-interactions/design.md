# Design: posts-interactions (评论 / 投票 / 收藏)

## Architecture

新增 capability `posts-interactions`，沿 `posts-backend` 的分层：

- `posts/domain/` — 3 个 entity (`Comment` / `PostVote` / `PostFavorite`) + 1 个枚举 (`VoteType`) + 3 个 repository（与 entity 同包）
- `posts/dto/` — 7 个新 record：CommentVO / CommentPage / CreateCommentRequest / VoteRequest / VoteStatsVO / FavoriteToggleVO / FavoritesPage；扩 PostVO 加 6 字段
- `posts/service/` — 3 个新 service：CommentService / VoteService / FavoriteService；修改 PostService.get 注入交互数据
- `posts/web/` — PostController 扩 5 个 endpoint（投票 2 + 收藏 2 + 评论发布 + 评论顶层列表 + 评论回复列表）；新增 CommentController 单独承载 `DELETE /api/comments/{id}`
- `db/migration/` — 3 个新 Flyway：V4 comments / V5 post_votes / V6 post_favorites

## Reuse

- `com.wanderchina.common.domain.BaseEntity<Self>` — 3 个新 entity 全部 extends
- `com.wanderchina.auth.dto.ApiResult<T>` — 所有 controller 响应包装
- 异常：`common.exception.NotFoundException`（404）、`common.exception.ForbiddenException`（403）、`auth.exception.UnauthorizedException`（401 anti-enumeration envelope）
- `posts.domain.Post` / `auth.domain.User` — 关联外键目标
- `PostsPage` record 模式 — `CommentPage` / `FavoritesPage` 复用相同 shape
- `PostService.softDelete` 的 `em.find(..., LockModeType.PESSIMISTIC_WRITE)` 锁模式 — 投票 / 收藏 / 评论软删统一使用
- Flyway V3 的 `updated_at` trigger 模式 — V4-V6 同款
- `CommentVO.from` / `PostVO.from` 静态工厂（与现有 `UserVO.from` / `PostVO.from` 风格一致）

## Data Model

### `comments` (V4)

```sql
CREATE TABLE comments (
    id                  BIGSERIAL PRIMARY KEY,
    post_id             BIGINT       NOT NULL REFERENCES posts(id),
    user_id             BIGINT       NOT NULL REFERENCES users(id),
    content             TEXT         NOT NULL
                                      CHECK (length(content) BETWEEN 1 AND 2000),
    parent_comment_id   BIGINT       REFERENCES comments(id),
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,
    version             BIGINT       NOT NULL DEFAULT 0
);

CREATE INDEX idx_comments_post_parent ON comments(post_id, parent_comment_id);
CREATE INDEX idx_comments_parent      ON comments(parent_comment_id);
CREATE INDEX idx_comments_user        ON comments(user_id);
```

- `parent_comment_id` 自引用 FK，无 ON DELETE（项目统一软删，没有 hard delete）
- CHECK `length(content) BETWEEN 1 AND 2000` 在数据库层兜底（应用层 `@Size(max=2000)` + `@NotBlank`）
- 顶层评论 = `parent_comment_id IS NULL`；回复 = 非空

### `post_votes` (V5)

```sql
CREATE TABLE post_votes (
    id          BIGSERIAL PRIMARY KEY,
    post_id     BIGINT       NOT NULL REFERENCES posts(id),
    user_id     BIGINT       NOT NULL REFERENCES users(id),
    vote_type   VARCHAR(8)   NOT NULL
                            CHECK (vote_type IN ('up','down')),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    deleted_at  TIMESTAMPTZ,
    version     BIGINT       NOT NULL DEFAULT 0,
    UNIQUE (post_id, user_id)
);

CREATE INDEX idx_post_votes_post_type ON post_votes(post_id, vote_type);
```

- `UNIQUE (post_id, user_id)` — 一人一票（含软删占位）；与现有 `users.email` UNIQUE 同款
- `(post_id, vote_type)` 索引加速 count 分组
- 软删后再次投票：upsert 风格会因 UNIQUE 冲突 → Service 层用 PESSIMISTIC_WRITE 先 find，DB UNIQUE 兜底

### `post_favorites` (V6)

```sql
CREATE TABLE post_favorites (
    id          BIGSERIAL PRIMARY KEY,
    post_id     BIGINT       NOT NULL REFERENCES posts(id),
    user_id     BIGINT       NOT NULL REFERENCES users(id),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    deleted_at  TIMESTAMPTZ,
    version     BIGINT       NOT NULL DEFAULT 0,
    UNIQUE (post_id, user_id)
);

CREATE INDEX idx_post_favorites_user_created
    ON post_favorites(user_id, created_at DESC);
```

- `(user_id, created_at DESC)` 索引直接命中「我的收藏」分页查询
- 软删实现 toggle（复用 BaseEntity.softDelete）

## Key Algorithms

### 投票三态切换

```java
@Transactional
public VoteStatsVO vote(Long postId, VoteType requested, Long userId, String traceId) {
    Post post = findActivePostOrThrow(postId, traceId);  // 404 / 401 draft
    Optional<PostVote> existing = voteRepo.findActiveByPostAndUser(postId, userId);
    if (existing.isPresent()) {
        PostVote v = em.find(PostVote.class, existing.get().getId(), LockModeType.PESSIMISTIC_WRITE);
        if (v.getVoteType() == requested) {
            v.softDelete();         // 取消
        } else {
            v.setVoteType(requested); // 切换
        }
    } else {
        voteRepo.save(new PostVote(post, em.getReference(User.class, userId), requested));
    }
    return stats(postId, userId);
}
```

并发安全：PESSIMISTIC_WRITE 锁现有行 + DB UNIQUE (post_id, user_id) 兜底防止双写。

### 收藏 toggle

```java
@Transactional
public FavoriteToggleVO toggle(Long postId, Long userId, String traceId) {
    Post post = findActivePostOrThrow(postId, traceId);
    Optional<PostFavorite> existing = favRepo.findActiveByPostAndUser(postId, userId);
    boolean favorited;
    if (existing.isPresent()) {
        existing.get().softDelete();
        favorited = false;
    } else {
        favRepo.save(new PostFavorite(post, em.getReference(User.class, userId)));
        favorited = true;
    }
    long count = favRepo.countActiveByPost(postId);
    return new FavoriteToggleVO(favorited, count);
}
```

### 评论发布（含回复校验）

```java
@Transactional
public CommentVO create(Long postId, CreateCommentRequest req, Long userId, String traceId) {
    Post post = findActivePostOrThrow(postId, traceId);
    Comment parent = null;
    if (req.parentCommentId() != null) {
        parent = commentRepo.findActiveById(req.parentCommentId())
            .filter(c -> c.getPost().getId().equals(postId))
            .orElseThrow(() -> new BadRequest("parentCommentId not found in this post"));
    }
    Comment c = new Comment();
    c.setPost(post);
    c.setUser(em.getReference(User.class, userId));
    c.setContent(req.content());
    c.setParentComment(parent);
    return CommentVO.from(commentRepo.save(c));
}
```

`@Size(max=2000)` 在 controller `@Valid` 触发；`@NotBlank` 同。

### 评论查询

- 顶层分页：`WHERE post_id = :pid AND parent_comment_id IS NULL AND deleted_at IS NULL ORDER BY created_at DESC`
- 回复列表：`WHERE parent_comment_id = :pid AND deleted_at IS NULL ORDER BY created_at ASC LIMIT 50`
- `replyCount` 在顶层列表中用子查询或 LEFT JOIN 聚合得出；spec 仅约束「存在 replyCount 字段」，实现侧可用 `commentRepo.countRepliesByParent(parentId)` 批量算

### 帖子详情合并 6 字段

`PostService.get(id, viewerId, traceId)` 在 draft visibility check 之后、调 `PostVO.from(post, interactions)`：

```java
InteractionStats stats = new InteractionStats(
    commentRepo.countActiveByPost(id),
    voteRepo.countActiveByPostAndType(id, VoteType.up),
    voteRepo.countActiveByPostAndType(id, VoteType.down),
    favRepo.countActiveByPost(id),
    viewerId == null ? null :
        voteRepo.findActiveByPostAndUser(id, viewerId).map(PostVote::getVoteType).orElse(null),
    viewerId != null && favRepo.existsActiveByPostAndUser(id, viewerId)
);
return PostVO.from(post, stats);
```

`PostVO` 新增 `from(Post, InteractionStats)` overload；保留旧 `from(Post)` 让 list 端点不传交互字段（spec §Requirement: 帖子详情合并交互字段 §Scenario: List Endpoint Unaffected）。

### 草稿可见性 + 交互一致性

- draft 帖非作者访问 → 401（沿用 PostService.get 现有逻辑），自然不暴露交互字段
- 投票 / 收藏 / 评论发布端点对 draft 帖也 401（沿用 posts-backend draft visibility byte-identical envelope）
- 我的收藏列表跳过 draft / 已软删帖（JOIN 过滤）

## Error Mapping

| 场景 | HTTP | 异常 |
|---|---|---|
| 缺 JWT | 401 | `UnauthorizedException`（`api-conventions.md §3`） |
| draft 帖访问 / 评论 / 投票 / 收藏 | 401 | `UnauthorizedException`（byte-identical） |
| 不存在 / 已软删 postId | 404 | `NotFoundException` |
| 评论 parentCommentId 不属于该 post / 不存在 | 400 | 直接返回 `ApiResult.error(400, "parentCommentId not found", traceId)` |
| 评论 content > 2000 / voteType 非法 / 分页非法 | 400 | `MethodArgumentNotValidException`（已有 handler） |
| 评论非作者删除 | 403 | `ForbiddenException`（已有 handler） |

## Anti-patterns Avoided

- ❌ 不写 BaseController 抽象（已有约定；项目缺 BaseController 是 known issue，不在本次扩）
- ❌ 不在 Service 层 `if (entity.isDeleted())` 二次过滤（query 层一次性过滤；`database-conventions.md §4`）
- ❌ 不写新 OpenAPI `@Schema` 注解（与 JavaDoc 重复；`backend-conventions.md §3` YAGNI）
- ❌ 不写 BaseRepository 抽象（无必要；3 个 repo 各自的 finder 模式一致但量小）
- ❌ 不实现评论编辑（spec Out of Scope）

## Test Strategy（lazy: per-service happy path）

按 ponytail 风格，每个新 Service 留 1 个 happy-path `@SpringBootTest`（与现有 `PostServiceTest` 同款）：评论发布 / 投票三态切换 / 收藏 toggle。不写 controller 集成测试（已有模式不覆盖 controller 层）。

具体：

- `CommentServiceTest.create_topLevel` — 验证 `CommentVO` 字段映射与 parent_comment_id=null
- `VoteServiceTest.vote_threeStates` — 验证 create / cancel / switch 三态
- `FavoriteServiceTest.toggle` — 验证 toggle 行为 + favoriteCount 更新

## Migration / Rollback

- 落地：Flyway V4/V5/V6 自动 apply（`ddl-auto: validate`）
- 回滚：DDL 阶段 DROP 3 表 + 还原 `PostVO` 字段 + 移除 controller endpoint