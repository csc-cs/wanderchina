package com.wanderchina.posts.dto;

import com.wanderchina.posts.domain.Post;
import com.wanderchina.posts.domain.PostStatus;
import java.time.Instant;
import java.util.List;

/**
 * Response projection for a {@link Post}. The factory {@link #from(Post)} is
 * the single, sanctioned way to construct a VO from an entity without the
 * post-detail interaction fields; {@link #from(Post, InteractionStats)} is
 * the overload used by the post-detail endpoint to inject counts and the
 * current user's interaction state.
 *
 * <p>{@code content} is the <strong>raw Markdown</strong>; rendering is the
 * frontend's job (see plan / spec §Out of Scope).
 *
 * <p>Six interaction fields are appended for the post-detail response
 * (spec §Requirement: 帖子详情合并交互字段); they are always present (never
 * null) so the frontend can render the count badges without optional
 * chaining. {@code userVote} may be {@code null}.
 */
public record PostVO(
        Long id,
        String title,
        String content,
        String coverImage,
        List<String> tags,
        PostStatus status,
        PostAuthorVO author,
        Instant publishedAt,
        Instant createdAt,
        Instant updatedAt,
        long upCount,
        long downCount,
        long commentCount,
        long favoriteCount,
        String userVote,
        boolean userFavorited
) {
    /** List endpoint: no interaction fields. Counts default to 0; viewer fields are neutral. */
    public static PostVO from(Post p) {
        return from(p, new InteractionStats(0L, 0L, 0L, 0L, null, false));
    }

    /** Detail endpoint: include interaction stats injected by {@code PostService.get}. */
    public static PostVO from(Post p, InteractionStats stats) {
        return new PostVO(
                p.getId(),
                p.getTitle(),
                p.getContent(),
                p.getCoverImage(),
                p.getTags() == null ? List.of() : List.copyOf(p.getTags()),
                p.getStatus(),
                PostAuthorVO.from(p.getAuthor()),
                p.getPublishedAt(),
                p.getCreatedAt(),
                p.getUpdatedAt(),
                stats.upCount(),
                stats.downCount(),
                stats.commentCount(),
                stats.favoriteCount(),
                stats.userVote() == null ? null : stats.userVote().name(),
                stats.userFavorited()
        );
    }
}