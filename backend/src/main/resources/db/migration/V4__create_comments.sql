-- V4__create_comments.sql
-- ────────────────────────────────────────────────────────────────────────────
-- Creates the comments table for the posts-interactions capability
-- (openspec/specs/posts-interactions/spec.md).
--
-- Self-referencing parent_comment_id for the comment thread (null = top-level).
-- Database-level CHECK length(content) BETWEEN 1 AND 2000 mirrors the
-- application-layer @NotBlank @Size(max=2000) on CreateCommentRequest.content.
--
-- Indexes:
--   - idx_comments_post_parent → top-level paged list hot path
--                                 (WHERE post_id=? AND parent_comment_id IS NULL)
--   - idx_comments_parent      → replies list per parent
--   - idx_comments_user        → "my comments" dashboards (future)
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE comments (
    id                  BIGSERIAL PRIMARY KEY,
    post_id             BIGINT       NOT NULL REFERENCES posts(id),
    user_id             BIGINT       NOT NULL REFERENCES users(id),
    content             TEXT         NOT NULL
                                    CHECK (length(content) BETWEEN 1 AND 2000),
    parent_comment_id   BIGINT       REFERENCES comments(id),
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,
    version             BIGINT       NOT NULL DEFAULT 0
);

CREATE INDEX idx_comments_post_parent ON comments (post_id, parent_comment_id);
CREATE INDEX idx_comments_parent      ON comments (parent_comment_id);
CREATE INDEX idx_comments_user        ON comments (user_id);

-- Auto-bump updated_at on every UPDATE (mirrors V1 / V3 pattern)
CREATE OR REPLACE FUNCTION comments_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_comments_set_updated_at
    BEFORE UPDATE ON comments
    FOR EACH ROW
    EXECUTE FUNCTION comments_set_updated_at();