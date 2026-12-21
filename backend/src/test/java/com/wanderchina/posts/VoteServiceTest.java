package com.wanderchina.posts;

import static org.assertj.core.api.Assertions.assertThat;

import com.wanderchina.auth.AuthApplication;
import com.wanderchina.auth.domain.User;
import com.wanderchina.auth.domain.UserStatus;
import com.wanderchina.posts.domain.VoteType;
import com.wanderchina.posts.dto.CreatePostRequest;
import com.wanderchina.posts.dto.PostVO;
import com.wanderchina.posts.dto.VoteStatsVO;
import com.wanderchina.posts.service.PostService;
import com.wanderchina.posts.service.VoteService;
import jakarta.persistence.EntityManager;
import java.lang.reflect.Field;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

/**
 * Happy-path coverage for {@code posts-interactions} §Requirement: 投票
 * (three-state semantics: create / cancel / switch).
 */
@SpringBootTest(classes = AuthApplication.class)
@Transactional
class VoteServiceTest {

    @Autowired private PostService postService;
    @Autowired private VoteService voteService;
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
        aliceId = createUser("alice-v", "alice-v@x.com");
        PostVO created = postService.create(
                new CreatePostRequest("V", "body", null, null, null), aliceId, "t-vote-1");
        postId = created.id();
    }

    @Test
    void vote_threeStates_createCancelSwitch() {
        // 1. First UP → creates the vote
        VoteStatsVO afterUp = voteService.vote(postId, VoteType.up, aliceId, "t");
        assertThat(afterUp.upCount()).isEqualTo(1L);
        assertThat(afterUp.downCount()).isZero();
        assertThat(afterUp.userVote()).isEqualTo(VoteType.up);

        // 2. Same UP again → cancels (soft-delete); userVote becomes null
        VoteStatsVO afterCancel = voteService.vote(postId, VoteType.up, aliceId, "t");
        assertThat(afterCancel.upCount()).isZero();
        assertThat(afterCancel.downCount()).isZero();
        assertThat(afterCancel.userVote()).isNull();

        // 3. Switch: now DOWN → creates a DOWN row
        VoteStatsVO afterDown = voteService.vote(postId, VoteType.down, aliceId, "t");
        assertThat(afterDown.upCount()).isZero();
        assertThat(afterDown.downCount()).isEqualTo(1L);
        assertThat(afterDown.userVote()).isEqualTo(VoteType.down);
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