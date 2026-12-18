package com.wanderchina.auth.service;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Arrays;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/**
 * Extracts the real client IP from an HTTP request, honoring X-Forwarded-For
 * ONLY when the direct connection comes from a trusted proxy (spec §R8-S4).
 *
 * Without this guard, an attacker could spoof X-Forwarded-For to bypass
 * per-IP rate limits. Trusted CIDRs are configured via
 * {@code app.rate-limit.trusted-proxies} in application.yml.
 *
 * Examples (trusted-proxies = "10.0.0.0/8,172.16.0.0/12,192.168.0.0/16"):
 *   request from 10.0.0.5 with XFF "1.2.3.4, 10.0.0.5"  → "1.2.3.4"
 *   request from 8.8.8.8 with XFF "1.2.3.4, 10.0.0.5"   → "8.8.8.8" (XFF ignored)
 *   request from 10.0.0.5 with no XFF                   → "10.0.0.5"
 *
 * IPv4-only for MVP. IPv6 support deferred to ADR-016.
 */
@Component
public class ClientIpResolver {

    private static final Logger log = LoggerFactory.getLogger(ClientIpResolver.class);

    private final RateLimitProperties props;

    public ClientIpResolver(RateLimitProperties props) {
        this.props = props;
    }

    public String resolve(HttpServletRequest request) {
        String remote = request.getRemoteAddr();
        String xff = request.getHeader("X-Forwarded-For");

        if (!StringUtils.hasText(xff)) return remote;

        // Only honor XFF if request comes from a trusted proxy
        if (!isTrustedProxy(remote)) {
            log.debug("[client-ip] direct connection from {} not in trusted-proxies; ignoring XFF", remote);
            return remote;
        }

        // XFF = "client, proxy1, proxy2" — leftmost is the original client
        String leftmost = Arrays.stream(xff.split(","))
            .map(String::trim)
            .filter(s -> !s.isEmpty())
            .findFirst()
            .orElse(remote);

        log.debug("[client-ip] trusted proxy {} → client IP {}", remote, leftmost);
        return leftmost;
    }

    // ─── CIDR matching (IPv4 only for MVP) ──────────────────────────────────

    private boolean isTrustedProxy(String ip) {
        List<String> cidrs = props.getTrustedProxies();
        if (cidrs == null || cidrs.isEmpty()) return false;
        return cidrs.stream().anyMatch(cidr -> cidrMatch(cidr, ip));
    }

    /** Simple IPv4 CIDR matcher: "10.0.0.0/8" matches "10.x.y.z". */
    static boolean cidrMatch(String cidr, String ip) {
        if (!cidr.contains("/")) return false;
        String[] parts = cidr.split("/", 2);
        String network = parts[0];
        int prefix;
        try {
            prefix = Integer.parseInt(parts[1]);
        } catch (NumberFormatException e) {
            return false;
        }
        if (prefix < 0 || prefix > 32) return false;

        // Convert both IPs to long and apply bitmask
        Long networkLong = ipv4ToLong(network);
        Long ipLong = ipv4ToLong(ip);
        if (networkLong == null || ipLong == null) return false;

        if (prefix == 0) return true;
        long mask = (-1L) << (32 - prefix);
        return (networkLong & mask) == (ipLong & mask);
    }

    private static Long ipv4ToLong(String ip) {
        String[] octets = ip.split("\\.");
        if (octets.length != 4) return null;
        try {
            long result = 0;
            for (int i = 0; i < 4; i++) {
                int octet = Integer.parseInt(octets[i]);
                if (octet < 0 || octet > 255) return null;
                result = (result << 8) | octet;
            }
            return result;
        } catch (NumberFormatException e) {
            return null;
        }
    }
}