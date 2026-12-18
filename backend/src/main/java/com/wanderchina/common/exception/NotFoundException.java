package com.wanderchina.common.exception;

/**
 * 404 — the requested resource does not exist (or has been soft-deleted).
 *
 * <p>Maps to HTTP 404 via {@code GlobalExceptionHandler}; body is the standard
 * {@code ApiResult.error(404, message, traceId)}.
 *
 * <p>Both {@link #traceId} and {@link #message} are propagated by the handler.
 * Carrying {@code traceId} (rather than reading from MDC inside the handler)
 * matches the {@code UnauthorizedException} precedent in
 * {@code com.wanderchina.auth.exception}.
 */
public class NotFoundException extends RuntimeException {

    private final String traceId;

    public NotFoundException(String message, String traceId) {
        super(message);
        this.traceId = traceId;
    }

    public String getTraceId() {
        return traceId;
    }
}
