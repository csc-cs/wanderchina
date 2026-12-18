package com.wanderchina.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Request body for POST /api/auth/login.
 *
 * Validation (spec §R3-S9/S10):
 *   email    — not blank, well-formed email
 *   password — not blank, ≤ 64 chars
 *
 * NOTE: Login does NOT enforce password complexity (spec §R7-S8) — that is a
 * register-only rule. Login success/failure depends purely on BCrypt hash
 * comparison. Wrong passwords still increment failed_login_attempts.
 */
public record LoginRequest(

    @NotBlank(message = "email: must not be blank")
    @Email(message = "email: must be a well-formed email address")
    String email,

    @NotBlank(message = "password: must not be blank")
    @Size(max = 64, message = "password: size must be between 1 and 64")
    String password

) {}