package com.wanderchina.auth.service;

import java.time.Duration;

/**
 * Rate-limit bucket configuration.
 *
 * One bucket = (operation, BucketType) → max N requests per window W.
 * 6 buckets total per spec §R7:
 *
 *   register:ip        — 5  per 1 hour
 *   register:email     — 3  per 1 hour
 *   verify-email:ip    — 10 per 1 minute
 *   verify-email:email — 10 per 1 hour
 *   login:ip           — 10 per 1 minute
 *   login:email        — 20 per 1 hour
 *
 * Tuning these in production: consider seasonal spikes, not currently env-driven
 * (per spec §R8-S1 — "hard-coded constants in RATE_LIMITS config").
 */
public record BucketConfig(int perWindow, Duration window) {

    public long windowMs() {
        return window.toMillis();
    }
}