package com.wanderchina.posts.dto;

import com.wanderchina.posts.domain.VoteType;
import jakarta.validation.constraints.NotNull;

/**
 * Request body for {@code POST /api/posts/{postId}/vote}.
 *
 * <p>Three-state semantics are implemented by {@code VoteService.vote}:
 * same voteType → cancel (soft-delete); different voteType → switch; no
 * existing row → create. See spec
 * {@code openspec/specs/posts-interactions/spec.md} §Requirement: 投票.
 */
public record VoteRequest(
        @NotNull
        VoteType voteType
) {}