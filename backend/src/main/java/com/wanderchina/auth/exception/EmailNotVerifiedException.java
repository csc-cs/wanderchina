package com.wanderchina.auth.exception;

/**
 * Thrown when a user with status='email_unverified' tries to log in —
 * drives the 403 "Email not verified" response per spec §R3-S6.
 *
 * Invariant (spec §R6-S2): this exception is thrown BEFORE any password
 * check, BEFORE reading failed_login_attempts. So the counter and locked_until
 * are NEVER modified for an email_unverified user.
 */
public class EmailNotVerifiedException extends RuntimeException {

    public EmailNotVerifiedException() {
        super("Email not verified");
    }

    /**
     * Overload accepting traceId for log correlation. traceId itself is not
     * stored — {@link GlobalExceptionHandler} reads it from MDC.
     */
    public EmailNotVerifiedException(String traceId) {
        super("Email not verified");
    }
}
