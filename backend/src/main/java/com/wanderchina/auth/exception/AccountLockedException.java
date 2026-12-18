package com.wanderchina.auth.exception;

/**
 * Thrown when the user's account is locked — drives the 423 response with
 * Retry-After header per spec §R2-S3, §R3-S3, §R3-S5.
 *
 * Mapped from 5 wrong passwords (login) or 5 wrong verification codes (verify-email).
 * The Retry-After header equals {@code ceil((lockedUntil - now) / 1000)} seconds,
 * which the GlobalExceptionHandler emits as both a header AND in the body.
 */
public class AccountLockedException extends RuntimeException {

    private final int retryAfterSec;

    public AccountLockedException(int retryAfterSec) {
        super("Account locked");
        this.retryAfterSec = retryAfterSec;
    }

    /**
     * Overload accepting traceId for log correlation. The traceId itself is
     * not stored — {@link GlobalExceptionHandler} reads it from MDC at
     * serialization time — but accepting it keeps AuthService call sites
     * consistent with the rest of the auth pipeline.
     */
    public AccountLockedException(String traceId, long retryAfterSec) {
        this(retryAfterSec > Integer.MAX_VALUE ? Integer.MAX_VALUE : (int) retryAfterSec);
    }

    public int getRetryAfterSec() {
        return retryAfterSec;
    }
}
