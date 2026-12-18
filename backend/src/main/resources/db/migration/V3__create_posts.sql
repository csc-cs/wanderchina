-- V3__create_posts.sql
-- ────────────────────────────────────────────────────────────────────────────
-- Creates the posts table for the posts-backend capability
-- (openspec/specs/posts-backend/spec.md).
--
-- Authoring model:
--   - Each post belongs to exactly one user via FK author_id
--   - title + content (raw Markdown) required; coverImage optional URL
--   - tags stored as PostgreSQL jsonb array; first JSON column in the codebase
--     (Hibernate 6.4 @JdbcTypeCode(SqlTypes.JSON) maps to it natively)
--   - status is a 2-state value (draft / published) with a CHECK constraint
--   - published_at is set on draft→published transition for list ordering
--
-- Soft delete convention (database-conventions.md §1 §4):
--   - BaseEntity.softDelete() writes deleted_at; read queries MUST filter
--     "deleted_at IS NULL" — see idx_posts_status_published partial index
--
-- Indexes:
--   - idx_posts_author_id         → author dashboards (drafts of one user)
--   - idx_posts_status_published  → list endpoint hot path; composite
--                                   partial index covering WHERE clause
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE posts (
    id              BIGSERIAL PRIMARY KEY,
    author_id       BIGINT       NOT NULL REFERENCES users(id),
    title           VARCHAR(200) NOT NULL,
    content         TEXT         NOT NULL,
    cover_image     TEXT,
    tags            JSONB        NOT NULL DEFAULT '[]'::jsonb,
    status          VARCHAR(16)  NOT NULL
                                CHECK (status IN ('draft','published')),
    published_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,
    version         BIGINT       NOT NULL DEFAULT 0
);

CREATE INDEX idx_posts_author_id
    ON posts (author_id);

-- Hot-path partial index: public list endpoint filters
--   status='published' AND deleted_at IS NULL ORDER BY published_at DESC
CREATE INDEX idx_posts_status_published
    ON posts (status, published_at DESC)
    WHERE status = 'published' AND deleted_at IS NULL;

-- Auto-bump updated_at on every UPDATE (mirrors V1 pattern)
CREATE OR REPLACE FUNCTION posts_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_posts_set_updated_at
    BEFORE UPDATE ON posts
    FOR EACH ROW
    EXECUTE FUNCTION posts_set_updated_at();
