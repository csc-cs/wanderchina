package com.wanderchina.posts.dto;

import java.util.List;

/**
 * Medium-data-size pagination envelope per {@code api-conventions.md §5}:
 * {@code { items, total, page, pageSize }}.
 *
 * <p>Default {@code page=1}, {@code pageSize=20}, max {@code pageSize=100}
 * (enforced by the controller before the service is called).
 */
public record PostsPage(
        List<PostVO> items,
        long total,
        int page,
        int pageSize
) {}
