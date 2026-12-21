package com.wanderchina.posts;

import static org.assertj.core.api.Assertions.assertThat;

import com.wanderchina.auth.AuthApplication;
import com.wanderchina.auth.domain.User;
import com.wanderchina.auth.domain.UserStatus;
import com.wanderchina.posts.dto.CommentVO;
import com.wanderchina.posts.dto.CreateCommentRequest;
import com.wanderchina.posts.dto.PostVO;
import com.wanderchina.posts.service.CommentService;
import com.wanderchina.posts.service.PostService;
import jakarta.persistence.EntityManager;
import java.lang.reflect.Field;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

/**
 * Happy-path coverage for {@code posts-interactions} §Requirement: 评论发布.
 * Mirrors {@link PostServiceTest}'s dev-DB / seed-user style.
 */
@SpringBootTest(classes = AuthApplication.class)
@Transactional
class CommentServiceTest {

    @Autowired private PostService postService;
    @Autowired private CommentService commentService;
    @Autowired private EntityManager em;

    private Long aliceId;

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
        aliceId = createUser("alice-c", "alice-c@x.com");
    }

    @Test
    void create_topLevel_persistsAndMapsFields() {
        PostVO post = postService.create(
                new com.wanderchina.posts.dto.CreatePostRequest(
                        "T", "body", null, null, null),
                aliceId, "t-comment-1");

        CommentVO vo = commentService.create(
                post.id(), new CreateCommentRequest("好文", null), aliceId, "t-comment-1");

        assertThat(vo.id()).isNotNull();
        assertThat(vo.postId()).isEqualTo(post.id());
        assertThat(vo.parentCommentId()).isNull();
        assertThat(vo.content()).isEqualTo("好文");
        assertThat(vo.userId()).isEqualTo(aliceId);
        assertThat(vo.nickname()).isEqualTo("alice-c");
        assertThat(vo.createdAt()).isNotNull();
    }

    // ─── helpers (mirror PostServiceTest) ───────────────────────────────────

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