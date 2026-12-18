package com.wanderchina.posts;

import static org.assertj.core.api.Assertions.assertThat;

import com.wanderchina.auth.AuthApplication;
import com.wanderchina.auth.service.BucketType;
import com.wanderchina.auth.service.RateLimitResult;
import com.wanderchina.auth.service.RateLimitService;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

/**
 * Covers the {@code posts-write} rate-limit bucket (posts-backend spec
 * §Requirement: 写限流 — 10 writes per 60s per user).
 *
 * <p>No {@code @Transactional} here on purpose: the bucket lives in Redis, which
 * does not join the JPA transaction, so a rolled-back test would still leave
 * the counter behind. Every test therefore uses a fresh random bucket value
 * and never touches shared state.
 *
 * <p>The bucket is checked through {@link RateLimitService#check} — the same
 * call {@code PostController} makes — so this covers the wiring, not a copy
 * of it.
 */
@SpringBootTest(classes = AuthApplication.class)
class PostWriteRateLimitTest {

    @Autowired private RateLimitService rateLimitService;

    @Test
    void postsWrite_allowsTenThenLimitsTheEleventh() {
        String user = "rl-test-" + UUID.randomUUID();

        for (int i = 1; i <= 10; i++) {
            RateLimitResult r = rateLimitService.check("posts-write", BucketType.USER, user);
            assertThat(r.allowed())
                    .as("write %d of 10 must be allowed", i)
                    .isTrue();
        }

        RateLimitResult eleventh = rateLimitService.check("posts-write", BucketType.USER, user);
        assertThat(eleventh.allowed())
                .as("the 11th write inside the 60s window must be rejected")
                .isFalse();
        assertThat(eleventh.retryAfterMs())
                .as("a rejected write must carry a retry hint for the Retry-After header")
                .isPositive();
    }

    @Test
    void postsWrite_bucketsArePerUser() {
        String alice = "rl-test-" + UUID.randomUUID();
        String bob = "rl-test-" + UUID.randomUUID();

        for (int i = 0; i < 10; i++) {
            rateLimitService.check("posts-write", BucketType.USER, alice);
        }

        assertThat(rateLimitService.check("posts-write", BucketType.USER, alice).allowed())
                .as("alice is over her quota")
                .isFalse();
        assertThat(rateLimitService.check("posts-write", BucketType.USER, bob).allowed())
                .as("bob has his own bucket and is unaffected")
                .isTrue();
    }
}
