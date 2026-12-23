package com.wanderchina.auth.domain;

import java.time.Instant;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import jakarta.persistence.LockModeType;

/**
 * JPA repository for {@link User}. Custom finder methods:
 *
 *   - {@link #findByEmail(String)} — case-insensitive via {@code LOWER(email)} index
 *   - {@link #findByEmailForUpdate(String)} — pessimistic lock for
 *     state-machine transitions (avoids lost updates on concurrent login attempts).
 *     Uses explicit {@code @Query} so the method name {@code ForUpdate} is NOT
 *     parsed as a property navigation (which would otherwise raise
 *     {@code PropertyReferenceException}).
 */
@Repository
public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    /**
     * Pessimistic-write lock — used inside transactions when we read a user,
     * mutate {@code failedLoginAttempts} / {@code lockedUntil} / {@code status},
     * and write back. The lock prevents two concurrent login attempts from
     * both passing the {@code failedLoginAttempts >= 5} check.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT u FROM User u WHERE LOWER(u.email) = LOWER(?1)")
    Optional<User> findByEmailForUpdate(String email);

    /**
     * Atomically bump the failed-login counter and, once it reaches
     * {@code threshold}, flip the user to locked in the same statement.
     *
     * <p>This exists because {@link com.wanderchina.auth.service.AuthService#login}
     * runs in a transaction that is rolled back when it throws the 401/423
     * exception — a plain {@code save()} of the mutated entity would be rolled
     * back too, silently disabling the account-lockout mechanism. A single
     * atomic UPDATE sidesteps that: the counter is persisted independently of
     * the caller's transaction, and the lock decision is made by the database
     * (no read-check-write race).
     */
    @Modifying
    @Query("UPDATE User u SET "
        + "u.failedLoginAttempts = u.failedLoginAttempts + 1, "
        + "u.status = CASE WHEN (u.failedLoginAttempts + 1) >= :threshold THEN :lockedStatus ELSE u.status END, "
        + "u.lockedUntil = CASE WHEN (u.failedLoginAttempts + 1) >= :threshold THEN :lockedUntil ELSE u.lockedUntil END "
        + "WHERE u.id = :id")
    int recordFailedLogin(@Param("id") Long id,
                          @Param("threshold") int threshold,
                          @Param("lockedStatus") UserStatus lockedStatus,
                          @Param("lockedUntil") Instant lockedUntil);

    /**
     * Mirror of {@link #recordFailedLogin} for the verify-email code attempts.
     */
    @Modifying
    @Query("UPDATE User u SET "
        + "u.verificationCodeAttempts = u.verificationCodeAttempts + 1, "
        + "u.status = CASE WHEN (u.verificationCodeAttempts + 1) >= :threshold THEN :lockedStatus ELSE u.status END, "
        + "u.lockedUntil = CASE WHEN (u.verificationCodeAttempts + 1) >= :threshold THEN :lockedUntil ELSE u.lockedUntil END "
        + "WHERE u.id = :id")
    int recordFailedVerification(@Param("id") Long id,
                                 @Param("threshold") int threshold,
                                 @Param("lockedStatus") UserStatus lockedStatus,
                                 @Param("lockedUntil") Instant lockedUntil);
}