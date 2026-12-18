-- V1__create_users.sql
-- ────────────────────────────────────────────────────────────────────────────
-- Creates the users table with 13 fields per spec §real-auth-backend §6.1.
-- Indexes:
--   - UNIQUE on lower(email) for case-insensitive duplicate detection
--   - Partial index on status (excluding deleted) for active user lookups
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE users (
    id                            BIGSERIAL PRIMARY KEY,
    email                         VARCHAR(255) NOT NULL UNIQUE,
    username                      VARCHAR(64),
    password_hash                 VARCHAR(255) NOT NULL,
    status                        VARCHAR(32)  NOT NULL
                                  CHECK (status IN ('active','locked','deleted','email_unverified')),
    failed_login_attempts         INTEGER      NOT NULL DEFAULT 0,
    locked_until                  TIMESTAMPTZ,
    email_verified_at             TIMESTAMPTZ,
    verification_code             VARCHAR(6),
    verification_code_expires_at  TIMESTAMPTZ,
    verification_code_attempts    INTEGER      NOT NULL DEFAULT 0,
    created_at                    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at                    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    deleted_at                    TIMESTAMPTZ,
    -- Optimistic lock (optional, MVP) — design.md §Decision 7
    version                       BIGINT       NOT NULL DEFAULT 0
);

-- Case-insensitive email lookup (matches normalizeEmail() in spec §R1-S5)
CREATE INDEX idx_users_email_lower ON users (LOWER(email));

-- Partial index — speed up "active user" queries by excluding deleted rows
CREATE INDEX idx_users_status_active
    ON users (status)
    WHERE status != 'deleted';

-- Auto-bump updated_at on UPDATE
CREATE OR REPLACE FUNCTION users_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_set_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION users_set_updated_at();