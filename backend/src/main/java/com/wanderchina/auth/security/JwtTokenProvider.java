package com.wanderchina.auth.security;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.JWSVerifier;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jose.crypto.MACVerifier;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.wanderchina.auth.domain.User;
import com.wanderchina.auth.dto.UserVO;
import jakarta.annotation.PostConstruct;
import java.nio.charset.StandardCharsets;
import java.text.ParseException;
import java.time.Instant;
import java.util.Arrays;
import java.util.Date;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

/**
 * HS256 JWT issuer and verifier.
 *
 * Spec §R9-S1:
 *   - Algorithm: HS256
 *   - Claims: sub (user id), email, status, iat, exp, traceId
 *   - exp - iat === 900 seconds
 *
 * Spec §R9-S4:
 *   - Clock skew tolerance: ±30s on exp validation
 *
 * Secret management (ADR-009):
 *   - Production secret comes from K8s Secret via JWT_SECRET env var
 *   - Dev uses a fixed dev secret (with WARNING log at startup)
 *   - Rejects secrets shorter than 32 bytes (256 bits)
 */
@Component
public class JwtTokenProvider {

    private static final Logger log = LoggerFactory.getLogger(JwtTokenProvider.class);
    private static final int MIN_SECRET_BYTES = 32; // 256 bits

    private final JwtProperties props;
    private final Environment env;
    private MACSigner signer;
    private JWSVerifier verifier;

    public JwtTokenProvider(JwtProperties props, Environment env) {
        this.props = props;
        this.env = env;
    }

    @PostConstruct
    void init() {
        byte[] secretBytes = props.getSecret().getBytes(StandardCharsets.UTF_8);
        if (secretBytes.length < MIN_SECRET_BYTES) {
            throw new IllegalStateException(
                "JWT secret too short: " + secretBytes.length + " bytes, need ≥ " + MIN_SECRET_BYTES);
        }
        try {
            this.signer = new MACSigner(secretBytes);
            this.verifier = new MACVerifier(secretBytes);
        } catch (JOSEException e) {
            throw new IllegalStateException("Failed to init JWT signer", e);
        }
        // Fail-fast: in non-dev profiles, reject dev default secrets outright
        // (silent fallback would let a misconfigured production deploy run with
        // a publicly-known secret — see Review F-01).
        boolean isDevProfile = isActiveProfileAnyOf("dev", "default", "test");
        boolean looksLikeDevDefault = looksLikeDevDefault(props.getSecret());
        if (looksLikeDevDefault && !isDevProfile) {
            throw new IllegalStateException(
                "Refusing to start: JWT_SECRET appears to be a dev/default value. "
                + "Set the JWT_SECRET env var to a 32+ byte random string in production.");
        }
        if (looksLikeDevDefault) {
            log.warn("⚠️ JWT secret is a dev default — DO NOT use in production");
        } else {
            log.info("JWT provider initialized (HS256, TTL={}s, clock-skew=±{}s)",
                props.getTtlSeconds(), props.getClockSkewSeconds());
        }
    }

    private boolean isActiveProfileAnyOf(String... candidates) {
        Set<String> active = new HashSet<>(Arrays.asList(env.getActiveProfiles()));
        if (active.isEmpty()) {
            // No explicit profile → default profile (which Spring treats as "default")
            active.add("default");
        }
        for (String c : candidates) {
            if (active.contains(c)) return true;
        }
        return false;
    }

    private static boolean looksLikeDevDefault(String secret) {
        if (secret == null) return true;
        return secret.startsWith("dev-secret-")
            || secret.startsWith("CHANGE_ME_IN_PRODUCTION")
            || secret.equals("change-me")
            || secret.length() < MIN_SECRET_BYTES;
    }

    // ─── Issue ──────────────────────────────────────────────────────────────

    /**
     * Issue a JWT for the given user. Accepts {@link UserVO} (the projection)
     * so callers don't need a second DB lookup just to get the entity — fixes
     * Review F-05 (AuthController.login N+1).
     */
    public String issueToken(UserVO user, String traceId) {
        try {
            Instant now = Instant.now();
            JWTClaimsSet claims = new JWTClaimsSet.Builder()
                .subject(String.valueOf(user.id()))
                .claim("email", user.email())
                .claim("status", user.status().name())
                .claim("traceId", traceId)
                .issueTime(Date.from(now))
                .expirationTime(Date.from(now.plusSeconds(props.getTtlSeconds())))
                .build();
            SignedJWT jwt = new SignedJWT(new JWSHeader(JWSAlgorithm.HS256), claims);
            jwt.sign(signer);
            return jwt.serialize();
        } catch (JOSEException e) {
            throw new IllegalStateException("Failed to sign JWT", e);
        }
    }

    // ─── Verify ─────────────────────────────────────────────────────────────

    /**
     * Verify signature + exp (with ±clockSkewSeconds tolerance).
     * @return parsed claims on success
     * @throws JwtVerificationException on any failure (signature, malformed, expired)
     */
    public JWTClaimsSet verifyToken(String token) throws JwtVerificationException {
        try {
            SignedJWT jwt = SignedJWT.parse(token);
            boolean valid = jwt.verify(verifier);
            if (!valid) {
                throw new JwtVerificationException("invalid signature");
            }
            JWTClaimsSet claims = jwt.getJWTClaimsSet();
            Date exp = claims.getExpirationTime();
            if (exp == null) {
                throw new JwtVerificationException("missing exp");
            }
            long now = System.currentTimeMillis();
            long skewMs = props.getClockSkewSeconds() * 1000L;
            if (exp.getTime() + skewMs < now) {
                throw new JwtVerificationException("expired");
            }
            return claims;
        } catch (ParseException | JOSEException e) {
            throw new JwtVerificationException("malformed token: " + e.getMessage());
        }
    }

    public static class JwtVerificationException extends Exception {
        public JwtVerificationException(String msg) { super(msg); }
    }
}