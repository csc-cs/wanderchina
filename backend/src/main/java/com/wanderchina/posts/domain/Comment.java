package com.wanderchina.posts.domain;

import com.wanderchina.auth.domain.User;
import com.wanderchina.common.domain.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

/**
 * Comment entity for the posts-interactions capability
 * ({@code openspec/specs/posts-interactions/spec.md}).
 *
 * <p>Extends {@link BaseEntity} for {@code id} / timestamps / version / soft
 * delete. {@code parentCommentId = null} identifies a top-level comment;
 * non-null points at another comment in the same {@code post} (validated by
 * {@code CommentService.create}).
 *
 * <p>Service is the sole owner of state transitions; {@code softDelete()} is
 * the only sanctioned way to delete (inherited from {@link BaseEntity}).
 */
@Entity
@Table(name = "comments")
public class Comment extends BaseEntity<Comment> {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "post_id", nullable = false)
    private Post post;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String content;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_comment_id")
    private Comment parentComment;

    // ─── Getters ────────────────────────────────────────────────────────────

    public Post getPost() { return post; }
    public User getUser() { return user; }
    public String getContent() { return content; }
    public Comment getParentComment() { return parentComment; }

    // ─── Mutators ───────────────────────────────────────────────────────────

    public void setPost(Post post) { this.post = post; }
    public void setUser(User user) { this.user = user; }
    public void setContent(String content) { this.content = content; }
    public void setParentComment(Comment parentComment) { this.parentComment = parentComment; }
}