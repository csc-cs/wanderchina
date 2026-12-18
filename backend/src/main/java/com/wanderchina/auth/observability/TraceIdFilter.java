package com.wanderchina.auth.observability;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.UUID;
import org.slf4j.MDC;
import org.springframework.core.annotation.Order;
import org.springframework.core.Ordered;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Plumbs a per-request {@code traceId} into SLF4J MDC and back to the client
 * via the {@code X-Trace-Id} response header.
 *
 * Rules (spec §R12-S1):
 *   - If client sends {@code X-Trace-Id}, honor it (must be ≤64 chars,
 *     alnum + dash/underscore only).
 *   - Otherwise generate a UUID v4.
 *   - MDC key = {@code traceId} — picked up by {@code logback-spring.xml}.
 *   - Response header = same value (clients can quote it to support).
 *
 * Runs first (Ordered.HIGHEST_PRECEDENCE + 0) so all downstream logs
 * (CookieAuthFilter, controllers, exception handler) see the same traceId.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class TraceIdFilter extends OncePerRequestFilter {

    public static final String HEADER = "X-Trace-Id";
    public static final String MDC_KEY = "traceId";
    private static final int MAX_TRACE_ID_LEN = 64;

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                     HttpServletResponse response,
                                     FilterChain chain) throws ServletException, IOException {
        String traceId = sanitize(request.getHeader(HEADER));
        if (traceId == null) {
            traceId = UUID.randomUUID().toString();
        }
        MDC.put(MDC_KEY, traceId);
        response.setHeader(HEADER, traceId);
        try {
            chain.doFilter(request, response);
        } finally {
            MDC.remove(MDC_KEY);
        }
    }

    private static String sanitize(String raw) {
        if (raw == null || raw.isEmpty()) return null;
        if (raw.length() > MAX_TRACE_ID_LEN) return null;
        // Allow alnum, dash, underscore only. Anything else → regenerate.
        for (int i = 0; i < raw.length(); i++) {
            char c = raw.charAt(i);
            boolean ok = (c >= '0' && c <= '9')
                || (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z')
                || c == '-' || c == '_';
            if (!ok) return null;
        }
        return raw;
    }
}