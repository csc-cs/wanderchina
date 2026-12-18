package com.wanderchina.posts.service;

import com.wanderchina.auth.domain.User;
import com.wanderchina.auth.exception.UnauthorizedException;
import com.wanderchina.common.exception.ForbiddenException;
import com.wanderchina.common.exception.NotFoundException;
import com.wanderchina.posts.domain.CommentRepository;
import com.wanderchina.posts.domain.Post;
import com.wanderchina.posts.domain.PostFavoriteRepository;
import com.wanderchina.posts.domain.PostRepository;
import com.wanderchina.posts.domain.PostStatus;
import com.wanderchina.posts.domain.PostVoteRepository;
import com.wanderchina.posts.domain.VoteType;
import com.wanderchina.posts.dto.CreatePostRequest;
import com.wanderchina.posts.dto.InteractionStats;
import com.wanderchina.posts.dto.PostVO;
import com.wanderchina.posts.dto.PostsPage;
import com.wanderchina.posts.dto.UpdatePostRequest;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Service-layer entry point for the {@code posts-backend} capability.
 *
 * <p>Responsibilities:
 * <ul>
 *   <li>Authorization checks (author-only writes; draft visibility per
 *       {@code spec §Author-Only Draft Visibility})</li>
 *   <li>Lifecycle transitions via {@code Post.publish()} / {@code Post.unpublish()}</li>
 *   <li>Pessimistic-write locks for update / softDelete (mirrors
 *       {@code UserRepository.findByEmailForUpdate})</li>
 *   <li>Soft-delete filtering: every read filters {@code deletedAt IS NULL}</li>
 * </ul>
 *
 * <p>{@code @Transactional} defaults to {@code REQUIRED}; reads are marked
 * {@code readOnly = true}. All updates rely on JPA dirty checking + the
 * {@code trg_posts_set_updated_at} trigger for {@code updated_at}.
 */
@Service
public class PostService {

    private static final Logger log = LoggerFactory.getLogger(PostService.class);

    private final PostRepository postRepository;
    private final CommentRepository commentRepository;
    private final PostVoteRepository voteRepository;
    private final PostFavoriteRepository favoriteRepository;
    private final EntityManager em;
    private final Clock clock;

    public PostService(PostRepository postRepository,
                       CommentRepository commentRepository,
                       PostVoteRepository voteRepository,
                       PostFavoriteRepository favoriteRepository,
                       EntityManager em,
                       Clock clock) {
        this.postRepository = postRepository;
        this.commentRepository = commentRepository;
        this.voteRepository = voteRepository;
        this.favoriteRepository = favoriteRepository;
        this.em = em;
        this.clock = clock;
    }

    // ─── Create ─────────────────────────────────────────────────────────────

    @Transactional
    public PostVO create(CreatePostRequest req, Long userId, String traceId) {
        User author = em.getReference(User.class, userId);
        Post post = new Post();
        post.setAuthor(author);
        post.setTitle(req.title());
        post.setContent(req.content());
        post.setCoverImage(req.coverImage());
        post.setTags(req.tags());
        PostStatus target = req.status() == null ? PostStatus.published : req.status();
        post.setStatus(target);
        if (target == PostStatus.published) {
            post.setPublishedAt(Instant.now(clock));
        }
        Post saved = postRepository.save(post);
        log.info("create postId={} authorId={} status={} traceId={}",
                saved.getId(), userId, saved.getStatus(), traceId);
        return PostVO.from(saved);
    }

    // ─── List ───────────────────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public PostsPage list(int page, int pageSize, String traceId) {
        Pageable pageable = PageRequest.of(page - 1, pageSize);
        Page<Post> result = postRepository.findActiveByStatusRecent(PostStatus.published, pageable);
        List<PostVO> items = result.getContent().stream().map(PostVO::from).toList();
        return new PostsPage(items, result.getTotalElements(), page, pageSize);
    }

    // ─── Detail ─────────────────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public PostVO get(Long id, Long viewerUserId, String traceId) {
        Post post = postRepository.findActiveById(id)
                .orElseThrow(() -> new NotFoundException("post not found", traceId));
        // spec §Author-Only Draft Visibility: draft posts are visible only to
        // their author; everyone else (anonymous or other users) gets the
        // byte-identical anti-enumeration 401 envelope.
        if (post.getStatus() == PostStatus.draft) {
            if (viewerUserId == null || !viewerUserId.equals(post.getAuthor().getId())) {
                throw new UnauthorizedException(traceId, "draft not visible");
            }
        }
        // posts-interactions: inject the six interaction fields into the
        // detail response (spec §Requirement: 帖子详情合并交互字段).
        return PostVO.from(post, loadInteractionStats(id, viewerUserId));
    }

    private InteractionStats loadInteractionStats(Long postId, Long viewerId) {
        long commentCount = commentRepository.countActiveByPost(postId);
        long upCount = voteRepository.countActiveByPostAndType(postId, VoteType.up);
        long downCount = voteRepository.countActiveByPostAndType(postId, VoteType.down);
        long favoriteCount = favoriteRepository.countActiveByPost(postId);
        VoteType userVote = viewerId == null
                ? null
                : voteRepository.findActiveByPostAndUser(postId, viewerId)
                        .map(v -> v.getVoteType())
                        .orElse(null);
        boolean userFavorited = viewerId != null
                && favoriteRepository.existsActiveByPostAndUser(postId, viewerId);
        return new InteractionStats(commentCount, upCount, downCount, favoriteCount,
                userVote, userFavorited);
    }

    // ─── Update (PATCH semantics) ──────────────────────────────────────────

    @Transactional
    public PostVO update(Long id, UpdatePostRequest req, Long userId, String traceId) {
        Post post = em.find(Post.class, id, LockModeType.PESSIMISTIC_WRITE);
        if (post == null || post.getDeletedAt() != null) {
            throw new NotFoundException("post not found", traceId);
        }
        if (!post.getAuthor().getId().equals(userId)) {
            throw new ForbiddenException("not author", traceId);
        }
        if (req.title() != null) post.setTitle(req.title());
        if (req.content() != null) post.setContent(req.content());
        if (req.coverImage() != null) post.setCoverImage(req.coverImage());
        if (req.tags() != null) post.setTags(req.tags());
        if (req.status() != null && req.status() != post.getStatus()) {
            if (req.status() == PostStatus.published) {
                post.publish();
            } else {
                post.unpublish();
            }
        }
        // Dirty checking will UPDATE at flush; trigger bumps updated_at.
        return PostVO.from(post);
    }

    // ─── Soft delete (DELETE) ───────────────────────────────────────────────

    @Transactional
    public void softDelete(Long id, Long userId, String traceId) {
        Post post = em.find(Post.class, id, LockModeType.PESSIMISTIC_WRITE);
        if (post == null || post.getDeletedAt() != null) {
            throw new NotFoundException("post not found", traceId);
        }
        if (!post.getAuthor().getId().equals(userId)) {
            throw new ForbiddenException("not author", traceId);
        }
        post.softDelete(); // BaseEntity method; writes deleted_at = now()
    }
}
