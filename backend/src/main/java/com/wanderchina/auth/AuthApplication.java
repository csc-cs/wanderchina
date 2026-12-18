package com.wanderchina.auth;

import java.time.Clock;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.domain.EntityScan;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;

/**
 * WanderChina Auth Backend — real-auth-backend change.
 *
 * Implements 4 REST endpoints per spec §real-auth-backend/spec.md:
 *   POST /api/auth/register
 *   POST /api/auth/verify-email
 *   POST /api/auth/login
 *   GET  /api/auth/me
 *
 * Stack (ADR-008 ✅ Accepted 2026-08-25):
 *   Spring Boot 3.2.x + Spring Security 6 + Spring Data JPA + Flyway
 *   PostgreSQL 15 + Redis 7 + nimbus-jose-jwt 9.x + BCrypt
 *
 * `scanBasePackages = "com.wanderchina"` (plus matching EntityScan /
 * EnableJpaRepositories) is required so Spring discovers the
 * {@code com.wanderchina.posts.*} (controller/service/repository) and
 * {@code com.wanderchina.common.*} (exceptions) packages added in the
 * posts-backend change. The default `@SpringBootApplication` scan only
 * covers the main class's own package and its sub-packages, so without
 * this override PostController, PostService, PostRepository and the new
 * common exceptions would all be silently ignored.
 */
@SpringBootApplication(scanBasePackages = "com.wanderchina")
@ComponentScan(basePackages = "com.wanderchina")
@EntityScan(basePackages = "com.wanderchina")
@EnableJpaRepositories(basePackages = "com.wanderchina")
@ConfigurationPropertiesScan
public class AuthApplication {

    public static void main(String[] args) {
        SpringApplication.run(AuthApplication.class, args);
    }

    /**
     * UTC system clock — injected into {@code PostService} for `publishedAt`
     * stamping. Kept as a bean (not `Clock.systemDefaultZone()` directly)
     * so future tests can swap in a {@code Clock.fixed(...)} via a test
     * configuration that overrides this bean.
     */
    @Bean
    public Clock systemClockUtc() {
        return Clock.systemUTC();
    }
}