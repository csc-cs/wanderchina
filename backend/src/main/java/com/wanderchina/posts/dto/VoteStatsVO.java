package com.wanderchina.posts.dto;

import com.wanderchina.posts.domain.VoteType;

/**
 * Response projection for {@code GET /api/posts/{postId}/votes} and the
 * return value of {@code POST /api/posts/{postId}/vote}.
 *
 * <p>{@code userVote} is {@code null} when the calling user (anonymous or
 * authenticated) currently has no active vote row on the post; it is the
 * string {@code "up"} or {@code "down"} otherwise. Spec
 * §Requirement: 投票.
 */
public record VoteStatsVO(
        long upCount,
        long downCount,
        VoteType userVote
) {}