package com.wanderchina.posts.dto;

import com.wanderchina.posts.domain.VoteType;

/**
 * Internal carrier for the six post-detail interaction fields injected by
 * {@code PostService.get} into the {@code PostVO} response. Kept separate
 * from {@code PostVO} so the list endpoint ({@code GET /api/posts}) keeps
 * using {@code PostVO.from(Post)} without paying for unused counts.
 *
 * <p>Field defaults match spec §Requirement: 帖子详情合并交互字段:
 * <ul>
 *   <li>{@code userVote} = null for anonymous callers and for
 *       authenticated callers with no active vote row</li>
 *   <li>{@code userFavorited} = false for anonymous callers</li>
 * </ul>
 */
public record InteractionStats(
        long commentCount,
        long upCount,
        long downCount,
        long favoriteCount,
        VoteType userVote,
        boolean userFavorited
) {}