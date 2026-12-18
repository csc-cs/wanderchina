package com.wanderchina.auth.web;

import com.wanderchina.auth.dto.ApiResult;
import com.wanderchina.auth.dto.AuthData;
import com.wanderchina.auth.exception.UnauthorizedException;
import com.wanderchina.auth.service.AuthService;
import java.util.UUID;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * GET /api/auth/me — return the current user from the JWT cookie.
 *
 * Security model:
 *   - {@link com.wanderchina.auth.security.CookieAuthFilter} validates the
 *     cookie and populates SecurityContext with principal = userId (String).
 *   - If no/invalid cookie → SecurityContext is empty → we 401 here.
 *   - If principal parses to a non-existent or deleted user → AuthService 401s.
 */
@RestController
@RequestMapping("/api/auth")
@Tag(name = "Auth", description = "Current-user lookup; requires the accessToken httpOnly cookie set by /login.")
public class MeController {

    private static final Logger log = LoggerFactory.getLogger(MeController.class);

    private final AuthService authService;

    public MeController(AuthService authService) {
        this.authService = authService;
    }

    @GetMapping("/me")
    @Operation(summary = "Return the current user resolved from the httpOnly cookie JWT. 401 if missing or invalid.")
    public ApiResult<AuthData> me() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || auth.getPrincipal() == null) {
            throw new UnauthorizedException(currentTraceId(), "no auth context");
        }
        Long userId;
        try {
            userId = Long.parseLong(auth.getPrincipal().toString());
        } catch (NumberFormatException e) {
            log.warn("/me: principal is not a numeric user id: {}", auth.getPrincipal());
            throw new UnauthorizedException(currentTraceId(), "malformed principal");
        }
        AuthData data = authService.me(userId);
        log.debug("/me userId={} status={}", userId, data.user().status());
        return ApiResult.ok(data, currentTraceId());
    }

    private String currentTraceId() {
        String t = org.slf4j.MDC.get("traceId");
        return (t != null && !t.isBlank()) ? t : UUID.randomUUID().toString();
    }
}