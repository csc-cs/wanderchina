package com.wanderchina.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Request body for POST /api/auth/verify-email.
 *
 * Validation (spec §R2):
 *   email            — not blank, well-formed email
 *   verificationCode — not blank, exactly 6 digits
 */
public record VerifyEmailRequest(

    @NotBlank(message = "email: must not be blank")
    @Email(message = "email: must be a well-formed email address")
    String email,

    @NotBlank(message = "verificationCode: must not be blank")
    @Size(min = 6, max = 6, message = "verificationCode: size must be exactly 6")
    @Pattern(regexp = "\\d{6}", message = "verificationCode: must contain only digits")
    String verificationCode

) {}