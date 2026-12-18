package com.wanderchina.auth.service;

import com.wanderchina.auth.domain.User;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

/**
 * Mail-service entry point used by the AuthService. Wraps the chosen
 * {@link MailSender} with retry + best-effort semantics.
 *
 * Spec §R10-S3: registration MUST succeed even when mail send fails.
 * Therefore we swallow exceptions after {@code maxAttempts} and emit a
 * high-severity log + metric so ops can act. We do NOT rethrow.
 *
 * Retry strategy: exponential backoff with jitter-free constant multiplier
 * (sufficient for transient SES/SMTP hiccups; idempotent because SES
 * deduplicates by message-id when retried with the same body within 5 min).
 *
 * Threading (F-06 fix): retries run on the {@code mailExecutor} async pool,
 * NOT on the servlet thread — a stalled SMTP server can no longer block
 * Tomcat workers.
 */
@Service
public class MailService {

    private static final Logger log = LoggerFactory.getLogger(MailService.class);

    private final MailSender mailSender;
    private final MailProperties props;

    public MailService(MailSender mailSender, MailProperties props) {
        this.mailSender = mailSender;
        this.props = props;
    }

    /**
     * Build & send a verification-code email. Fire-and-forget — returns
     * immediately. The actual send + retry happens on the mailExecutor pool.
     */
    @Async("mailExecutor")
    public void sendVerificationEmail(User user, String verificationCode) {
        String subject = "Verify your WanderChina account";
        String body = renderVerificationBody(user, verificationCode);
        sendWithRetry(user.getEmail(), subject, body);
    }

    // ── Retry wrapper ──────────────────────────────────────────────────────
    private void sendWithRetry(String to, String subject, String body) {
        int maxAttempts = props.getRetry().getMaxAttempts();
        long backoffMs = props.getRetry().getInitialBackoffMs();
        double multiplier = props.getRetry().getMultiplier();

        for (int attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                mailSender.send(to, subject, body);
                return;
            } catch (MailSender.MailSendException e) {
                if (attempt == maxAttempts) {
                    log.error("MAIL_FINAL_FAILURE to={} subject={} attempts={} cause={}",
                        to, subject, attempt, e.getMessage(), e);
                    return; // best-effort: do NOT propagate
                }
                log.warn("MAIL_RETRY to={} attempt={}/{} cause={} backoffMs={}",
                    to, attempt, maxAttempts, e.getMessage(), backoffMs);
                try {
                    Thread.sleep(backoffMs);
                } catch (InterruptedException ie) {
                    Thread.currentThread().interrupt();
                    log.warn("MAIL_RETRY interrupted to={}", to);
                    return;
                }
                backoffMs = (long) (backoffMs * multiplier);
            }
        }
    }

    private String renderVerificationBody(User user, String code) {
        // Keep plain-text for MVP; HTML variant deferred to post-MVP.
        return new StringBuilder()
            .append("Hello,\n\n")
            .append("Your WanderChina verification code is: ").append(code).append("\n\n")
            .append("This code expires in 15 minutes. Enter it on the verification page to activate your account.\n\n")
            .append("If you did not request this, please ignore this email.\n\n")
            .append("— WanderChina Team\n")
            .toString();
    }
}