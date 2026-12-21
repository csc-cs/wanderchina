package com.wanderchina.posts.service;

import com.wanderchina.auth.domain.User;
import com.wanderchina.posts.domain.Post;
import com.wanderchina.posts.domain.PostVote;
import com.wanderchina.posts.domain.PostVoteRepository;
import com.wanderchina.posts.domain.VoteType;
import com.wanderchina.posts.dto.VoteStatsVO;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Vote side of the {@code posts-interactions} capability.
 *
 * <p>Three-state semantics (create / cancel / switch) are documented in
 * spec §Requirement: 投票. Concurrency safety comes from
 * {@code PESSIMISTIC_WRITE} on the existing row + the DB-level
 * {@code UNIQUE (post_id, user_id)} constraint as a safety net.
 */
@Service
public class VoteService {

    private final PostVoteRepository voteRepo;
    private final PostLookupService postLookup;
    private final EntityManager em;

    public VoteService(PostVoteRepository voteRepo,
                       PostLookupService postLookup,
                       EntityManager em) {
        this.voteRepo = voteRepo;
        this.postLookup = postLookup;
        this.em = em;
    }

    @Transactional
    public VoteStatsVO vote(Long postId, VoteType requested, Long userId, String traceId) {
        Post post = postLookup.requireActiveVisiblePost(postId, userId, traceId);
        Optional<PostVote> existing = voteRepo.findActiveByPostAndUser(postId, userId);
        if (existing.isPresent()) {
            PostVote v = em.find(PostVote.class, existing.get().getId(),
                    LockModeType.PESSIMISTIC_WRITE);
            if (v.getVoteType() == requested) {
                // Hard delete, not softDelete(): post_votes carries
                // UNIQUE(post_id, user_id), so a soft-deleted row would keep
                // holding that key and the next vote on the same post would
                // fail with a unique-constraint violation. A vote is state,
                // not history — there is nothing to keep.
                em.remove(v);
            } else {
                v.setVoteType(requested);  // switch
            }
        } else {
            PostVote v = new PostVote();
            v.setPost(post);
            v.setUser(em.getReference(User.class, userId));
            v.setVoteType(requested);
            voteRepo.save(v);
        }
        return stats(postId, userId, traceId);
    }

    @Transactional(readOnly = true)
    public VoteStatsVO stats(Long postId, Long viewerId, String traceId) {
        postLookup.requireActiveVisiblePost(postId, viewerId, traceId);
        return statsInternal(postId, viewerId);
    }

    private VoteStatsVO statsInternal(Long postId, Long viewerId) {
        long up = voteRepo.countActiveByPostAndType(postId, VoteType.up);
        long down = voteRepo.countActiveByPostAndType(postId, VoteType.down);
        VoteType userVote = viewerId == null
                ? null
                : voteRepo.findActiveByPostAndUser(postId, viewerId)
                        .map(PostVote::getVoteType)
                        .orElse(null);
        return new VoteStatsVO(up, down, userVote);
    }
}