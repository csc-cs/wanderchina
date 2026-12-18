package com.wanderchina.auth.service;

/**
 * Rate-limit bucket discriminator. Each (op, bucketType) pair maps to
 * exactly one bucket in {@link RateLimitService#BUCKETS}.
 *
 * spec §R7 (Rate Limiting — 6 Buckets) defines:
 *   IP    — limiter by client IP address (extracted via X-Forwarded-For)
 *   EMAIL — limiter by submitted email address (lowercased)
 *
 * <p>{@code USER} was added for the {@code posts-write} bucket
 * (posts-backend spec §Requirement: 写限流): writes are limited per
 * authenticated user id, since the write path always carries a JWT.
 */
public enum BucketType {
    IP,
    EMAIL,
    USER
}