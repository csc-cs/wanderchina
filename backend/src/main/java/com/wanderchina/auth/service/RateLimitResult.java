package com.wanderchina.auth.service;

/**
 * Result of a rate-limit check.
 *
 * @param allowed       true if the request fits within the bucket quota
 * @param retryAfterMs  ms until the bucket will have room again (0 if allowed).
 *                      Converted to seconds (ceil) by callers for the Retry-After header.
 * @param degraded      true when Redis failed and DB fallback path was taken
 *                      (alerting signal — see spec §R8-S3)
 */
public record RateLimitResult(boolean allowed, long retryAfterMs, boolean degraded) {

    public static RateLimitResult ok() {
        return new RateLimitResult(true, 0L, false);
    }

    public static RateLimitResult okDegraded() {
        return new RateLimitResult(true, 0L, true);
    }

    public static RateLimitResult limited(long retryAfterMs) {
        return new RateLimitResult(false, retryAfterMs, false);
    }

    public static RateLimitResult limitedDegraded(long retryAfterMs) {
        return new RateLimitResult(false, retryAfterMs, true);
    }
}