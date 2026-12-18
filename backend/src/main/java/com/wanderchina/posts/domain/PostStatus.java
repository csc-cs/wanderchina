package com.wanderchina.posts.domain;

/**
 * Lifecycle state of a {@link Post}.
 *
 * <p>Mirrors {@code com.wanderchina.auth.domain.UserStatus}: lowercase identifiers
 * so that {@code @Enumerated(EnumType.STRING)} writes them verbatim and the
 * PostgreSQL {@code CHECK} constraint in
 * {@code backend/src/main/resources/db/migration/V3__create_posts.sql}
 * matches without translation.
 *
 * <p>Transitions (allowed only via {@link Post#publish()} /
 * {@link Post#unpublish()}, called from {@code PostService}):
 * <pre>
 *   draft → published   (sets published_at = now)
 *   published → draft   (clears published_at)
 * </pre>
 */
public enum PostStatus {
    draft,
    published
}
