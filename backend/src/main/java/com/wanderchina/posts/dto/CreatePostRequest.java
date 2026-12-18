package com.wanderchina.posts.dto;

import com.wanderchina.posts.domain.PostStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * Request body for {@code POST /api/posts}.
 *
 * <p>Validation runs automatically via {@code @Valid} in the controller —
 * failures throw {@code MethodArgumentNotValidException}, mapped to 400 by
 * {@code GlobalExceptionHandler}.
 *
 * <p>{@code status} is optional; when {@code null} the service defaults it to
 * {@link PostStatus#published}.
 */
public record CreatePostRequest(
        @NotBlank
        @Size(max = 200)
        String title,

        @NotBlank
        String content,

        @Size(max = 2048)
        String coverImage,

        List<@NotBlank @Size(max = 32) String> tags,

        PostStatus status
) {}
