package com.wanderchina.auth.dto;

import com.wanderchina.auth.domain.User;
import com.wanderchina.auth.domain.UserStatus;
import java.time.Instant;

/**
 * User Value Object — the 6-field whitelist returned by ALL 4 endpoints.
 *
 * This is the SOLE shape users see — entity User has 14 fields but only
 * these 6 are exposed. See spec §R4-S5: "response body MUST NOT contain
 * passwordHash, verificationCode, ...".
 *
 * Construction helpers:
 *   {@link #from(User)} — build from JPA entity (e.g. after register/login).
 */
public record UserVO(
    Long id,
    String username,
    String email,
    UserStatus status,
    Instant createdAt,
    Instant updatedAt
) {
    public static UserVO from(User u) {
        return new UserVO(
            u.getId(),
            u.getUsername(),
            u.getEmail(),
            u.getStatus(),
            u.getCreatedAt(),
            u.getUpdatedAt()
        );
    }
}