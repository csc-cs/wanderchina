package com.wanderchina.posts.web;

import com.wanderchina.auth.dto.ApiResult;
import com.wanderchina.auth.exception.UnauthorizedException;
import com.wanderchina.posts.service.CommentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * HTTP surface for the {@code DELETE /api/comments/:id} endpoint of the
 * {@code posts-interactions} capability.
 *
 * <p>Lives outside {@link PostController} because its path root
 * ({@code /api/comments}) is different from {@code /api/posts}; grouping by
 * path root keeps each controller's {@code @RequestMapping} shallow and the
 * Swagger tag cohesive.
 */
@RestController
@RequestMapping("/api/comments")
@Tag(name = "Comments", description = "Comment soft-delete (author only).")
public class CommentController {

    private static final Logger log = LoggerFactory.getLogger(CommentController.class);

    private final CommentService commentService;

    public CommentController(CommentService commentService) {
        this.commentService = commentService;
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Soft-delete a comment (author only).")
    public ApiResult<Object> delete(@PathVariable Long id) {
        String traceId = currentTraceId();
        Long userId = currentUserId(traceId);
        commentService.softDelete(id, userId, traceId);
        return ApiResult.ok(null, traceId);
    }

    // ─── helpers (mirror PostController pattern) ────────────────────────────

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

    private String currentTraceId() {
        String t = MDC.get("traceId");
        return (t != null && !t.isBlank()) ? t : UUID.randomUUID().toString();
    }
}