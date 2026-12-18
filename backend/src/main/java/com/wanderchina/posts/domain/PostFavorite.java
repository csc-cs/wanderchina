package com.wanderchina.posts.domain;

import com.wanderchina.auth.domain.User;
import com.wanderchina.common.domain.BaseEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/**
 * PostFavorite entity for the posts-interactions capability
 * ({@code openspec/specs/posts-interactions/spec.md}).
 *
 * <p>One favorite per user per post is enforced by the database
 * {@code UNIQUE (post_id, user_id)} constraint (see
 * {@code V6__create_post_favorites.sql}); the JPA {@link UniqueConstraint}
 * mirrors it for Hibernate DDL idempotency in tests.
 *
 * <p>State is binary (favorited / soft-deleted) and toggled by
 * {@code FavoriteService.toggle}.
 */
@Entity
@Table(
    name = "post_favorites",
    uniqueConstraints = @UniqueConstraint(
        name = "uq_post_favorites_post_user",
        columnNames = {"post_id", "user_id"}
    )
)
public class PostFavorite extends BaseEntity<PostFavorite> {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "post_id", nullable = false)
    private Post post;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    // ─── Getters ────────────────────────────────────────────────────────────

    public Post getPost() { return post; }
    public User getUser() { return user; }

    // ─── Mutators ───────────────────────────────────────────────────────────

    public void setPost(Post post) { this.post = post; }
    public void setUser(User user) { this.user = user; }
}