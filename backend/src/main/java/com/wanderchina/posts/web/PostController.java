package com.wanderchina.posts.web;

import com.wanderchina.auth.dto.ApiResult;
import com.wanderchina.auth.exception.RateLimitedException;
import com.wanderchina.auth.exception.UnauthorizedException;
import com.wanderchina.auth.service.BucketType;
import com.wanderchina.auth.service.RateLimitResult;
import com.wanderchina.auth.service.RateLimitService;
import com.wanderchina.posts.domain.Comment;
import com.wanderchina.posts.dto.CommentPage;
import com.wanderchina.posts.dto.CommentVO;
import com.wanderchina.posts.dto.CreateCommentRequest;
import com.wanderchina.posts.dto.CreatePostRequest;
import com.wanderchina.posts.dto.FavoriteToggleVO;
import com.wanderchina.posts.dto.PostVO;
import com.wanderchina.posts.dto.PostsPage;
import com.wanderchina.posts.dto.UpdatePostRequest;
import com.wanderchina.posts.dto.VoteRequest;
import com.wanderchina.posts.dto.VoteStatsVO;
import com.wanderchina.posts.service.CommentService;
import com.wanderchina.posts.service.FavoriteService;
import com.wanderchina.posts.service.PostService;
import com.wanderchina.posts.service.VoteService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * HTTP surface for the {@code posts-backend} and {@code posts-interactions}
 * capabilities.
 *
 * <p>Endpoint surface (11 routes — 5 legacy + 6 new for posts-interactions):
 * <ul>
 *   <li>{@code POST   /api/posts}                       — create (JWT)</li>
 *   <li>{@code GET    /api/posts}                       — public list (paginated)</li>
 *   <li>{@code GET    /api/posts/:id}                    — public detail (draft = author only)</li>
 *   <li>{@code PATCH  /api/posts/:id}                    — partial update (JWT + author)</li>
 *   <li>{@code DELETE /api/posts/:id}                    — soft delete (JWT + author)</li>
 *   <li>{@code GET    /api/posts/:postId/comments}                — top-level comments</li>
 *   <li>{@code POST   /api/posts/:postId/comments}                — publish comment / reply (JWT)</li>
 *   <li>{@code GET    /api/posts/:postId/comments/:commentId/replies} — replies list</li>
 *   <li>{@code POST   /api/posts/:postId/vote}                    — vote (JWT, three-state)</li>
 *   <li>{@code GET    /api/posts/:postId/votes}                   — vote stats</li>
 *   <li>{@code POST   /api/posts/:postId/favorite}                — favorite toggle (JWT)</li>
 * </ul>
 *
 * <p>Soft-delete is exposed via the sibling {@link CommentController}
 * ({@code DELETE /api/comments/:id}). The "my favorites" list is exposed
 * via the sibling {@code MeFavoritesController}
 * ({@code GET /api/users/me/favorites}).
 *
 * <p>No URL prefix {@code /v1} (api-conventions.md §7).
 */
@RestController
@RequestMapping("/api/posts")
@Tag(name = "Posts", description = "Author and read traveler posts (Markdown) and their community interactions.")
public class PostController {

    private static final Logger log = LoggerFactory.getLogger(PostController.class);

    private final PostService postService;
    private final CommentService commentService;
    private final VoteService voteService;
    private final FavoriteService favoriteService;
    private final RateLimitService rateLimitService;

    public PostController(PostService postService,
                          CommentService commentService,
                          VoteService voteService,
                          FavoriteService favoriteService,
                          RateLimitService rateLimitService) {
        this.postService = postService;
        this.commentService = commentService;
        this.voteService = voteService;
        this.favoriteService = favoriteService;
        this.rateLimitService = rateLimitService;
    }

    // ── POST /api/posts ─────────────────────────────────────────────────────

    @PostMapping
    @Operation(summary = "Create a post (defaults to status='published').")
    public ApiResult<PostVO> create(@Valid @RequestBody CreatePostRequest req) {
        String traceId = currentTraceId();
        Long userId = currentUserId(traceId);
        enforceWriteRateLimit(userId);
        PostVO vo = postService.create(req, userId, traceId);
        return ApiResult.ok(vo, traceId);
    }

    // ── GET /api/posts ──────────────────────────────────────────────────────

    @GetMapping
    @Operation(summary = "Public list of published posts (paginated). PostVO items carry NO interaction fields (see posts-interactions spec §Scenario: List Endpoint Unaffected).")
    public ApiResult<PostsPage> list(
            @RequestParam(name = "page", defaultValue = "1") int page,
            @RequestParam(name = "pageSize", defaultValue = "20") int pageSize) {
        String traceId = currentTraceId();
        if (page < 1 || pageSize < 1 || pageSize > 100) {
            return ApiResult.error(400,
                    "invalid pagination: page>=1, 1<=pageSize<=100", traceId);
        }
        return ApiResult.ok(postService.list(page, pageSize, traceId), traceId);
    }

    // ── GET /api/posts/:id ──────────────────────────────────────────────────

    @GetMapping("/{id}")
    @Operation(summary = "Public detail for published; JWT-required for draft (author only). Response carries 6 interaction fields (posts-interactions spec §Requirement: 帖子详情合并交互字段).")
    public ApiResult<PostVO> get(@PathVariable Long id) {
        String traceId = currentTraceId();
        Long viewerId = currentUserIdOrNull(traceId);
        return ApiResult.ok(postService.get(id, viewerId, traceId), traceId);
    }

    // ── PATCH /api/posts/:id ────────────────────────────────────────────────

    @PatchMapping("/{id}")
    @Operation(summary = "Partial update (author only). status transitions draft<->published.")
    public ApiResult<PostVO> update(@PathVariable Long id,
                                    @Valid @RequestBody UpdatePostRequest req) {
        String traceId = currentTraceId();
        Long userId = currentUserId(traceId);
        enforceWriteRateLimit(userId);
        return ApiResult.ok(postService.update(id, req, userId, traceId), traceId);
    }

    /**
     * posts-backend spec §Requirement: 写限流 — 10 writes per 60s per user
     * across POST /api/posts and PATCH /api/posts/:id. Exceeding it yields
     * 429 with a Retry-After header (handled by GlobalExceptionHandler).
     */
    private void enforceWriteRateLimit(Long userId) {
        RateLimitResult r = rateLimitService.check(
            "posts-write", BucketType.USER, String.valueOf(userId));
        if (!r.allowed()) {
            throw new RateLimitedException("user", r.retryAfterMs());
        }
    }

    // ── DELETE /api/posts/:id ───────────────────────────────────────────────

    @DeleteMapping("/{id}")
    @Operation(summary = "Soft delete (author only). Sets deleted_at; read queries return 404 thereafter.")
    public ApiResult<Object> delete(@PathVariable Long id) {
        String traceId = currentTraceId();
        Long userId = currentUserId(traceId);
        postService.softDelete(id, userId, traceId);
        return ApiResult.ok(null, traceId);
    }

    // ── GET /api/posts/:postId/comments ─────────────────────────────────────

    @GetMapping("/{postId}/comments")
    @Operation(summary = "Paged top-level comments for a post (parent_comment_id IS NULL).")
    public ApiResult<CommentPage> listComments(
            @PathVariable Long postId,
            @RequestParam(name = "page", defaultValue = "1") int page,
            @RequestParam(name = "pageSize", defaultValue = "20") int pageSize) {
        String traceId = currentTraceId();
        if (page < 1 || pageSize < 1 || pageSize > 100) {
            return ApiResult.error(400,
                    "invalid pagination: page>=1, 1<=pageSize<=100", traceId);
        }
        Long viewerId = currentUserIdOrNull(traceId);
        return ApiResult.ok(
                commentService.listTopLevel(postId, page, pageSize, viewerId, traceId),
                traceId);
    }

    // ── POST /api/posts/:postId/comments ────────────────────────────────────

    @PostMapping("/{postId}/comments")
    @Operation(summary = "Publish a comment or reply (parentCommentId == null → top-level).")
    public ApiResult<CommentVO> createComment(
            @PathVariable Long postId,
            @Valid @RequestBody CreateCommentRequest req) {
        String traceId = currentTraceId();
        Long userId = currentUserId(traceId);
        // Spec: parentCommentId must belong to the same post, otherwise 400.
        if (req.parentCommentId() != null) {
            Comment parent = commentService.findActiveByIdForGuard(req.parentCommentId());
            if (parent == null || !parent.getPost().getId().equals(postId)) {
                return ApiResult.error(400, "parentCommentId not found", traceId);
            }
        }
        return ApiResult.ok(
                commentService.create(postId, req, userId, traceId), traceId);
    }

    // ── GET /api/posts/:postId/comments/:commentId/replies ──────────────────

    @GetMapping("/{postId}/comments/{commentId}/replies")
    @Operation(summary = "Replies for a single parent comment (oldest first, capped at 50).")
    public ApiResult<List<CommentVO>> listReplies(
            @PathVariable Long postId,
            @PathVariable Long commentId) {
        String traceId = currentTraceId();
        Long viewerId = currentUserIdOrNull(traceId);
        return ApiResult.ok(
                commentService.listReplies(postId, commentId, viewerId, traceId),
                traceId);
    }

    // ── POST /api/posts/:postId/vote ────────────────────────────────────────

    @PostMapping("/{postId}/vote")
    @Operation(summary = "Three-state vote: same type cancels, different switches, missing creates (JWT required).")
    public ApiResult<VoteStatsVO> vote(@PathVariable Long postId,
                                       @Valid @RequestBody VoteRequest req) {
        String traceId = currentTraceId();
        Long userId = currentUserId(traceId);
        return ApiResult.ok(
                voteService.vote(postId, req.voteType(), userId, traceId), traceId);
    }

    // ── GET /api/posts/:postId/votes ────────────────────────────────────────

    @GetMapping("/{postId}/votes")
    @Operation(summary = "Vote statistics for a post (anonymous-safe).")
    public ApiResult<VoteStatsVO> voteStats(@PathVariable Long postId) {
        String traceId = currentTraceId();
        Long viewerId = currentUserIdOrNull(traceId);
        return ApiResult.ok(voteService.stats(postId, viewerId, traceId), traceId);
    }

    // ── POST /api/posts/:postId/favorite ────────────────────────────────────

    @PostMapping("/{postId}/favorite")
    @Operation(summary = "Toggle favorite on a post (JWT required).")
    public ApiResult<FavoriteToggleVO> toggleFavorite(@PathVariable Long postId) {
        String traceId = currentTraceId();
        Long userId = currentUserId(traceId);
        return ApiResult.ok(
                favoriteService.toggle(postId, userId, traceId), traceId);
    }

    // ─── helpers (mirror MeController pattern) ──────────────────────────────

    /** Read {@code Long userId} from the {@code SecurityContextHolder}; throws 401 if missing. */
    private Long currentUserId(String traceId) {
        Authentication a = SecurityContextHolder.getContext().getAuthentication();
        if (a == null || !a.isAuthenticated() || a.getPrincipal() == null) {
            throw new UnauthorizedException(traceId, "no auth context");
        }
        try {
            return Long.parseLong(a.getPrincipal().toString());
        } catch (NumberFormatException e) {
            log.warn("principal is not a numeric user id: {}", a.getPrincipal());
            throw new UnauthorizedException(traceId, "malformed principal");
        }
    }

    /** Same as {@link #currentUserId} but returns {@code null} instead of throwing — for public reads. */
    private Long currentUserIdOrNull(String traceId) {
        try {
            return currentUserId(traceId);
        } catch (UnauthorizedException e) {
            return null;
        }
    }

    /** Read {@code traceId} from MDC (set by {@code TraceIdFilter}); fall back to a fresh UUID. */
    private String currentTraceId() {
        String t = MDC.get("traceId");
        return (t != null && !t.isBlank()) ? t : UUID.randomUUID().toString();
    }
}