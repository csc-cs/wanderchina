package com.wanderchina.auth.service;

import jakarta.validation.constraints.NotBlank;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Mail configuration bound from {@code application.yml} under {@code app.mail}.
 *
 * Required fields are env-injected; defaults come from application-dev.yml.
 *
 * Example (dev):
 *   app:
 *     mail:
 *       from: noreply@wanderchina.com
 *       retry:
 *         max-attempts: 3
 *         initial-backoff-ms: 200
 *         backoff-multiplier: 3.0
 */
@ConfigurationProperties(prefix = "app.mail")
@Validated
public class MailProperties {

    @NotBlank
    private String from = "noreply@wanderchina.com";

    /** Subject prefix applied to all outgoing auth mails. */
    private String subjectPrefix = "[WanderChina] ";

    private Retry retry = new Retry();

    public String getFrom() { return from; }
    public void setFrom(String from) { this.from = from; }

    public String getSubjectPrefix() { return subjectPrefix; }
    public void setSubjectPrefix(String subjectPrefix) { this.subjectPrefix = subjectPrefix; }

    public Retry getRetry() { return retry; }
    public void setRetry(Retry retry) { this.retry = retry; }

    public static class Retry {
        /** Total attempts including the first try. */
        private int maxAttempts = 3;
        /** Backoff before retry #2. */
        private long initialBackoffMs = 200L;
        /** Backoff multiplier applied for each subsequent retry. */
        private double multiplier = 3.0;

        public int getMaxAttempts() { return maxAttempts; }
        public void setMaxAttempts(int maxAttempts) { this.maxAttempts = maxAttempts; }

        public long getInitialBackoffMs() { return initialBackoffMs; }
        public void setInitialBackoffMs(long initialBackoffMs) { this.initialBackoffMs = initialBackoffMs; }

        public double getMultiplier() { return multiplier; }
        public void setMultiplier(double multiplier) { this.multiplier = multiplier; }
    }
}