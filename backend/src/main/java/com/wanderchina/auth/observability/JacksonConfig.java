package com.wanderchina.auth.observability;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.wanderchina.auth.domain.User;
import com.wanderchina.auth.domain.UserStatus;
import org.springframework.boot.autoconfigure.jackson.Jackson2ObjectMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Jackson configuration — defense-in-depth against accidental sensitive-field
 * leaks (spec §R4-S5).
 *
 * Primary defense: {@code @JsonIgnore} on every sensitive field in {@link User}
 * (already in place — see User.java).
 *
 * Secondary defense: MixIn at the ObjectMapper level that re-declares
 * {@code @JsonIgnore} on the same fields. If a future contributor removes a
 * {@code @JsonIgnore} by accident, the MixIn still keeps the field hidden
 * when serialized through this ObjectMapper (which is the only one Spring
 * MVC uses for HTTP message conversion).
 *
 * Also registers JavaTimeModule so {@link java.time.Instant} serializes as
 * ISO-8601 strings (not timestamps) — matches the front-end's expectations
 * (the mock backend uses stringified timestamps).
 */
@Configuration
public class JacksonConfig {

    @Bean
    Jackson2ObjectMapperBuilderCustomizer jsonCustomizer() {
        return builder -> builder
            .modules(new JavaTimeModule())
            .featuresToDisable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS)
            .mixIn(User.class, UserMixin.class);
    }

    /**
     * MixIn declaration — re-asserts that 9 fields MUST NOT be serialized,
     * even if the entity's own annotations are removed in a refactor.
     *
     * Mirror of {@link User} fields with @JsonIgnore + sensitive name.
     */
    static final class UserMixin {
        @com.fasterxml.jackson.annotation.JsonIgnore String passwordHash;
        @com.fasterxml.jackson.annotation.JsonIgnore int failedLoginAttempts;
        @com.fasterxml.jackson.annotation.JsonIgnore java.time.Instant lockedUntil;
        @com.fasterxml.jackson.annotation.JsonIgnore java.time.Instant emailVerifiedAt;
        @com.fasterxml.jackson.annotation.JsonIgnore String verificationCode;
        @com.fasterxml.jackson.annotation.JsonIgnore java.time.Instant verificationCodeExpiresAt;
        @com.fasterxml.jackson.annotation.JsonIgnore int verificationCodeAttempts;
        @com.fasterxml.jackson.annotation.JsonIgnore java.time.Instant deletedAt;
        @com.fasterxml.jackson.annotation.JsonIgnore Long version;
    }

    /**
     * Sanity bean: if the global ObjectMapper would be re-configured, this
     * keeps the enum format stable (some teams accidentally flip this).
     */
    @Bean
    Jackson2ObjectMapperBuilderCustomizer enumFormat() {
        return builder -> builder.featuresToEnable(SerializationFeature.WRITE_ENUMS_USING_TO_STRING);
    }

    /** Avoid an unused-warning if ObjectMapper is wired elsewhere. */
    @SuppressWarnings("unused")
    private void any(ObjectMapper m, UserStatus s) { /* no-op, just keeps imports */ }
}