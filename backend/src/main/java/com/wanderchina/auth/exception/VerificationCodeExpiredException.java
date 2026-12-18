package com.wanderchina.auth.exception;

/**
 * Thrown when the user's verification code is null OR has expired —
 * drives the 410 "Verification code expired" response per spec §R2-S4.
 *
 * Invariant (spec §R2-S4): verification_code_attempts is NOT incremented
 * when this exception is thrown (the user can't brute-force by waiting).
 */
public class VerificationCodeExpiredException extends RuntimeException {

    public VerificationCodeExpiredException() {
        super("Verification code expired");
    }

    /**
     * Overload accepting traceId for log correlation. traceId itself is not
     * stored — {@link GlobalExceptionHandler} reads it from MDC.
     */
    public VerificationCodeExpiredException(String traceId) {
        super("Verification code expired");
    }
}
