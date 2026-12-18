package com.wanderchina.auth.service;

import jakarta.annotation.PostConstruct;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.ClassPathResource;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * Distributed rate limiter — 6 buckets per spec §R7, atomic via Redis Lua,
 * with DB fallback when Redis is unavailable (spec §R8-S3).
 *
 * Usage:
 *   RateLimitResult r = rateLimitService.check("login", BucketType.IP, "1.2.3.4");
 *   if (!r.allowed()) throw new RateLimitedException((int) Math.ceil(r.retryAfterMs() / 1000.0));
 *
 * Bucket key format (Redis):
 *   auth:rl:{op}:{bucket_type}:{value}
 *   e.g. auth:rl:login:ip:1.2.3.4
 *
 * Fallback table (when Redis is down):
 *   rate_limit_events(bucket_key, op, occurred_at) — Flyway V2
 *
 * Failed-open philosophy: if both Redis AND DB are down, the request is
 * ALLOWED (spec §R8-S3 — "fail-open for availability; alert fires for ops").
 */
@Service
public class RateLimitService {

    private static final Logger log = LoggerFactory.getLogger(RateLimitService.class);

    /**
     * Buckets per spec §R7. Hard-coded constants (per spec §R8-S1).
     * Outer key is operation ("register" / "verify-email" / "login" /
     * "posts-write"), inner map is BucketType → BucketConfig.
     */
    public static final Map<String, Map<BucketType, BucketConfig>> BUCKETS = Map.of(
        "register", Map.of(
            BucketType.IP,    new BucketConfig(5,  Duration.ofHours(1)),
            BucketType.EMAIL, new BucketConfig(3,  Duration.ofHours(1))
        ),
        "verify-email", Map.of(
            BucketType.IP,    new BucketConfig(10, Duration.ofMinutes(1)),
            BucketType.EMAIL, new BucketConfig(10, Duration.ofHours(1))
        ),
        "login", Map.of(
            BucketType.IP,    new BucketConfig(10, Duration.ofMinutes(1)),
            BucketType.EMAIL, new BucketConfig(20, Duration.ofHours(1))
        ),
        // posts-backend spec §Requirement: 写限流 — 10 writes per 60s per user.
        // POST /api/posts and PATCH /api/posts/:id share this one bucket.
        "posts-write", Map.of(
            BucketType.USER, new BucketConfig(10, Duration.ofMinutes(1))
        )
    );

    /** Shared by the auth and posts modules — the op name separates them. */
    private static final String KEY_PREFIX = "rl";

    private final StringRedisTemplate redis;
    private final JdbcTemplate jdbc;
    private final RedisScript<List> slidingWindowScript;

    public RateLimitService(StringRedisTemplate redis, JdbcTemplate jdbc) {
        this.redis = redis;
        this.jdbc = jdbc;
        this.slidingWindowScript = new DefaultRedisScript<>(
            readLuaScript(),
            List.class
        );
    }

    private static String readLuaScript() {
        try (var in = new ClassPathResource("lua/sliding_window.lua").getInputStream()) {
            return new String(in.readAllBytes());
        } catch (Exception e) {
            throw new IllegalStateException("Failed to load sliding_window.lua", e);
        }
    }

    // ─── Public API ─────────────────────────────────────────────────────────

    /**
     * Check (and atomically consume) one slot in the named bucket.
     * Throws nothing — always returns a {@link RateLimitResult}. Callers
     * map {@code !allowed} → {@link com.wanderchina.auth.exception.RateLimitedException}.
     */
    public RateLimitResult check(String op, BucketType type, String value) {
        BucketConfig cfg = BUCKETS.get(op).get(type);
        String key = buildKey(op, type, value);
        long now = System.currentTimeMillis();
        String entryId = UUID.randomUUID().toString();

        try {
            @SuppressWarnings("unchecked")
            List<Long> result = redis.execute(
                slidingWindowScript,
                List.of(key),
                String.valueOf(now),
                String.valueOf(cfg.windowMs()),
                String.valueOf(cfg.perWindow()),
                entryId
            );
            // Lua returns { allowed:0|1, retryMs:number }
            long allowed = result.get(0);
            long retryMs = result.get(1);
            return allowed == 1L
                ? RateLimitResult.ok()
                : RateLimitResult.limited(retryMs);

        } catch (DataAccessException ex) {
            // ─── Degraded mode: fallback to DB rate_limit_events ──────────
            // Catches RedisConnectionFailureException + all other Spring Data
            // exceptions (RedisConnectionFailureException extends
            // DataAccessException, so the multi-catch form is illegal per JLS §14.20.2).
            log.warn("[rate-limit] Redis unavailable, falling back to DB. op={} type={} reason={}",
                op, type, ex.getClass().getSimpleName());
            return fallbackToDb(op, type, value, cfg, now);
        }
    }

    // ─── Fallback (Redis → DB) ──────────────────────────────────────────────

    private RateLimitResult fallbackToDb(String op, BucketType type, String value,
                                          BucketConfig cfg, long now) {
        String bucketKey = op + ":" + type.name().toLowerCase() + ":" + value;
        try {
            // 1. Evict rows older than window
            long windowStart = now - cfg.windowMs();
            jdbc.update(
                "DELETE FROM rate_limit_events WHERE bucket_key = ? AND occurred_at < ?",
                bucketKey,
                new java.sql.Timestamp(windowStart)
            );
            // 2. Count current
            Integer count = jdbc.queryForObject(
                "SELECT COUNT(*) FROM rate_limit_events WHERE bucket_key = ? AND occurred_at >= ?",
                Integer.class,
                bucketKey,
                new java.sql.Timestamp(windowStart)
            );
            if (count != null && count >= cfg.perWindow()) {
                long retryMs = cfg.windowMs();
                return RateLimitResult.limitedDegraded(retryMs);
            }
            // 3. Insert new event
            jdbc.update(
                "INSERT INTO rate_limit_events (bucket_key, op, occurred_at) VALUES (?, ?, NOW())",
                bucketKey, op
            );
            return RateLimitResult.okDegraded();
        } catch (DataAccessException dbEx) {
            // ─── Both Redis AND DB unavailable: fail-open ───────────────
            log.error("[rate-limit] Redis + DB both unavailable. Failing open. op={} type={}",
                op, type, dbEx);
            return RateLimitResult.okDegraded();
        }
    }

    // ─── helpers ────────────────────────────────────────────────────────────

    private static String buildKey(String op, BucketType type, String value) {
        return KEY_PREFIX + ":" + op + ":" + type.name().toLowerCase() + ":" + value;
    }
}