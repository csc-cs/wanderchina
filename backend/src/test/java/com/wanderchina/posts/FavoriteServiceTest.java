package com.wanderchina.posts;

import static org.assertj.core.api.Assertions.assertThat;

import com.wanderchina.auth.AuthApplication;
import com.wanderchina.auth.domain.User;
import com.wanderchina.auth.domain.UserStatus;
import com.wanderchina.posts.dto.CreatePostRequest;
import com.wanderchina.posts.dto.FavoriteToggleVO;
import com.wanderchina.posts.dto.PostVO;
import com.wanderchina.posts.service.FavoriteService;
import com.wanderchina.posts.service.PostService;
import jakarta.persistence.EntityManager;
import java.lang.reflect.Field;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

/**
 * Happy-path coverage for {@code posts-interactions} §Requirement: 收藏 toggle.
 */
@SpringBootTest(classes = AuthApplication.class)
@Transactional
class FavoriteServiceTest {

    @Autowired private PostService postService;
    @Autowired private FavoriteService favoriteService;
    @Autowired private EntityManager em;

    private Long aliceId;
    private Long postId;

    @BeforeEach
    void seed() {
        // Clean slate per test (Flyway owns the schema). Child tables first:
        // the FK constraints block deleting a parent row that a leftover
        // comment / vote / favorite still points at. Only the @x.com users
        // these tests create are removed — the demo seeder's users stay.
        em.createNativeQuery("DELETE FROM post_votes").executeUpdate();
        em.createNativeQuery("DELETE FROM post_favorites").executeUpdate();
        em.createNativeQuery("DELETE FROM comments").executeUpdate();
        em.createNativeQuery("DELETE FROM posts").executeUpdate();
        em.createNativeQuery("DELETE FROM users WHERE email LIKE '%@x.com'").executeUpdate();
        aliceId = createUser("alice-f", "alice-f@x.com");
        PostVO created = postService.create(
                new CreatePostRequest("F", "body", null, null, null), aliceId, "t-fav-1");
        postId = created.id();
    }

    @Test
    void toggle_createsThenRemoves() {
        FavoriteToggleVO first = favoriteService.toggle(postId, aliceId, "t");
        assertThat(first.favorited()).isTrue();
        assertThat(first.favoriteCount()).isEqualTo(1L);

        FavoriteToggleVO second = favoriteService.toggle(postId, aliceId, "t");
        assertThat(second.favorited()).isFalse();
        assertThat(second.favoriteCount()).isZero();

        // Re-favoriting after a cancel must work: the cancelled row used to
        // stay behind as a soft delete and still held the
        // UNIQUE(post_id, user_id) key, so this insert blew up.
        FavoriteToggleVO third = favoriteService.toggle(postId, aliceId, "t");
        assertThat(third.favorited()).isTrue();
        assertThat(third.favoriteCount()).isEqualTo(1L);
    }

    private Long createUser(String username, String email) {
        User u = new User();
        try {
            Field emailF = User.class.getDeclaredField("email");
            emailF.setAccessible(true);
            emailF.set(u, email);

            Field usernameF = User.class.getDeclaredField("username");
            usernameF.setAccessible(true);
            usernameF.set(u, username);

            Field hashF = User.class.getDeclaredField("passwordHash");
            hashF.setAccessible(true);
            hashF.set(u, "$2a$12$placeholder.placeholder.placeholder.placeholder");

            Field statusF = User.class.getDeclaredField("status");
            statusF.setAccessible(true);
            statusF.set(u, UserStatus.active);
        } catch (ReflectiveOperationException e) {
            throw new RuntimeException(e);
        }
        em.persist(u);
        em.flush();
        return u.getId();
    }
}