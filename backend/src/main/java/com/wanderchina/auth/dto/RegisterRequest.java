package com.wanderchina.auth.dto;

import com.wanderchina.auth.validation.PasswordComplexity;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Request body for POST /api/auth/register.
 *
 * Validation (spec §R1-S3/S4, §Requirement: Password Rule):
 *   email    — not blank, well-formed email, ≤ 255 chars
 *   password — not blank, 8-64 chars, MUST have uppercase AND lowercase
 *
 * The {@code @PasswordComplexity} custom validator enforces the strict rule
 * (replaces the auth-module v1.1.0 mock rule "≥2 of [letter, digit, special]").
 *
 * Email normalization (trim + lowercase) happens in the service layer,
 * NOT in this DTO — the DTO just accepts the raw input.
 */
public record RegisterRequest(

    @NotBlank(message = "email: must not be blank")
    @Email(message = "email: must be a well-formed email address")
    @Size(max = 255, message = "email: size must be between 1 and 255")
    String email,

    @NotBlank(message = "password: must not be blank")
    @Size(min = 8, max = 64, message = "password: must contain at least one uppercase letter and one lowercase letter, length must be 8 to 64")
    @PasswordComplexity
    String password

) {}