package com.wanderchina.auth.security;

import com.nimbusds.jwt.JWTClaimsSet;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Arrays;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Reads the {@code accessToken} cookie, verifies the JWT, and sets the
 * Spring Security context (principal = userId as String).
 *
 * Behavior:
 *   - No cookie → no SecurityContext, downstream controller decides 401
 *   - Invalid/expired cookie → no SecurityContext (silent — same as missing)
 *   - Valid cookie → SecurityContext with principal = user id (as String)
 *
 * Endpoints like {@code /api/auth/me} require this filter; public endpoints
 * (register, verify-email, login) don't.
 *
 * Note: We don't load the User entity here (no DB hit per request). The /me
 * endpoint resolves user by id from the principal, then hydrates from DB.
 * For higher-traffic endpoints that need fresh user data, swap to a
 * UserDetailsService load — deferred to ADR-016.
 */
@Component
public class CookieAuthFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(CookieAuthFilter.class);

    private final JwtTokenProvider jwtTokenProvider;
    private final JwtProperties props;

    public CookieAuthFilter(JwtTokenProvider jwtTokenProvider, JwtProperties props) {
        this.jwtTokenProvider = jwtTokenProvider;
        this.props = props;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                     HttpServletResponse response,
                                     FilterChain chain) throws ServletException, IOException {
        String token = readCookie(request, props.getCookieName());
        if (token != null) {
            try {
                JWTClaimsSet claims = jwtTokenProvider.verifyToken(token);
                String userId = claims.getSubject();
                UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                    userId, null, java.util.List.of(new SimpleGrantedAuthority("ROLE_USER"))
                );
                SecurityContextHolder.getContext().setAuthentication(auth);
            } catch (JwtTokenProvider.JwtVerificationException e) {
                log.debug("[cookie-auth] invalid token: {}", e.getMessage());
                // Don't set context — endpoint will 401
            }
        }
        chain.doFilter(request, response);
    }

    private static String readCookie(HttpServletRequest request, String name) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) return null;
        return Arrays.stream(cookies)
            .filter(c -> name.equals(c.getName()))
            .findFirst()
            .map(Cookie::getValue)
            .orElse(null);
    }
}