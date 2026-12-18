package com.wanderchina.auth.dto;

/**
 * Data payload returned inside {@link ApiResult} by register / verify-email / login / me.
 *
 * Shape: { "user": UserVO }
 *
 * Wrapped in a record (not just UserVO directly) so future fields can be added
 * without breaking the public contract — e.g. when refresh tokens land in the
 * downstream change, this becomes { "user": UserVO, "accessToken": "...", "refreshToken": "..." }.
 */
public record AuthData(UserVO user) {

    /**
     * Canonical factory used by the service layer. The traceId argument is
     * accepted for log correlation at the call site but NOT stored on the
     * record — {@link com.wanderchina.auth.exception.GlobalExceptionHandler}
     * reads it from MDC when serializing the response.
     */
    public static AuthData of(UserVO user, String traceId) {
        return new AuthData(user);
    }
}
