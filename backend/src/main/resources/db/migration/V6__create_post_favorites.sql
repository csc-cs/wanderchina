-- V6__create_post_favorites.sql
-- ────────────────────────────────────────────────────────────────────────────
-- Creates the post_favorites table for the posts-interactions capability
-- (openspec/specs/posts-interactions/spec.md).
--
-- One-favorite-per-(post, user) is enforced by UNIQUE (post_id, user_id).
-- Service layer toggles via softDelete() / save() under PESSIMISTIC_WRITE.
--
-- Indexes:
--   - idx_post_favorites_user_created → "my favorites" paged list hot path
--                                       (WHERE user_id=? AND deleted_at IS NULL
--                                        ORDER BY created_at DESC)
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE post_favorites (
    id          BIGSERIAL PRIMARY KEY,
    post_id     BIGINT       NOT NULL REFERENCES posts(id),
    user_id     BIGINT       NOT NULL REFERENCES users(id),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    deleted_at  TIMESTAMPTZ,
    version     BIGINT       NOT NULL DEFAULT 0,
    UNIQUE (post_id, user_id)
);

CREATE INDEX idx_post_favorites_user_created
    ON post_favorites (user_id, created_at DESC);

-- Auto-bump updated_at on every UPDATE (mirrors V1 / V3 / V4 / V5 pattern)
CREATE OR REPLACE FUNCTION post_favorites_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_post_favorites_set_updated_at
    BEFORE UPDATE ON post_favorites
    FOR EACH ROW
    EXECUTE FUNCTION post_favorites_set_updated_at();