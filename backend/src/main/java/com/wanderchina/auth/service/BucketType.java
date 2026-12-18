package com.wanderchina.auth.service;

/**
 * Rate-limit bucket discriminator. Each (op, bucketType) pair maps to
 * exactly one bucket in {@link RateLimitService#BUCKETS}.
 *
 * spec §R7 (Rate Limiting — 6 Buckets) defines:
 *   IP    — limiter by client IP address (extracted via X-Forwarded-For)
 *   EMAIL — limiter by submitted email address (lowercased)
 */
public enum BucketType {
    IP,
    EMAIL
}