package com.wanderchina.posts.service;

import com.wanderchina.auth.domain.User;
import com.wanderchina.posts.domain.Post;
import com.wanderchina.posts.domain.PostFavorite;
import com.wanderchina.posts.domain.PostFavoriteRepository;
import com.wanderchina.posts.dto.FavoriteToggleVO;
import com.wanderchina.posts.dto.FavoritesPage;
import com.wanderchina.posts.dto.PostVO;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Favorite side of the {@code posts-interactions} capability.
 *
 * <p>{@code toggle} flips the (post, user) favorite row: creates if absent,
 * soft-deletes if present. {@code listMine} returns a paged projection of
 * the viewer's favorited posts without interaction counts (spec
 * §Requirement: 我的收藏列表 explicitly defers that decision).
 */
@Service
public class FavoriteService {

    private final PostFavoriteRepository favRepo;
    private final PostLookupService postLookup;
    private final EntityManager em;

    public FavoriteService(PostFavoriteRepository favRepo,
                           PostLookupService postLookup,
                           EntityManager em) {
        this.favRepo = favRepo;
        this.postLookup = postLookup;
        this.em = em;
    }

    @Transactional
    public FavoriteToggleVO toggle(Long postId, Long userId, String traceId) {
        Post post = postLookup.requireActiveVisiblePost(postId, userId, traceId);
        Optional<PostFavorite> existing = favRepo.findActiveByPostAndUser(postId, userId);
        boolean favorited;
        if (existing.isPresent()) {
            PostFavorite f = em.find(PostFavorite.class, existing.get().getId(),
                    LockModeType.PESSIMISTIC_WRITE);
            // Hard delete, not softDelete(): post_favorites carries
            // UNIQUE(post_id, user_id), so a soft-deleted row would keep
            // holding that key and the next favorite on the same post would
            // fail with a unique-constraint violation. A favorite is state,
            // not history — there is nothing to keep.
            em.remove(f);
            favorited = false;
        } else {
            PostFavorite f = new PostFavorite();
            f.setPost(post);
            f.setUser(em.getReference(User.class, userId));
            favRepo.save(f);
            favorited = true;
        }
        long count = favRepo.countActiveByPost(postId);
        return new FavoriteToggleVO(favorited, count);
    }

    @Transactional(readOnly = true)
    public FavoritesPage listMine(Long userId, int page, int pageSize, String traceId) {
        Pageable pageable = PageRequest.of(page - 1, pageSize);
        Page<PostFavorite> result = favRepo.findActiveByUser(userId, pageable);
        List<PostVO> items = result.getContent().stream()
                // List endpoint — use the no-stats overload (spec §Scenario: List Endpoint Unaffected).
                .map(pf -> PostVO.from(pf.getPost()))
                .toList();
        return new FavoritesPage(items, result.getTotalElements(), page, pageSize);
    }
}