package com.wanderchina.posts.dto;

/**
 * Response projection for {@code POST /api/posts/{postId}/favorite}.
 *
 * <p>{@code favorited} reflects the post-toggle state (true = now favorited,
 * false = now unfavorited). {@code favoriteCount} is the post-wide active
 * favorite count after the toggle. See spec
 * §Requirement: 收藏 toggle.
 */
public record FavoriteToggleVO(
        boolean favorited,
        long favoriteCount
) {}