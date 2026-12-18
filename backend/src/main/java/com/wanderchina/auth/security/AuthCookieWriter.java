package com.wanderchina.auth.security;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

/**
 * Writes the auth cookie with the spec-mandated attributes (spec §R9-S2):
 *
 *   Set-Cookie: accessToken=<jwt>;
 *               HttpOnly;
 *               Secure;            (prod only)
 *               SameSite=Lax;
 *               Path=/;
 *               Max-Age=900
 *
 * Uses ResponseCookie.Builder (Spring 6+) which produces RFC-6265 compliant
 * Set-Cookie headers and avoids manual string concatenation bugs.
 */
@Component
public class AuthCookieWriter {

    private final JwtProperties props;

    public AuthCookieWriter(JwtProperties props) {
        this.props = props;
    }

    /** Append the Set-Cookie header to the response. */
    public void writeAuthCookie(HttpServletResponse response, String jwt) {
        JwtProperties.Cookie cfg = props.getCookie();
        ResponseCookie.ResponseCookieBuilder builder = ResponseCookie
            .from(props.getCookieName(), jwt)
            .httpOnly(cfg.isHttpOnly())
            .secure(cfg.isSecure())
            .sameSite(cfg.getSameSite())
            .path(cfg.getPath())
            .maxAge(cfg.getMaxAgeSeconds());
        response.addHeader(HttpHeaders.SET_COOKIE, builder.build().toString());
    }

    /**
     * Clear the auth cookie by setting Max-Age=0. Used by future /logout endpoint.
     * Spec §R9 — placeholder for follow-up change.
     */
    public void clearAuthCookie(HttpServletResponse response) {
        ResponseCookie.ResponseCookieBuilder builder = ResponseCookie
            .from(props.getCookieName(), "")
            .httpOnly(true)
            .secure(props.getCookie().isSecure())
            .sameSite(props.getCookie().getSameSite())
            .path(props.getCookie().getPath())
            .maxAge(0);
        response.addHeader(HttpHeaders.SET_COOKIE, builder.build().toString());
    }
}