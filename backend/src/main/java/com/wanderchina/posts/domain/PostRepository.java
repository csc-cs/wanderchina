package com.wanderchina.posts.domain;

import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

/**
 * Repository for {@link Post}.
 *
 * <p>Conventions (backend-conventions.md §1, database-conventions.md §4):
 * <ul>
 *   <li>Lives in the same package as the entity; no separate
 *       {@code repository/} package.</li>
 *   <li>Extends {@link JpaRepository} (Spring Data CRUD + paging).</li>
 *   <li>All finder methods include {@code deleted_at IS NULL} so callers
 *       cannot accidentally read soft-deleted rows.</li>
 *   <li>{@code JOIN FETCH p.author} avoids the N+1 when mapping to
 *       {@code PostVO} (one SELECT per row's author).</li>
 * </ul>
 */
@Repository
public interface PostRepository extends JpaRepository<Post, Long> {

    /**
     * Single-post lookup, eagerly loading the author; filters soft-deleted rows.
     */
    @Query("SELECT p FROM Post p JOIN FETCH p.author WHERE p.id = :id AND p.deletedAt IS NULL")
    Optional<Post> findActiveById(Long id);

    /**
     * Paged list of active posts of a given status, sorted by
     * {@code published_at DESC} (falling back to {@code created_at} for drafts).
     */
    @Query("""
            SELECT p FROM Post p JOIN FETCH p.author
            WHERE p.status = :status
              AND p.deletedAt IS NULL
            ORDER BY COALESCE(p.publishedAt, p.createdAt) DESC
            """)
    Page<Post> findActiveByStatusRecent(PostStatus status, Pageable pageable);
}
