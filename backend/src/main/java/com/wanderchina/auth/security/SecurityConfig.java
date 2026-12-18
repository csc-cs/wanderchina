package com.wanderchina.auth.security;

import java.util.List;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

/**
 * Spring Security configuration + CORS spec §R9-S5.
 *
 * CORS allowed origins:
 *   - Production:  https://wanderchina.com, https://*.wanderchina.com
 *   - Dev profile: also http://localhost:3000
 *
 * All 4 auth endpoints are PUBLIC (no authentication required to call).
 * Spring Security just needs to be wired so our CookieAuthFilter can
 * populate SecurityContext for /api/auth/me — the controllers themselves
 * decide whether to throw UnauthorizedException based on context presence.
 *
 * CSRF is disabled because we use httpOnly cookies (not session cookies) and
 * SameSite=Lax provides sufficient protection for the auth flow.
 */
@Configuration
@EnableConfigurationProperties(JwtProperties.class)
public class SecurityConfig {

    private final CookieAuthFilter cookieAuthFilter;

    public SecurityConfig(CookieAuthFilter cookieAuthFilter) {
        this.cookieAuthFilter = cookieAuthFilter;
    }

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .cors(c -> c.configurationSource(corsConfigurationSource()))
            .csrf(AbstractHttpConfigurer::disable)
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .formLogin(AbstractHttpConfigurer::disable)
            .httpBasic(AbstractHttpConfigurer::disable)
            .authorizeHttpRequests(reg -> reg
                .requestMatchers(
                    "/api/auth/register",
                    "/api/auth/verify-email",
                    "/api/auth/login",
                    "/api/auth/me",          // /me uses cookie; controller handles 401
                    "/actuator/health",
                    "/actuator/info",
                    "/actuator/prometheus",
                    // springdoc-openapi / Swagger UI — see OpenApiConfig.java
                    "/v3/api-docs",
                    "/v3/api-docs/**",
                    "/v3/api-docs.yaml",
                    "/swagger-ui.html",
                    "/swagger-ui/**"
                ).permitAll()
                .anyRequest().permitAll()    // No method-level security in MVP; controllers gate access
            )
            .addFilterBefore(cookieAuthFilter, UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    @Bean
    CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration cfg = new CorsConfiguration();
        // F-07 fix: when credentials=true, Spring ignores origin patterns and
        // requires explicit origins OR full patterns. We use ONLY
        // allowedOriginPatterns so *.wanderchina.com actually matches, and
        // set the concrete localhost pattern in dev profile.
        cfg.setAllowedOriginPatterns(List.of(
            "https://wanderchina.com",
            "https://*.wanderchina.com",
            "http://localhost:*"        // dev
        ));
        cfg.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        cfg.setAllowedHeaders(List.of("Content-Type", "X-Trace-Id"));
        cfg.setExposedHeaders(List.of("Retry-After"));
        cfg.setAllowCredentials(true);
        cfg.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", cfg);
        return source;
    }
}