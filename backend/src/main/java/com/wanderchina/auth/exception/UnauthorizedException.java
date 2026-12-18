package com.wanderchina.auth.exception;

/**
 * Thrown when authentication fails — used to drive the 401 byte-identical
 * anti-enumeration response per spec §R2-S7/8, §R3-S7/8.
 *
 * Three failure modes that ALL map to this exception:
 *   1. email not in user store
 *   2. user.status == 'deleted'
 *   3. wrong password / wrong verification code
 *
 * GlobalExceptionHandler catches this and returns the canonical
 * ApiResult.unauthorized(traceId) — which produces identical JSON across
 * all 3 scenarios (only traceId differs).
 *
 * The {@code context} field is for internal logging only — it is NOT
 * serialized in the response body, which keeps the 3 failure modes truly
 * byte-identical.
 */
public class UnauthorizedException extends RuntimeException {

    private final String traceId;
    private final String context;

    /** Sole public constructor — traceId is required, context is for logs. */
    public UnauthorizedException(String traceId, String context) {
        super("Unauthorized");
        this.traceId = traceId;
        this.context = context == null ? "" : context;
    }

    /** Canonical factory — pass the traceId from the current request. */
    public static UnauthorizedException of(String traceId) {
        return new UnauthorizedException(traceId, "");
    }

    public String getTraceId() {
        return traceId;
    }

    public String getContext() {
        return context;
    }
}