package com.wanderchina.auth.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Enables Spring's scheduled-task executor. Used by
 * {@link com.wanderchina.auth.service.SoftDeleteCleanupService} for the
 * 30-day soft-delete cleanup job (spec §R11-S2).
 *
 * We use a separate config (rather than @EnableScheduling on
 * AuthApplication) so other scheduled jobs — if added later — can be
 * co-located without colliding.
 */
@Configuration
@EnableScheduling
public class CleanupConfig {
}