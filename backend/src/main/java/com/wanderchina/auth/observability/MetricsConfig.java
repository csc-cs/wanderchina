package com.wanderchina.auth.observability;

import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.config.MeterFilter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.actuate.autoconfigure.metrics.MeterRegistryCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Tags every Micrometer meter with {@code service=auth} so the Prometheus
 * scrape can be partitioned by backend service without env-prefix gymnastics.
 *
 * The {@code /actuator/prometheus} endpoint is exposed via
 * application.yml ({@code management.endpoints.web.exposure.include}).
 */
@Configuration
public class MetricsConfig {

    @Bean
    MeterRegistryCustomizer<MeterRegistry> commonTags(
            @Value("${spring.application.name:auth-backend}") String appName) {
        return registry -> registry.config()
            .commonTags("service", appName, "module", "auth")
            .meterFilter(MeterFilter.deny(id -> {
                String uri = id.getTag("uri");
                // Don't blow up the metrics with high-cardinality 404/OPTIONS noise
                return uri != null && (uri.startsWith("/favicon") || uri.contains(".."));
            }));
    }
}