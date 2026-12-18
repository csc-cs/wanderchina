package com.wanderchina.posts.dto;

import com.wanderchina.posts.domain.PostStatus;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * Request body for {@code PATCH /api/posts/:id}.
 *
 * <p>All five fields are independently optional. A field {@code null} in the
 * body means "do not change". {@code status} switches the lifecycle state via
 * {@code Post.publish()} / {@code Post.unpublish()} (illegal transitions are
 * rejected with 400 by Bean Validation of the resulting entity state).
 */
public record UpdatePostRequest(
        @Size(max = 200)
        String title,

        String content,

        @Size(max = 2048)
        String coverImage,

        List<@Size(max = 32) String> tags,

        PostStatus status
) {}
