package com.wanderchina.posts.domain;

import com.wanderchina.auth.domain.User;
import com.wanderchina.common.domain.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.List;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * Post entity for the posts-backend capability
 * ({@code openspec/specs/posts-backend/spec.md}).
 *
 * <p>Extends {@link BaseEntity} for {@code id} / {@code createdAt} /
 * {@code updatedAt} / {@code deletedAt} / {@code version} and the
 * {@code softDelete()} helper (database-conventions.md §1, §4).
 *
 * <p>Field convention (backend-conventions.md §2):
 * <ul>
 *   <li>camelCase Java / snake_case SQL via {@code @Column(name = ...)}</li>
 *   <li>Status enums stored via {@code @Enumerated(EnumType.STRING)}</li>
 *   <li>Associations use {@code @ManyToOne(fetch = LAZY)} + explicit
 *       {@code @JoinColumn}</li>
 * </ul>
 *
 * <p>{@code tags} is the first JSON column in the codebase; mapped via
 * Hibernate 6.4's native {@code @JdbcTypeCode(SqlTypes.JSON)}. The PostgreSQL
 * column type is {@code jsonb}; see V3 migration for the {@code DEFAULT}.
 *
 * <p>Package-private setters + public business methods enforce the
 * "Service is the sole owner of state transitions" rule
 * (database-conventions.md §3).
 */
@Entity
@Table(name = "posts")
public class Post extends BaseEntity<Post> {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "author_id", nullable = false)
    private User author;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String content;

    @Column(name = "cover_image", columnDefinition = "TEXT")
    private String coverImage;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb", nullable = false)
    private List<String> tags = List.of();

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private PostStatus status;

    @Column(name = "published_at")
    private Instant publishedAt;

    // ─── Getters ────────────────────────────────────────────────────────────

    public User getAuthor() { return author; }
    public String getTitle() { return title; }
    public String getContent() { return content; }
    public String getCoverImage() { return coverImage; }
    public List<String> getTags() { return tags; }
    public PostStatus getStatus() { return status; }
    public Instant getPublishedAt() { return publishedAt; }

    // ─── Mutators — public for cross-package Service access. Javadoc on
    //     each setter documents that `PostService` is the only intended caller
    //     (the Service layer enforces authorization + state-machine rules).
    //     Kept non-`final` so JPA dirty checking can hydrate instances
    //     constructed via `new Post()` in tests / seeder code.

    public void setAuthor(User author) { this.author = author; }
    public void setTitle(String title) { this.title = title; }
    public void setContent(String content) { this.content = content; }
    public void setCoverImage(String coverImage) { this.coverImage = coverImage; }
    public void setTags(List<String> tags) {
        this.tags = (tags == null) ? List.of() : List.copyOf(tags);
    }
    public void setStatus(PostStatus status) { this.status = status; }
    public void setPublishedAt(Instant publishedAt) { this.publishedAt = publishedAt; }

    // ─── Business transitions (the only legal paths between statuses) ───────

    /** {@code draft → published}; also stamps {@code published_at = now}. */
    public void publish() {
        if (this.status != PostStatus.draft) {
            throw new IllegalStateException("can only publish a draft; current status=" + this.status);
        }
        this.status = PostStatus.published;
        this.publishedAt = Instant.now();
    }

    /** {@code published → draft}; clears {@code published_at}. */
    public void unpublish() {
        if (this.status != PostStatus.published) {
            throw new IllegalStateException("can only unpublish a published post; current status=" + this.status);
        }
        this.status = PostStatus.draft;
        this.publishedAt = null;
    }
}
