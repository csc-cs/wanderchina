package com.wanderchina.posts.dto;

import com.wanderchina.posts.domain.Comment;
import java.time.Instant;

/**
 * Response projection for a {@link Comment}.
 *
 * <p>{@code replyCount} is populated by the service after a second query
 * (see {@code CommentService.listTopLevel}); for reply entries it is
 * always {@code 0}. {@code parentCommentId} is {@code null} for top-level
 * comments.
 */
public record CommentVO(
        Long id,
        Long postId,
        Long parentCommentId,
        Long userId,
        String nickname,
        String content,
        long replyCount,
        Instant createdAt
) {
    public static CommentVO from(Comment c, long replyCount) {
        return new CommentVO(
                c.getId(),
                c.getPost() == null ? null : c.getPost().getId(),
                c.getParentComment() == null ? null : c.getParentComment().getId(),
                c.getUser() == null ? null : c.getUser().getId(),
                c.getUser() == null ? null : c.getUser().getUsername(),
                c.getContent(),
                replyCount,
                c.getCreatedAt()
        );
    }
}