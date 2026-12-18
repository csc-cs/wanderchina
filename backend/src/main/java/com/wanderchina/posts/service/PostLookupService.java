package com.wanderchina.posts.service;

import com.wanderchina.auth.exception.UnauthorizedException;
import com.wanderchina.common.exception.NotFoundException;
import com.wanderchina.posts.domain.Post;
import com.wanderchina.posts.domain.PostRepository;
import com.wanderchina.posts.domain.PostStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Shared lookup + visibility-check helper for the post-detail endpoint and
 * all {@code posts-interactions} write/read endpoints.
 *
 * <p>Centralising the rules here means a draft-visibility tweak (e.g.
 * future "preview" tokens) updates one method instead of six call sites.
 * Spec §Requirement: 投票 / 评论发布 / 收藏 toggle all rely on this guard.
 */
@Service
public class PostLookupService {

    private final PostRepository postRepo;

    public PostLookupService(PostRepository postRepo) {
        this.postRepo = postRepo;
    }

    /**
     * Returns the active post if and only if:
     * <ul>
     *   <li>the post exists and is not soft-deleted, AND</li>
     *   <li>for {@code draft} posts, the caller is the author; everyone else
     *       (anonymous or other users) receives the byte-identical
     *       anti-enumeration {@link UnauthorizedException} envelope.</li>
     * </ul>
     */
    @Transactional(readOnly = true)
    public Post requireActiveVisiblePost(Long postId, Long viewerId, String traceId) {
        Post post = postRepo.findActiveById(postId)
                .orElseThrow(() -> new NotFoundException("post not found", traceId));
        if (post.getStatus() == PostStatus.draft
                && (viewerId == null || !viewerId.equals(post.getAuthor().getId()))) {
            throw new UnauthorizedException(traceId, "draft not visible");
        }
        return post;
    }
}