package com.wanderchina.posts.domain;

import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

/**
 * Repository for {@link Comment}.
 *
 * <p>All finder methods filter {@code deleted_at IS NULL}. Hot paths JOIN
 * FETCH {@code user} to avoid the N+1 when mapping to {@code CommentVO}.
 */
@Repository
public interface CommentRepository extends JpaRepository<Comment, Long> {

    /**
     * Single-comment lookup with the author eagerly loaded.
     */
    @Query("""
            SELECT c FROM Comment c JOIN FETCH c.user
            WHERE c.id = :id AND c.deletedAt IS NULL
            """)
    Optional<Comment> findActiveById(Long id);

    /**
     * Paged top-level comments for a post (parent_comment_id IS NULL),
     * newest first. Author fetched eagerly.
     */
    @Query("""
            SELECT c FROM Comment c JOIN FETCH c.user
            WHERE c.post.id = :postId
              AND c.parentComment IS NULL
              AND c.deletedAt IS NULL
            ORDER BY c.createdAt DESC
            """)
    Page<Comment> findTopLevelByPost(Long postId, Pageable pageable);

    /**
     * Replies for a single parent comment, oldest first. The cap of 50 is
     * applied by the controller via {@code Pageable} ({@code pageSize<=50}).
     */
    @Query("""
            SELECT c FROM Comment c JOIN FETCH c.user
            WHERE c.parentComment.id = :parentId
              AND c.deletedAt IS NULL
            ORDER BY c.createdAt ASC
            """)
    List<Comment> findRepliesByParent(Long parentId, Pageable pageable);

    /**
     * Total active comments for a post (top-level + replies) — backs the
     * {@code commentCount} field on {@code PostVO}.
     */
    @Query("""
            SELECT COUNT(c) FROM Comment c
            WHERE c.post.id = :postId AND c.deletedAt IS NULL
            """)
    long countActiveByPost(Long postId);

    /**
     * Total active replies under a parent — backs the {@code replyCount}
     * field on top-level {@code CommentVO} entries.
     */
    @Query("""
            SELECT COUNT(c) FROM Comment c
            WHERE c.parentComment.id = :parentId AND c.deletedAt IS NULL
            """)
    long countRepliesByParent(Long parentId);
}