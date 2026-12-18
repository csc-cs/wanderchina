package com.wanderchina.auth.security;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * JWT + auth-cookie configuration bound from application.yml key {@code app.jwt}.
 *
 * Spec §R9 (Security — JWT + Cookie + Password Hashing):
 *   - HS256 + 256-bit secret minimum
 *   - 15-minute TTL (900s)
 *   - httpOnly + Secure (prod) + SameSite=Lax + Path=/ + Max-Age=900
 */
@ConfigurationProperties(prefix = "app.jwt")
public class JwtProperties {

    /** HS256 signing secret. MUST be ≥ 256 bits in production. */
    private String secret;

    /** TTL in seconds. Spec mandates 900 (15 minutes). */
    private long ttlSeconds = 900;

    /** Clock skew tolerance for exp validation. Spec §R9-S4: ±30s. */
    private long clockSkewSeconds = 30;

    /** Cookie name. Default "accessToken". */
    private String cookieName = "accessToken";

    private Cookie cookie = new Cookie();

    public String getSecret() { return secret; }
    public void setSecret(String secret) { this.secret = secret; }

    public long getTtlSeconds() { return ttlSeconds; }
    public void setTtlSeconds(long ttlSeconds) { this.ttlSeconds = ttlSeconds; }

    public long getClockSkewSeconds() { return clockSkewSeconds; }
    public void setClockSkewSeconds(long clockSkewSeconds) { this.clockSkewSeconds = clockSkewSeconds; }

    public String getCookieName() { return cookieName; }
    public void setCookieName(String cookieName) { this.cookieName = cookieName; }

    public Cookie getCookie() { return cookie; }
    public void setCookie(Cookie cookie) { this.cookie = cookie; }

    public static class Cookie {
        private boolean httpOnly = true;
        private boolean secure = false;
        private String sameSite = "Lax";
        private String path = "/";
        private long maxAgeSeconds = 900;

        public boolean isHttpOnly() { return httpOnly; }
        public void setHttpOnly(boolean httpOnly) { this.httpOnly = httpOnly; }

        public boolean isSecure() { return secure; }
        public void setSecure(boolean secure) { this.secure = secure; }

        public String getSameSite() { return sameSite; }
        public void setSameSite(String sameSite) { this.sameSite = sameSite; }

        public String getPath() { return path; }
        public void setPath(String path) { this.path = path; }

        public long getMaxAgeSeconds() { return maxAgeSeconds; }
        public void setMaxAgeSeconds(long maxAgeSeconds) { this.maxAgeSeconds = maxAgeSeconds; }
    }
}