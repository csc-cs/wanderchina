package com.wanderchina.posts.domain;

/**
 * Two-state vote type for {@link PostVote} (posts-interactions capability).
 *
 * <p>Stored as lowercase {@code 'up'} / {@code 'down'} via
 * {@code @Enumerated(EnumType.STRING)}; matches the {@code CHECK} constraint
 * in {@code V5__create_post_votes.sql}.
 */
public enum VoteType {
    up,
    down
}