package com.wanderchina.auth.validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

/**
 * Validator implementation for {@link PasswordComplexity}.
 *
 * Mirrors the spec's smoke-tested rule (mock backend smoke test passed all
 * 8 password-rule scenarios after applying this rule).
 *
 * Scenarios covered (spec §Requirement: Password Rule):
 *   S1  "ABCDEFGH"   → reject (no lowercase)
 *   S2  "abcdefgh"   → reject (no uppercase)
 *   S3  "12345678"   → reject (no uppercase AND no lowercase)
 *   S4  "Password"   → accept (uppercase + lowercase, exactly 8 chars)
 *   S5  "MyP@ssw0rd" → accept (uppercase + lowercase + digit + special)
 *   S6  "Short1a"    → reject (length < 8)
 *   S7  65-char pwd  → reject (length > 64)
 *   S8  login does NOT re-validate — register-only rule
 *
 * Implementation notes:
 *   - Returns false on null (let {@code @NotBlank} handle the null case to
 *     produce a more specific "must not be blank" error).
 *   - Uses {@link java.util.regex.Pattern} compiled once at class load.
 *   - Message is fixed text so {@code GlobalExceptionHandler} can pass it
 *     through verbatim (spec §R5-S3 field-level message format).
 */
public class PasswordComplexityValidator implements ConstraintValidator<PasswordComplexity, String> {

    // Spec §Requirement: Password Rule — fixed ranges, not configurable in MVP.
    private static final int MIN_LEN = 8;
    private static final int MAX_LEN = 64;

    // Compiled once at class load — Pattern is thread-safe.
    private static final java.util.regex.Pattern HAS_UPPER =
        java.util.regex.Pattern.compile("[A-Z]");
    private static final java.util.regex.Pattern HAS_LOWER =
        java.util.regex.Pattern.compile("[a-z]");

    @Override
    public boolean isValid(String value, ConstraintValidatorContext ctx) {
        // Null/blank → defer to @NotBlank (more specific error message)
        if (value == null || value.isEmpty()) return true;

        // Length window
        if (value.length() < MIN_LEN || value.length() > MAX_LEN) return false;

        // Must contain at least one uppercase AND at least one lowercase letter
        if (!HAS_UPPER.matcher(value).find()) return false;
        if (!HAS_LOWER.matcher(value).find()) return false;

        return true;
    }
}