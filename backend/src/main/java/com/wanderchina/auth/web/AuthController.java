package com.wanderchina.auth.web;

import com.wanderchina.auth.dto.ApiResult;
import com.wanderchina.auth.dto.AuthData;
import com.wanderchina.auth.dto.LoginRequest;
import com.wanderchina.auth.dto.RegisterRequest;
import com.wanderchina.auth.dto.VerifyEmailRequest;
import com.wanderchina.auth.security.AuthCookieWriter;
import com.wanderchina.auth.security.JwtTokenProvider;
import com.wanderchina.auth.service.AuthService;
import com.wanderchina.auth.service.ClientIpResolver;
import java.util.UUID;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * POST /api/auth/{register,verify-email,login} — the public auth surface.
 *
 * The 3 endpoints share these properties (spec §R9):
 *   - Stateless, JSON only, no path/query params, cookies only on login
 *   - traceId is plumbed via {@link com.wanderchina.auth.observability.TraceIdFilter}
 *     (X-Trace-Id header → MDC → returned in every ApiResult)
 *
 * Each handler is thin: it extracts client IP, calls AuthService, and writes
 * the auth cookie ONLY for the login endpoint.
 */
@RestController
@RequestMapping("/api/auth")
@Tag(name = "Auth", description = "Public authentication endpoints (register / verify-email / login).")
public class AuthController {

    private static final Logger log = LoggerFactory.getLogger(AuthController.class);

    private final AuthService authService;
    private final JwtTokenProvider jwtTokenProvider;
    private final AuthCookieWriter cookieWriter;
    private final ClientIpResolver clientIpResolver;

    public AuthController(AuthService authService,
                          JwtTokenProvider jwtTokenProvider,
                          AuthCookieWriter cookieWriter,
                          ClientIpResolver clientIpResolver) {
        this.authService = authService;
        this.jwtTokenProvider = jwtTokenProvider;
        this.cookieWriter = cookieWriter;
        this.clientIpResolver = clientIpResolver;
    }

    // ── POST /api/auth/register ────────────────────────────────────────────

    @PostMapping("/register")
    @Operation(summary = "Register a new user; sends a 6-digit verification code via mail.")
    public ApiResult<AuthData> register(@Valid @RequestBody RegisterRequest req,
                             HttpServletRequest httpReq,
                             HttpServletResponse httpResp) {
        String traceId = currentTraceId();
        String ip = clientIpResolver.resolve(httpReq);
        AuthData data = authService.register(req, ip, traceId);
        log.info("/register email={} traceId={}", req.email(), traceId);
        // Spec §R1: register does NOT set cookie.
        return ApiResult.ok(data, traceId);
    }

    // ── POST /api/auth/verify-email ────────────────────────────────────────

    @PostMapping("/verify-email")
    @Operation(summary = "Verify email with the 6-digit code; account becomes active.")
    public ApiResult<AuthData> verifyEmail(@Valid @RequestBody VerifyEmailRequest req,
                                HttpServletRequest httpReq,
                                HttpServletResponse httpResp) {
        String traceId = currentTraceId();
        String ip = clientIpResolver.resolve(httpReq);
        AuthData data = authService.verifyEmail(req, ip, traceId);
        log.info("/verify-email email={} traceId={}", req.email(), traceId);
        // Spec §R2: verify-email does NOT set cookie. User must call /login.
        return ApiResult.ok(data, traceId);
    }

    // ── POST /api/auth/login ───────────────────────────────────────────────

    @PostMapping("/login")
    @Operation(summary = "Authenticate and set httpOnly accessToken cookie (15 min TTL).")
    public ApiResult<AuthData> login(@Valid @RequestBody LoginRequest req,
                          HttpServletRequest httpReq,
                          HttpServletResponse httpResp) {
        String traceId = currentTraceId();
        String ip = clientIpResolver.resolve(httpReq);
        AuthData data = authService.login(req, ip, traceId);
        // F-05 fix: JWT issuance uses the UserVO directly — no extra DB hit.
        String jwt = jwtTokenProvider.issueToken(data.user(), traceId);
        cookieWriter.writeAuthCookie(httpResp, jwt);
        log.info("/login userId={} email={} traceId={}", data.user().id(), data.user().email(), traceId);
        return ApiResult.ok(data, traceId);
    }

    // ── helpers ────────────────────────────────────────────────────────────

    /** Read traceId from MDC (set by TraceIdFilter); fall back to a fresh UUID if absent. */
    private String currentTraceId() {
        String t = org.slf4j.MDC.get("traceId");
        return (t != null && !t.isBlank()) ? t : UUID.randomUUID().toString();
    }
}