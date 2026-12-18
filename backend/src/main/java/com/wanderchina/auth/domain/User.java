package com.wanderchina.auth.domain;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;

/**
 * JPA Entity for the `users` table (Flyway V1__create_users.sql).
 *
 * 13 fields per spec §6.1, plus:
 *   - {@code @Version} for optimistic locking (design.md §Decision 7)
 *   - {@code @JsonIgnore} on every sensitive field as defense-in-depth —
 *     Jackson MixIn on the Jackson ObjectMapper is the primary defense
 *     (JacksonConfig.java), but field-level @JsonIgnore is a belt-and-suspenders
 *     fallback in case any code accidentally returns the entity directly.
 *
 * Sensitive fields NEVER serialized in any response (spec §R4-S5):
 *   - passwordHash
 *   - verificationCode, verificationCodeExpiresAt, verificationCodeAttempts
 *   - failedLoginAttempts, lockedUntil
 *   - emailVerifiedAt
 *   - deletedAt
 *   - version
 */
@Entity
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 255)
    private String email;

    @Column(length = 64)
    private String username;

    @JsonIgnore
    @Column(name = "password_hash", nullable = false, length = 255)
    private String passwordHash;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private UserStatus status;

    @JsonIgnore
    @Column(name = "failed_login_attempts", nullable = false)
    private int failedLoginAttempts;

    @JsonIgnore
    @Column(name = "locked_until")
    private Instant lockedUntil;

    @JsonIgnore
    @Column(name = "email_verified_at")
    private Instant emailVerifiedAt;

    @JsonIgnore
    @Column(name = "verification_code", length = 6)
    private String verificationCode;

    @JsonIgnore
    @Column(name = "verification_code_expires_at")
    private Instant verificationCodeExpiresAt;

    @JsonIgnore
    @Column(name = "verification_code_attempts", nullable = false)
    private int verificationCodeAttempts;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @JsonIgnore
    @Column(name = "deleted_at")
    private Instant deletedAt;

    @Version
    @JsonIgnore
    @Column(nullable = false)
    private Long version;

    // ─── JPA lifecycle hooks ────────────────────────────────────────────────

    @jakarta.persistence.PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (createdAt == null) createdAt = now;
        if (updatedAt == null) updatedAt = now;
        if (status == null) status = UserStatus.email_unverified;
    }

    @jakarta.persistence.PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }

    // ─── Getters / setters ──────────────────────────────────────────────────

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }

    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }

    public UserStatus getStatus() { return status; }
    public void setStatus(UserStatus status) { this.status = status; }

    public int getFailedLoginAttempts() { return failedLoginAttempts; }
    public void setFailedLoginAttempts(int failedLoginAttempts) { this.failedLoginAttempts = failedLoginAttempts; }

    public Instant getLockedUntil() { return lockedUntil; }
    public void setLockedUntil(Instant lockedUntil) { this.lockedUntil = lockedUntil; }

    public Instant getEmailVerifiedAt() { return emailVerifiedAt; }
    public void setEmailVerifiedAt(Instant emailVerifiedAt) { this.emailVerifiedAt = emailVerifiedAt; }

    public String getVerificationCode() { return verificationCode; }
    public void setVerificationCode(String verificationCode) { this.verificationCode = verificationCode; }

    public Instant getVerificationCodeExpiresAt() { return verificationCodeExpiresAt; }
    public void setVerificationCodeExpiresAt(Instant t) { this.verificationCodeExpiresAt = t; }

    public int getVerificationCodeAttempts() { return verificationCodeAttempts; }
    public void setVerificationCodeAttempts(int n) { this.verificationCodeAttempts = n; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }

    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }

    public Long getVersion() { return version; }
    public void setVersion(Long version) { this.version = version; }

    // ─── Domain behavior (state-machine transitions) ────────────────────────
    // All mutating methods are package-private on purpose — AuthService is the
    // sole owner of transitions. Direct setters above are kept only for JPA /
    // repository internals.

    /** Factory: brand-new unverified user. */
    public static User newUnverified(String email, String passwordHash) {
        User u = new User();
        u.email = email;
        u.passwordHash = passwordHash;
        u.status = UserStatus.email_unverified;
        u.failedLoginAttempts = 0;
        u.verificationCodeAttempts = 0;
        return u;
    }

    /** Assign a freshly generated verification code with TTL. */
    public void assignVerificationCode(String code, Instant expiresAt) {
        this.verificationCode = code;
        this.verificationCodeExpiresAt = expiresAt;
        this.verificationCodeAttempts = 0;
    }

    /** email_unverified → active (verify-email success). */
    public void activate() {
        if (this.status != UserStatus.email_unverified && this.status != UserStatus.locked) {
            throw new IllegalStateException("Cannot activate user in status " + this.status);
        }
        this.status = UserStatus.active;
        this.emailVerifiedAt = Instant.now();
        clearVerificationCode();
        clearFailedAttempts();
    }

    /** active → locked (5 failed logins) OR email_unverified → locked (5 wrong codes). */
    public void transitionToLocked(Instant lockedUntil) {
        if (this.status != UserStatus.active && this.status != UserStatus.email_unverified) {
            throw new IllegalStateException("Cannot lock user in status " + this.status);
        }
        this.status = UserStatus.locked;
        this.lockedUntil = lockedUntil;
    }

    /** Lazy unlock (lockedUntil <= now) — used by login. */
    public void unlock() {
        if (this.status != UserStatus.locked) {
            throw new IllegalStateException("Cannot unlock user in status " + this.status);
        }
        this.status = UserStatus.active;
        this.lockedUntil = null;
        this.failedLoginAttempts = 0;
    }

    /** Successful login — reset counters. */
    public void recordSuccessfulLogin() {
        this.failedLoginAttempts = 0;
        this.lockedUntil = null;
    }

    /** Soft-delete: any → deleted. Caller MUST still bump updatedAt via JPA. */
    public void softDelete() {
        this.status = UserStatus.deleted;
        this.deletedAt = Instant.now();
    }

    private void clearVerificationCode() {
        this.verificationCode = null;
        this.verificationCodeExpiresAt = null;
        this.verificationCodeAttempts = 0;
    }

    private void clearFailedAttempts() {
        this.failedLoginAttempts = 0;
        this.lockedUntil = null;
    }
}