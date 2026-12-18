package com.wanderchina.auth.service;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Daily soft-delete cleanup job (spec §R11-S2).
 *
 * Rules:
 *   - Runs at 03:00 UTC daily (cron configurable via {@code app.cleanup.cron}).
 *   - Deletes users with {@code status='deleted'} AND {@code deleted_at} older
 *     than the configured grace period (default 30 days).
 *   - Logs the count deleted per run.
 *
 * Why a separate service instead of @Scheduled inside AuthService:
 *   - Single Responsibility — cleanup is infra, not auth.
 *   - Easier to test in isolation (no need for the whole auth graph).
 *   - Follows the §11 observability contract (single log line per run with
 *     a count metric hookable via Micrometer later).
 *
 * Safety:
 *   - The partial index {@code idx_users_status_active} on the users table
 *     (V1__create_users.sql:33-35) keeps the DELETE efficient even when the
 *     table grows.
 *   - We use UTC throughout; users' {@code deleted_at} was set with
 *     {@code Instant.now()} which is timezone-agnostic.
 */
@Service
public class SoftDeleteCleanupService {

    private static final Logger log = LoggerFactory.getLogger(SoftDeleteCleanupService.class);

    private final JdbcTemplate jdbc;
    private final int graceDays;

    public SoftDeleteCleanupService(
            JdbcTemplate jdbc,
            @Value("${app.cleanup.grace-days:30}") int graceDays) {
        this.jdbc = jdbc;
        this.graceDays = graceDays;
    }

    /**
     * Fire daily at the configured cron. Wired by {@code app.cleanup.cron}
     * (default: {@code "0 0 3 * * *"} → 03:00 UTC).
     *
     * Wrapped in a transaction so a failed DELETE rolls back cleanly and we
     * don't end up with a half-deleted batch.
     */
    @Scheduled(cron = "${app.cleanup.cron:0 0 3 * * *}")
    @Transactional
    public void purgeExpiredDeletes() {
        Instant cutoff = Instant.now().minus(graceDays, ChronoUnit.DAYS);
        int deleted = jdbc.update(
            "DELETE FROM users WHERE status = 'deleted' AND deleted_at < ?",
            java.sql.Timestamp.from(cutoff)
        );
        if (deleted > 0) {
            log.info("cleanup: removed {} soft-deleted user(s) older than {} days (cutoff={})",
                deleted, graceDays, cutoff);
        } else {
            log.debug("cleanup: nothing to remove (cutoff={})", cutoff);
        }
    }
}