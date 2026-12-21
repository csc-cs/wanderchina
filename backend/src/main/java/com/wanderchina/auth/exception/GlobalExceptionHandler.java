package com.wanderchina.auth.exception;

import com.wanderchina.auth.dto.ApiResult;
import com.wanderchina.common.exception.ForbiddenException;
import com.wanderchina.common.exception.NotFoundException;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/**
 * Global exception → API response mapping per spec §Requirement: ApiResult
 * Unified Response Envelope.
 *
 * All handlers return {@code ResponseEntity<ApiResult<?>>} so:
 *   - HTTP status code is the spec status (200/400/401/403/410/423/429/500)
 *   - Body is always the canonical {@link ApiResult} envelope
 *   - {@code Retry-After} header is set on 423 / 429
 *
 * TraceId handling:
 *   - The TraceIdFilter (in §11) populates MDC at request entry
 *   - This handler reads from MDC; falls back to a fresh UUID if absent
 *   - 401 byte-identical invariant is preserved: the only varying field
 *     across 3 failure modes is traceId
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);
    private static final String MDC_TRACE_KEY = "traceId";

    // ─── 400 — Bean Validation failure ───────────────────────────────────────
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiResult<Object>> handleValidation(MethodArgumentNotValidException ex) {
        String traceId = currentTraceId();

        // Per spec §R5-S3: "<field>: <constraint description>"
        // Spring's BindingResult has FieldErrors whose default message is the
        // exact text we set on each @NotBlank / @Email / @Size / @Pattern
        // annotation in our DTOs. Join with "; " if multiple fields fail.
        String message = ex.getBindingResult().getFieldErrors().stream()
            .findFirst()                            // single error per request (spec §R1-S7)
            .map(fe -> fe.getDefaultMessage() != null ? fe.getDefaultMessage() : "invalid")
            .orElse("invalid request");

        log.warn("[400] validation failed: {}", message);
        return ResponseEntity
            .status(HttpStatus.BAD_REQUEST)
            .body(ApiResult.error(400, message, traceId));
    }

    // ─── 400 — malformed request body / path variable ──────────────────────
    /**
     * The body could not be parsed as JSON (truncated payload, wrong
     * encoding, malformed syntax). Per api-conventions §2 this is a client
     * error → 400, not a 500.
     */
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiResult<Object>> handleUnreadableBody(HttpMessageNotReadableException ex) {
        String traceId = currentTraceId();
        log.warn("[400] unreadable request body: {}", ex.getMostSpecificCause().getMessage());
        return ResponseEntity
            .status(HttpStatus.BAD_REQUEST)
            .body(ApiResult.error(400, "malformed request body", traceId));
    }

    /**
     * A path variable or request parameter did not match its declared type —
     * e.g. {@code GET /api/posts/abc} where the id is a Long. Also a client
     * error → 400.
     */
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ApiResult<Object>> handleTypeMismatch(MethodArgumentTypeMismatchException ex) {
        String traceId = currentTraceId();
        log.warn("[400] type mismatch on '{}': {}", ex.getName(), ex.getValue());
        return ResponseEntity
            .status(HttpStatus.BAD_REQUEST)
            .body(ApiResult.error(400, "invalid value for " + ex.getName(), traceId));
    }

    // ─── 401 — byte-identical anti-enumeration ───────────────────────────────
    @ExceptionHandler(UnauthorizedException.class)
    public ResponseEntity<ApiResult<Object>> handleUnauthorized(UnauthorizedException ex) {
        // Use the traceId carried on the exception (set by service layer)
        // rather than reading MDC — this guarantees byte-identical body
        // shape across all 3 failure modes.
        ApiResult<Object> body = ApiResult.unauthorized(ex.getTraceId());
        // log the context (which mode failed) at WARN, but never leak to body
        log.warn("[401] unauthorized: context={} traceId={}", ex.getContext(), ex.getTraceId());
        return ResponseEntity
            .status(HttpStatus.UNAUTHORIZED)
            .body(body);
    }

    // ─── 403 — email not verified ────────────────────────────────────────────
    @ExceptionHandler(EmailNotVerifiedException.class)
    public ResponseEntity<ApiResult<Object>> handleEmailNotVerified(EmailNotVerifiedException ex) {
        String traceId = currentTraceId();
        log.warn("[403] email not verified: traceId={}", traceId);
        return ResponseEntity
            .status(HttpStatus.FORBIDDEN)
            .body(ApiResult.error(403, ex.getMessage(), traceId));
    }

    // ─── 410 — verification code expired ─────────────────────────────────────
    @ExceptionHandler(VerificationCodeExpiredException.class)
    public ResponseEntity<ApiResult<Object>> handleVerificationCodeExpired(VerificationCodeExpiredException ex) {
        String traceId = currentTraceId();
        log.warn("[410] verification code expired: traceId={}", traceId);
        return ResponseEntity
            .status(HttpStatus.GONE)
            .body(ApiResult.error(410, ex.getMessage(), traceId));
    }

    // ─── 423 — account locked ────────────────────────────────────────────────
    @ExceptionHandler(AccountLockedException.class)
    public ResponseEntity<ApiResult<Object>> handleAccountLocked(AccountLockedException ex) {
        String traceId = currentTraceId();
        log.warn("[423] account locked, retryAfter={}s, traceId={}", ex.getRetryAfterSec(), traceId);
        return ResponseEntity
            .status(HttpStatus.LOCKED)
            .header(HttpHeaders.RETRY_AFTER, String.valueOf(ex.getRetryAfterSec()))
            .body(ApiResult.error(423, ex.getMessage(), traceId));
    }

    // ─── 429 — rate limited ──────────────────────────────────────────────────
    @ExceptionHandler(RateLimitedException.class)
    public ResponseEntity<ApiResult<Object>> handleRateLimited(RateLimitedException ex) {
        String traceId = currentTraceId();
        log.warn("[429] rate limited, retryAfter={}s, traceId={}", ex.getRetryAfterSec(), traceId);
        return ResponseEntity
            .status(HttpStatus.TOO_MANY_REQUESTS)
            .header(HttpHeaders.RETRY_AFTER, String.valueOf(ex.getRetryAfterSec()))
            .body(ApiResult.error(429, ex.getMessage(), traceId));
    }

    // ─── 404 — resource not found (or soft-deleted) ──────────────────────────
    @ExceptionHandler(NotFoundException.class)
    public ResponseEntity<ApiResult<Object>> handleNotFound(NotFoundException ex) {
        // Use the traceId carried on the exception (set by service layer).
        String traceId = ex.getTraceId() != null ? ex.getTraceId() : currentTraceId();
        log.warn("[404] not found: message={} traceId={}", ex.getMessage(), traceId);
        return ResponseEntity
            .status(HttpStatus.NOT_FOUND)
            .body(ApiResult.error(404, ex.getMessage(), traceId));
    }

    /**
     * No handler matched the request path. Spring 6 raises this when a path
     * that looks like a static resource is not one — e.g. {@code GET /api/posts/}
     * with a trailing slash and nothing after it. It is a missing resource →
     * 404, and it must NOT fall through to the catch-all 500 handler.
     */
    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ApiResult<Object>> handleNoResource(NoResourceFoundException ex) {
        String traceId = currentTraceId();
        log.warn("[404] no route for {} {}", ex.getHttpMethod(), ex.getResourcePath());
        return ResponseEntity
            .status(HttpStatus.NOT_FOUND)
            .body(ApiResult.error(404, "not found", traceId));
    }

    // ─── 403 — authenticated but not allowed (author-only writes) ────────────
    @ExceptionHandler(ForbiddenException.class)
    public ResponseEntity<ApiResult<Object>> handleForbidden(ForbiddenException ex) {
        // Distinct from 401: the user IS authenticated; they just don't own
        // the resource. Wire body is their permission denial (not the
        // anti-enumeration envelope).
        String traceId = ex.getTraceId() != null ? ex.getTraceId() : currentTraceId();
        log.warn("[403] forbidden: message={} traceId={}", ex.getMessage(), traceId);
        return ResponseEntity
            .status(HttpStatus.FORBIDDEN)
            .body(ApiResult.error(403, ex.getMessage(), traceId));
    }

    // ─── 500 — catch-all fallback ────────────────────────────────────────────
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiResult<Object>> handleAny(Exception ex) {
        String traceId = currentTraceId();
        // Log full stack; body returns generic message + traceId (no internals leaked)
        log.error("[500] unexpected error: traceId={}", traceId, ex);
        return ResponseEntity
            .status(HttpStatus.INTERNAL_SERVER_ERROR)
            .body(ApiResult.error(500, "Internal server error", traceId));
    }

    // ─── helpers ─────────────────────────────────────────────────────────────

    /**
     * Pulls traceId from MDC (populated by TraceIdFilter) or generates a fresh
     * UUID if absent (defensive — should not happen in practice).
     */
    private String currentTraceId() {
        String traceId = MDC.get(MDC_TRACE_KEY);
        return (traceId != null && !traceId.isBlank()) ? traceId : UUID.randomUUID().toString();
    }
}