package com.wanderchina.posts;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.wanderchina.auth.AuthApplication;
import com.wanderchina.auth.domain.User;
import com.wanderchina.auth.domain.UserStatus;
import com.wanderchina.auth.exception.UnauthorizedException;
import com.wanderchina.common.exception.ForbiddenException;
import com.wanderchina.common.exception.NotFoundException;
import com.wanderchina.posts.domain.Post;
import com.wanderchina.posts.domain.PostRepository;
import com.wanderchina.posts.domain.PostStatus;
import com.wanderchina.posts.dto.CreatePostRequest;
import com.wanderchina.posts.dto.PostVO;
import com.wanderchina.posts.dto.PostsPage;
import com.wanderchina.posts.dto.UpdatePostRequest;
import com.wanderchina.posts.service.PostService;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.lang.reflect.Field;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

/**
 * Covers the spec Scenarios for {@code posts-backend} at the service layer.
 *
 * <p>Per backend-conventions.md §6 the file is single-class; we keep all
 * scenarios in here. Uses real PostgreSQL via Testcontainers in CI; locally
 * runs against the dev profile's database.
 */
@SpringBootTest(classes = AuthApplication.class)
@Transactional
class PostServiceTest {

    @Autowired private PostService postService;
    @Autowired private PostRepository postRepository;
    @Autowired private EntityManager em;

    private Long aliceId;
    private Long bobId;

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

        aliceId = createUser("alice", "alice@x.com");
        bobId = createUser("bob", "bob@x.com");
    }

    // ─── create ─────────────────────────────────────────────────────────────

    @Test
    void create_publishedByDefault() {
        PostVO vo = postService.create(
                new CreatePostRequest("X", "Y", null, List.of("成都", "美食"), null),
                aliceId, "trace-create-1");
        assertThat(vo.status()).isEqualTo(PostStatus.published);
        assertThat(vo.publishedAt()).isNotNull();
        assertThat(vo.tags()).containsExactly("成都", "美食");
        assertThat(vo.author().userId()).isEqualTo(aliceId);
    }

    @Test
    void create_asDraft() {
        PostVO vo = postService.create(
                new CreatePostRequest("X", "Y", null, null, PostStatus.draft),
                aliceId, "trace-create-2");
        assertThat(vo.status()).isEqualTo(PostStatus.draft);
        assertThat(vo.publishedAt()).isNull();
    }

    // ─── list ───────────────────────────────────────────────────────────────

    @Test
    void list_onlyReturnsPublished() {
        postService.create(new CreatePostRequest("pub", "body", null, null, null), aliceId, "t");
        postService.create(new CreatePostRequest("drf", "body", null, null, PostStatus.draft), aliceId, "t");

        PostsPage page = postService.list(1, 20, "t");
        assertThat(page.items()).hasSize(1);
        assertThat(page.items().get(0).title()).isEqualTo("pub");
        assertThat(page.total()).isEqualTo(1);
    }

    // ─── get (visibility) ───────────────────────────────────────────────────

    @Test
    void get_authorSeesOwnDraft() {
        PostVO created = postService.create(
                new CreatePostRequest("D", "X", null, null, PostStatus.draft), aliceId, "t");
        PostVO fetched = postService.get(created.id(), aliceId, "t");
        assertThat(fetched.status()).isEqualTo(PostStatus.draft);
    }

    @Test
    void get_anonymousOnDraft_returns401ByteIdentical() {
        PostVO created = postService.create(
                new CreatePostRequest("D", "X", null, null, PostStatus.draft), aliceId, "t");
        assertThatThrownBy(() -> postService.get(created.id(), null, "t"))
                .isInstanceOf(UnauthorizedException.class);
    }

    @Test
    void get_otherUserOnDraft_returns401ByteIdentical() {
        PostVO created = postService.create(
                new CreatePostRequest("D", "X", null, null, PostStatus.draft), aliceId, "t");
        assertThatThrownBy(() -> postService.get(created.id(), bobId, "t"))
                .isInstanceOf(UnauthorizedException.class);
    }

    @Test
    void get_missingPost_throwsNotFound() {
        assertThatThrownBy(() -> postService.get(999_999_999L, aliceId, "t"))
                .isInstanceOf(NotFoundException.class);
    }

    // ─── update ─────────────────────────────────────────────────────────────

    @Test
    void update_authorCanEditFields() {
        PostVO created = postService.create(
                new CreatePostRequest("Old", "Old body", null, null, null), aliceId, "t");
        PostVO updated = postService.update(created.id(),
                new UpdatePostRequest("New", null, null, null, null), aliceId, "t");
        assertThat(updated.title()).isEqualTo("New");
        assertThat(updated.content()).isEqualTo("Old body");
    }

    @Test
    void update_nonAuthor_throwsForbidden() {
        PostVO created = postService.create(
                new CreatePostRequest("X", "Y", null, null, null), aliceId, "t");
        assertThatThrownBy(() -> postService.update(created.id(),
                new UpdatePostRequest("New", null, null, null, null), bobId, "t"))
                .isInstanceOf(ForbiddenException.class);
    }

    @Test
    void update_publishDraftViaPatch() {
        PostVO created = postService.create(
                new CreatePostRequest("X", "Y", null, null, PostStatus.draft), aliceId, "t");
        PostVO updated = postService.update(created.id(),
                new UpdatePostRequest(null, null, null, null, PostStatus.published), aliceId, "t");
        assertThat(updated.status()).isEqualTo(PostStatus.published);
        assertThat(updated.publishedAt()).isNotNull();
    }

    @Test
    void update_unpublishViaPatch() {
        PostVO created = postService.create(
                new CreatePostRequest("X", "Y", null, null, null), aliceId, "t");
        PostVO updated = postService.update(created.id(),
                new UpdatePostRequest(null, null, null, null, PostStatus.draft), aliceId, "t");
        assertThat(updated.status()).isEqualTo(PostStatus.draft);
        assertThat(updated.publishedAt()).isNull();
    }

    // ─── softDelete ─────────────────────────────────────────────────────────

    @Test
    void softDelete_authorCanRemove() {
        PostVO created = postService.create(
                new CreatePostRequest("X", "Y", null, null, null), aliceId, "t");
        postService.softDelete(created.id(), aliceId, "t");
        assertThatThrownBy(() -> postService.get(created.id(), aliceId, "t"))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void softDelete_listExcludes() {
        PostVO created = postService.create(
                new CreatePostRequest("X", "Y", null, null, null), aliceId, "t");
        postService.softDelete(created.id(), aliceId, "t");
        PostsPage page = postService.list(1, 20, "t");
        assertThat(page.items()).noneMatch(p -> p.id().equals(created.id()));
    }

    @Test
    void softDelete_nonAuthor_throwsForbidden() {
        PostVO created = postService.create(
                new CreatePostRequest("X", "Y", null, null, null), aliceId, "t");
        assertThatThrownBy(() -> postService.softDelete(created.id(), bobId, "t"))
                .isInstanceOf(ForbiddenException.class);
    }

    // ─── helpers ────────────────────────────────────────────────────────────

    /** Inserts a user bypassing the password / email-verification flow; dev-only helper. */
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
