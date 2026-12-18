package com.wanderchina.posts.dto;

import com.wanderchina.auth.domain.User;

/**
 * Author projection for {@code PostVO.author}.
 *
 * <p>Field naming matches the frontend {@code HotPostAuthor} shape
 * ({@code types/homepage.ts}). {@code avatarUrl} is {@code null} in v1 because
 * the {@code users} table has no {@code avatar_url} column yet — see plan
 * "Ponytail deferred" for the {@code users-avatar} follow-up.
 */
public record PostAuthorVO(
        Long userId,
        String nickname,
        String avatarUrl
) {
    public static PostAuthorVO from(User u) {
        // User.java exposes `username`; we map it to `nickname` to match the
        // frontend contract until / unless the auth schema adds a real nickname.
        return new PostAuthorVO(u.getId(), u.getUsername(), null);
    }
}
