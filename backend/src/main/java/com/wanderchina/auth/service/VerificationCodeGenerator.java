package com.wanderchina.auth.service;

import java.security.SecureRandom;
import org.springframework.stereotype.Component;

/**
 * Generates 6-digit numeric verification codes using {@link SecureRandom}.
 *
 * Why zero-pad to 6 digits: spec §R2-S4 requires the wire format to be exactly
 * 6 characters (so {@code 0042} not {@code 42}). The {@link String#format}
 * pads with leading zeros to keep the format stable across numbers < 100000.
 *
 * Why {@code nextInt(1_000_000)}: avoids the modulo bias you'd get from
 * {@code nextInt(900_000) + 100_000} by sampling the full uniform range and
 * formatting — every 6-digit code is equally likely.
 */
@Component
public class VerificationCodeGenerator {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final int CODE_BOUND = 1_000_000; // 0..999_999

    public String nextCode() {
        int n = RANDOM.nextInt(CODE_BOUND);
        return String.format("%06d", n);
    }
}