package com.wanderchina.posts.dto;

import java.util.List;

/**
 * Medium-data-size pagination envelope per {@code api-conventions.md §5}:
 * {@code { items, total, page, pageSize }}.
 *
 * <p>Used for top-level comment lists. Reply lists are returned as a flat
 * array ({@code List<CommentVO>}) because they are capped at 50 entries by
 * spec.
 */
public record CommentPage(
        List<CommentVO> items,
        long total,
        int page,
        int pageSize
) {}