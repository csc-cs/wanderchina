package com.wanderchina.posts.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Request body for {@code POST /api/posts/{postId}/comments}.
 *
 * <p>{@code parentCommentId} is optional; when omitted (or {@code null}) the
 * comment is a top-level comment on the post, otherwise it is a reply under
 * that comment (must belong to the same post — enforced by the service).
 */
public record CreateCommentRequest(
        @NotBlank
        @Size(min = 1, max = 2000)
        String content,

        Long parentCommentId
) {}