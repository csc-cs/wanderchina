package com.wanderchina.auth.exception;

/**
 * Thrown when a rate-limit bucket is exhausted — drives the 429 response
 * with Retry-After header per spec §R1-S6, §R2-S9, §R3-S11.
 *
 * Buckets (6 total, per spec §R7):
 *   - register:  5/hour per IP, 3/hour per email
 *   - verify-email: 10/min per IP, 10/hour per email
 *   - login:     10/min per IP, 20/hour per email
 *
 * The Retry-After seconds are derived from the bucket's window-reset time
 * by RateLimitService (see §5 implementation).
 */
public class RateLimitedException extends RuntimeException {

    private final int retryAfterSec;

    public RateLimitedException(int retryAfterSec) {
        super("Too many requests");
        this.retryAfterSec = retryAfterSec;
    }

    /**
     * Overload for callers that hold a millisecond window-reset and a scope
     * label (e.g. "ip" / "email") for logging. The scope is intentionally
     * discarded — {@link GlobalExceptionHandler} only emits the seconds count
     * and reads traceId from MDC.
     */
    public RateLimitedException(String scope, long retryAfterMs) {
        this((int) Math.max(1L, (retryAfterMs + 999L) / 1000L));
    }

    public int getRetryAfterSec() {
        return retryAfterSec;
    }
}
