package com.wanderchina.posts.domain;

import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

/**
 * Repository for {@link PostFavorite}.
 *
 * <p>All finder methods filter {@code deleted_at IS NULL}. The "my
 * favorites" list additionally filters soft-deleted posts
 * ({@code p.deletedAt IS NULL}) so the page never surfaces a tombstoned
 * post body.
 */
@Repository
public interface PostFavoriteRepository extends JpaRepository<PostFavorite, Long> {

    /**
     * Lookup the active favorite row for (post, user). Used by
     * {@code toggle} to detect create / cancel paths.
     */
    @Query("""
            SELECT f FROM PostFavorite f
            WHERE f.post.id = :postId
              AND f.user.id = :userId
              AND f.deletedAt IS NULL
            """)
    Optional<PostFavorite> findActiveByPostAndUser(Long postId, Long userId);

    /**
     * Total active favorites on a post — backs {@code favoriteCount} on
     * {@code PostVO} and {@code FavoriteToggleVO}.
     */
    @Query("""
            SELECT COUNT(f) FROM PostFavorite f
            WHERE f.post.id = :postId AND f.deletedAt IS NULL
            """)
    long countActiveByPost(Long postId);

    /**
     * True iff (post, user) currently has an active favorite row.
     */
    @Query("""
            SELECT (COUNT(f) > 0) FROM PostFavorite f
            WHERE f.post.id = :postId
              AND f.user.id = :userId
              AND f.deletedAt IS NULL
            """)
    boolean existsActiveByPostAndUser(Long postId, Long userId);

    /**
     * Paged "my favorites" list, newest favorite first. Eagerly fetches the
     * post + post.author to keep {@code PostVO.from} N+1-free.
     */
    @Query(
        value = """
                SELECT f FROM PostFavorite f
                  JOIN FETCH f.post p
                  JOIN FETCH p.author
                WHERE f.user.id = :userId
                  AND f.deletedAt IS NULL
                  AND p.deletedAt IS NULL
                ORDER BY f.createdAt DESC
                """,
        countQuery = """
                SELECT COUNT(f) FROM PostFavorite f
                  JOIN f.post p
                WHERE f.user.id = :userId
                  AND f.deletedAt IS NULL
                  AND p.deletedAt IS NULL
                """
    )
    Page<PostFavorite> findActiveByUser(Long userId, Pageable pageable);
}