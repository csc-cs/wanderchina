package com.wanderchina.common.exception;

/**
 * 403 — the caller is authenticated but not allowed to perform the action.
 *
 * <p>Maps to HTTP 403 via {@code GlobalExceptionHandler}; body is the standard
 * {@code ApiResult.error(403, message, traceId)}. Distinct from
 * {@code UnauthorizedException} (401), which is the authentication-failure /
 * anti-enumeration shape.
 *
 * <p>Use this for "you are logged in but you are not the author of this post"
 * — the wire body is the user's permission denial, not the byte-identical
 * anti-enumeration envelope.
 */
public class ForbiddenException extends RuntimeException {

    private final String traceId;

    public ForbiddenException(String message, String traceId) {
        super(message);
        this.traceId = traceId;
    }

    public String getTraceId() {
        return traceId;
    }
}
