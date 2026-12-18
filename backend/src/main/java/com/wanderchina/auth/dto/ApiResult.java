package com.wanderchina.auth.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * Unified response envelope per spec §Requirement: ApiResult Unified Response Envelope.
 *
 * All 4 endpoints return this shape — success AND error.
 *   {
 *     "code":    200/400/401/403/410/423/429,
 *     "message": "human-readable English string",
 *     "data":    { ... } | null,
 *     "traceId": "uuid-v4 — propagated through server logs (MDC)"
 *   }
 *
 * Note: HTTP status code is set separately via ResponseEntity.status(...).
 * The {@code code} field MUST equal the HTTP status code.
 *
 * 401 byte-identical anti-enumeration: for the 3 failure modes
 * (unknown email / deleted user / wrong credential), this record MUST
 * serialize to identical JSON — only traceId differs. Achieved by always
 * constructing with {@code data = null} and a fixed message.
 */
@JsonInclude(JsonInclude.Include.ALWAYS)   // emit "data":null even when null
public record ApiResult<T>(int code, String message, T data, String traceId) {

    public static <T> ApiResult<T> ok(T data, String traceId) {
        return new ApiResult<>(200, "OK", data, traceId);
    }

    public static <T> ApiResult<T> error(int code, String message, String traceId) {
        return new ApiResult<>(code, message, null, traceId);
    }

    /** Construct the canonical byte-identical 401 body (spec §R2-S7/8, §R3-S7/8). */
    public static ApiResult<Object> unauthorized(String traceId) {
        return new ApiResult<>(401, "Unauthorized", null, traceId);
    }
}