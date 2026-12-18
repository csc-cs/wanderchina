package com.wanderchina.posts;

import static org.assertj.core.api.Assertions.assertThat;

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
@SpringBootTest
class FavoriteServiceTest {

    @Autowired private PostService postService;
    @Autowired private FavoriteService favoriteService;
    @Autowired private EntityManager em;

    private Long aliceId;
    private Long postId;

    @BeforeEach
    @Transactional
    void seed() {
        em.createNativeQuery("DELETE FROM post_favorites").executeUpdate();
        em.createNativeQuery("DELETE FROM posts").executeUpdate();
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