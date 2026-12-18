package com.wanderchina.auth.service;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Rate-limit related configuration bound from application.yml key {@code app.rate-limit}.
 *
 * Currently only {@code trusted-proxies} is read at startup; the 6 bucket
 * definitions are hard-coded in {@link RateLimitService#BUCKETS} per spec §R8-S1.
 *
 * Example application.yml:
 *   app:
 *     rate-limit:
 *       trusted-proxies: 10.0.0.0/8,172.16.0.0/12,192.168.0.0/16
 */
@ConfigurationProperties(prefix = "app.rate-limit")
public class RateLimitProperties {

    /** CIDR ranges whose X-Forwarded-For headers are trusted. */
    private List<String> trustedProxies = List.of();

    public List<String> getTrustedProxies() {
        return trustedProxies;
    }

    public void setTrustedProxies(List<String> trustedProxies) {
        this.trustedProxies = trustedProxies;
    }
}