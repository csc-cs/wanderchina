package com.wanderchina.auth.service;

import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * BCrypt password hasher (cost = 12). Spec §R9-S6.
 *
 * Cost=12 ≈ 250ms per hash on a modern CPU — acceptable for a login-heavy
 * flow because failed-attempt protection (5 attempts → lock) caps the
 * worst-case attacker burn. See ADR-009.
 */
@Component
public class PasswordHasher {

    private static final int COST = 12;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(COST);

    public String hash(String plain) {
        return encoder.encode(plain);
    }

    public boolean matches(String plain, String storedHash) {
        if (storedHash == null || storedHash.isBlank()) {
            return false;
        }
        return encoder.matches(plain, storedHash);
    }
}