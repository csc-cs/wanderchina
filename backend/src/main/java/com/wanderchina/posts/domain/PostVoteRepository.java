package com.wanderchina.posts.domain;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

/**
 * Repository for {@link PostVote}.
 *
 * <p>All finder methods filter {@code deleted_at IS NULL}. The DB-level
 * {@code UNIQUE (post_id, user_id)} is the safety net against double-write
 * races; the application layer uses {@code PESSIMISTIC_WRITE} locks as the
 * primary mechanism (see {@code VoteService.vote}).
 */
@Repository
public interface PostVoteRepository extends JpaRepository<PostVote, Long> {

    /**
     * Lookup the active vote row for (post, user). Used by {@code vote} and
     * {@code stats} to detect cancel / switch / first-vote paths.
     */
    @Query("""
            SELECT v FROM PostVote v
            WHERE v.post.id = :postId
              AND v.user.id = :userId
              AND v.deletedAt IS NULL
            """)
    Optional<PostVote> findActiveByPostAndUser(Long postId, Long userId);

    /**
     * Total active votes of a given type on a post — backs
     * {@code upCount} / {@code downCount} on {@code PostVO} and
     * {@code VoteStatsVO}.
     */
    @Query("""
            SELECT COUNT(v) FROM PostVote v
            WHERE v.post.id = :postId
              AND v.voteType = :voteType
              AND v.deletedAt IS NULL
            """)
    long countActiveByPostAndType(Long postId, VoteType voteType);
}