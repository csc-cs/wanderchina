-- V2__create_rate_limit_events.sql
-- ────────────────────────────────────────────────────────────────────────────
-- Fallback table for rate limiting when Redis is unavailable
-- (spec §R8-S3 / design.md §Decision 3).
--
-- Redis is primary; this table is the degraded-mode write target so that
-- requests still proceed (fail-open for availability per spec).
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE rate_limit_events (
    id           BIGSERIAL PRIMARY KEY,
    bucket_key   VARCHAR(128) NOT NULL,   -- 'register:ip:1.2.3.4' | 'login:email:alice@x.com'
    op           VARCHAR(32)  NOT NULL,   -- 'register' | 'verify-email' | 'login'
    occurred_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Composite index for the "count in last window" query
-- (SELECT COUNT(*) FROM rate_limit_events WHERE bucket_key = ? AND occurred_at > now() - interval '1 hour')
CREATE INDEX idx_rl_bucket_time
    ON rate_limit_events (bucket_key, occurred_at DESC);

-- Auto-prune: events older than 7 days (cleanup job runs daily at 03:00 UTC)
-- This is the "tombstone TTL" so the table doesn't grow unbounded.
CREATE INDEX idx_rl_occurred_at
    ON rate_limit_events (occurred_at);