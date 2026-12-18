package com.wanderchina.posts.dto;

import java.util.List;

/**
 * Medium-data-size pagination envelope per {@code api-conventions.md §5}:
 * {@code { items, total, page, pageSize }}.
 *
 * <p>{@code items} reuses {@code PostVO} (the same projection as the post
 * detail endpoint). Per spec §Requirement: 我的收藏列表, the items in this
 * endpoint do NOT carry the post-detail interaction fields
 * ({@code upCount} / {@code commentCount} / etc.) — that decision is
 * deferred to a future change.
 */
public record FavoritesPage(
        List<PostVO> items,
        long total,
        int page,
        int pageSize
) {}