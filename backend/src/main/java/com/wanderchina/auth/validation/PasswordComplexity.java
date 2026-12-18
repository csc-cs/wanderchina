package com.wanderchina.auth.validation;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;
import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Custom Bean Validation constraint for password strength per spec
 * §Requirement: Password Rule.
 *
 * Rule (MUST enforce all):
 *   - Length ∈ [8, 64]
 *   - Contains at least one uppercase letter  ([A-Z])
 *   - Contains at least one lowercase letter  ([a-z])
 *
 * Digits and special characters are OPTIONAL — added for CJK users who may
 * not have easy access to them on certain input methods.
 *
 * Failure message (must match spec text byte-for-byte):
 *   "password: must contain at least one uppercase letter and one lowercase letter, length must be 8 to 64"
 *
 * Applied to: RegisterRequest.password only.
 * Login endpoint does NOT enforce complexity (spec §R7-S8).
 */
@Documented
@Constraint(validatedBy = PasswordComplexityValidator.class)
@Target({ ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT })
@Retention(RetentionPolicy.RUNTIME)
public @interface PasswordComplexity {

    String message() default "password: must contain at least one uppercase letter and one lowercase letter, length must be 8 to 64";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}