-- V5__create_post_votes.sql
-- ────────────────────────────────────────────────────────────────────────────
-- Creates the post_votes table for the posts-interactions capability
-- (openspec/specs/posts-interactions/spec.md).
--
-- One-vote-per-user is enforced by UNIQUE (post_id, user_id) at the DB level;
-- Service layer still uses PESSIMISTIC_WRITE to avoid the application-side
-- "find then write" race (UNIQUE is the safety net, not the primary mechanism).
--
-- vote_type is a 2-state value with a CHECK constraint ('up' / 'down').
-- Soft-deleted rows keep the UNIQUE slot, mirroring the users.email UNIQUE
-- convention (spec real-auth-backend §R1-S5).
--
-- Indexes:
--   - idx_post_votes_post_type → upCount / downCount aggregation hot path
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE post_votes (
    id          BIGSERIAL PRIMARY KEY,
    post_id     BIGINT       NOT NULL REFERENCES posts(id),
    user_id     BIGINT       NOT NULL REFERENCES users(id),
    vote_type   VARCHAR(8)   NOT NULL
                            CHECK (vote_type IN ('up','down')),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    deleted_at  TIMESTAMPTZ,
    version     BIGINT       NOT NULL DEFAULT 0,
    UNIQUE (post_id, user_id)
);

CREATE INDEX idx_post_votes_post_type
    ON post_votes (post_id, vote_type);

-- Auto-bump updated_at on every UPDATE (mirrors V1 / V3 / V4 pattern)
CREATE OR REPLACE FUNCTION post_votes_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_post_votes_set_updated_at
    BEFORE UPDATE ON post_votes
    FOR EACH ROW
    EXECUTE FUNCTION post_votes_set_updated_at();