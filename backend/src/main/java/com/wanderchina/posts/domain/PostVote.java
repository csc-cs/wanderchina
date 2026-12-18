package com.wanderchina.posts.domain;

import com.wanderchina.auth.domain.User;
import com.wanderchina.common.domain.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/**
 * PostVote entity for the posts-interactions capability
 * ({@code openspec/specs/posts-interactions/spec.md}).
 *
 * <p>One vote per user per post is enforced by the database
 * {@code UNIQUE (post_id, user_id)} constraint (see
 * {@code V5__create_post_votes.sql}); the JPA {@link UniqueConstraint}
 * annotation is the application-side mirror that lets Hibernate generate
 * DDL idempotently in tests.
 *
 * <p>State transitions are owned by {@code VoteService}:
 * <ul>
 *   <li>not exists → save with UP / DOWN</li>
 *   <li>exists, same voteType → {@code softDelete()} (cancel)</li>
 *   <li>exists, different voteType → {@code setVoteType()} (switch)</li>
 * </ul>
 */
@Entity
@Table(
    name = "post_votes",
    uniqueConstraints = @UniqueConstraint(
        name = "uq_post_votes_post_user",
        columnNames = {"post_id", "user_id"}
    )
)
public class PostVote extends BaseEntity<PostVote> {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "post_id", nullable = false)
    private Post post;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(name = "vote_type", nullable = false, length = 8)
    private VoteType voteType;

    // ─── Getters ────────────────────────────────────────────────────────────

    public Post getPost() { return post; }
    public User getUser() { return user; }
    public VoteType getVoteType() { return voteType; }

    // ─── Mutators ───────────────────────────────────────────────────────────

    public void setPost(Post post) { this.post = post; }
    public void setUser(User user) { this.user = user; }
    public void setVoteType(VoteType voteType) { this.voteType = voteType; }
}