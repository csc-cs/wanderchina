package com.wanderchina.posts.service;

import com.wanderchina.auth.domain.User;
import com.wanderchina.common.exception.ForbiddenException;
import com.wanderchina.common.exception.NotFoundException;
import com.wanderchina.posts.domain.Comment;
import com.wanderchina.posts.domain.CommentRepository;
import com.wanderchina.posts.domain.Post;
import com.wanderchina.posts.dto.CommentPage;
import com.wanderchina.posts.dto.CommentVO;
import com.wanderchina.posts.dto.CreateCommentRequest;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Comment side of the {@code posts-interactions} capability.
 *
 * <p>Soft-delete filtering lives entirely in the repository queries
 * ({@code deleted_at IS NULL}); the service trusts the queries and never
 * re-checks {@code entity.isDeleted()} (database-conventions.md §4).
 *
 * <p>Validation that {@code parentCommentId} belongs to the same post is
 * delegated to the controller (returns {@code ApiResult.error(400, ...)});
 * the service trusts the parent.
 */
@Service
public class CommentService {

    /** Hard cap on reply list page size (spec §Requirement: 评论查询). */
    public static final int REPLY_PAGE_SIZE_CAP = 50;

    private final CommentRepository commentRepo;
    private final PostLookupService postLookup;
    private final EntityManager em;

    public CommentService(CommentRepository commentRepo,
                          PostLookupService postLookup,
                          EntityManager em) {
        this.commentRepo = commentRepo;
        this.postLookup = postLookup;
        this.em = em;
    }

    // ─── Create (top-level + reply) ─────────────────────────────────────────

    @Transactional
    public CommentVO create(Long postId, CreateCommentRequest req,
                            Long userId, String traceId) {
        Post post = postLookup.requireActiveVisiblePost(postId, userId, traceId);
        Comment parent = null;
        if (req.parentCommentId() != null) {
            parent = em.find(Comment.class, req.parentCommentId(), LockModeType.PESSIMISTIC_WRITE);
            if (parent == null || parent.getDeletedAt() != null
                    || !parent.getPost().getId().equals(postId)) {
                // Defensive second line; the controller guards the same condition
                // and returns 400 before reaching here.
                throw new NotFoundException("parent comment not found", traceId);
            }
        }
        Comment c = new Comment();
        c.setPost(post);
        c.setUser(em.getReference(User.class, userId));
        c.setContent(req.content());
        c.setParentComment(parent);
        Comment saved = commentRepo.save(c);
        return CommentVO.from(saved, 0L);
    }

    // ─── List top-level (paged) ─────────────────────────────────────────────

    @Transactional(readOnly = true)
    public CommentPage listTopLevel(Long postId, int page, int pageSize,
                                    Long viewerId, String traceId) {
        postLookup.requireActiveVisiblePost(postId, viewerId, traceId);
        Pageable pageable = PageRequest.of(page - 1, pageSize);
        Page<Comment> result = commentRepo.findTopLevelByPost(postId, pageable);
        List<CommentVO> items = result.getContent().stream()
                .map(c -> CommentVO.from(c, commentRepo.countRepliesByParent(c.getId())))
                .toList();
        return new CommentPage(items, result.getTotalElements(), page, pageSize);
    }

    // ─── List replies (cap 50, oldest first) ────────────────────────────────

    @Transactional(readOnly = true)
    public List<CommentVO> listReplies(Long postId, Long parentCommentId,
                                       Long viewerId, String traceId) {
        postLookup.requireActiveVisiblePost(postId, viewerId, traceId);
        Comment parent = commentRepo.findActiveById(parentCommentId)
                .orElseThrow(() -> new NotFoundException("parent comment not found", traceId));
        if (!parent.getPost().getId().equals(postId)) {
            throw new NotFoundException("parent comment not found", traceId);
        }
        List<Comment> replies = commentRepo.findRepliesByParent(
                parentCommentId, PageRequest.of(0, REPLY_PAGE_SIZE_CAP));
        return replies.stream().map(c -> CommentVO.from(c, 0L)).toList();
    }

    // ─── Soft delete (author only) ──────────────────────────────────────────

    @Transactional
    public void softDelete(Long commentId, Long userId, String traceId) {
        Comment c = em.find(Comment.class, commentId, LockModeType.PESSIMISTIC_WRITE);
        if (c == null || c.getDeletedAt() != null) {
            throw new NotFoundException("comment not found", traceId);
        }
        if (!c.getUser().getId().equals(userId)) {
            throw new ForbiddenException("not author", traceId);
        }
        c.softDelete();
    }

    // ─── Guard used by the controller to short-circuit bad parent ids ──────

    @Transactional(readOnly = true)
    public Comment findActiveByIdForGuard(Long commentId) {
        return commentRepo.findActiveById(commentId).orElse(null);
    }
}