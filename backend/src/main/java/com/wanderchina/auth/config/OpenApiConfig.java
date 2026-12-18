package com.wanderchina.auth.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.info.License;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * OpenAPI / Swagger UI metadata.
 *
 * springdoc-openapi auto-scans {@code @RestController} + DTOs; this only sets
 * the top-level {@code info} block. Endpoints exposed (after this class wires up):
 * <ul>
 *   <li>{@code GET /v3/api-docs}          — raw OpenAPI 3 spec (JSON)</li>
 *   <li>{@code GET /v3/api-docs.yaml}    — same, YAML form</li>
 *   <li>{@code GET /swagger-ui/index.html} — interactive UI</li>
 * </ul>
 *
 * Security for these endpoints is opened up in {@code SecurityConfig}.
 */
@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI wanderchinaAuthOpenAPI() {
        return new OpenAPI()
            .info(new Info()
                .title("WanderChina Auth API")
                .version("0.1.0")
                .description("""
                        Public authentication endpoints for WanderChina (register, verify-email, login, me).
                        Full contract: openspec/changes/real-auth-backend/specs/real-auth-backend/spec.md.
                        Note: the homepage module (hot-posts / hot-spots) is currently frontend-mocked and not in this spec.""")
                .contact(new Contact()
                    .name("WanderChina Backend")
                    .url("https://wanderchina.com"))
                .license(new License()
                    .name("Proprietary")));
    }
}