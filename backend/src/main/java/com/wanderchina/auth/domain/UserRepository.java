package com.wanderchina.auth.domain;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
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
}