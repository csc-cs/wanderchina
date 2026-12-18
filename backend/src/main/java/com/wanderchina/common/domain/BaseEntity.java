package com.wanderchina.common.domain;

import jakarta.persistence.Column;
import jakarta.persistence.EntityListeners;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.MappedSuperclass;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Version;
import java.time.Instant;

/**
 * Base JPA entity for all wanderchina domain entities.
 *
 * Carries the common fields every entity needs:
 *   - id (Long, IDENTITY auto-increment; matches V1__create_users.sql convention)
 *   - createdAt / updatedAt (managed by @PrePersist / @PreUpdate)
 *   - deletedAt (soft-delete marker)
 *   - version (@Version optimistic lock)
 *
 * Conventions (see {@code openspec/conventions/database-conventions.md}):
 *   - Snake-case column names to align with Flyway SQL
 *   - @PrePersist/@PreUpdate mirror User.java lifecycle hooks
 *   - Subclasses MUST NOT redeclare these fields
 *
 * NOTE: User.java currently does NOT extend this class (legacy inlined fields);
 * migrating User is a separate, future OpenSpec change.
 *
 * @param <T> concrete subclass type (for fluent softDelete return)
 */
@MappedSuperclass
@EntityListeners(jakarta.persistence.EntityListeners.class) // placeholder; subclasses may override
public abstract class BaseEntity<T extends BaseEntity<T>> {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id")
    private Long id;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    @Version
    @Column(name = "version", nullable = false)
    private Long version;

    // ─── JPA lifecycle hooks ────────────────────────────────────────────────

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (createdAt == null) createdAt = now;
        if (updatedAt == null) updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }

    // ─── Soft-delete public API ─────────────────────────────────────────────

    /** Mark this entity as soft-deleted. Caller MUST still flush to persist. */
    @SuppressWarnings("unchecked")
    public T softDelete() {
        this.deletedAt = Instant.now();
        return (T) this;
    }

    public boolean isDeleted() {
        return deletedAt != null;
    }

    // ─── Getters (no public setters for timestamps — JPA-managed) ──────────

    public Long getId() { return id; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Instant getDeletedAt() { return deletedAt; }
    public Long getVersion() { return version; }

    /**
     * Package-private setter for deletedAt — only callable by repository internals.
     * Business code should use {@link #softDelete()} instead.
     */
    void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }
}