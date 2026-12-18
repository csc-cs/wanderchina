package com.wanderchina.auth.service;

/**
 * Mail-sender abstraction per spec §R10 (Mail Sender Abstraction).
 *
 * Three implementations, selected by Spring profile:
 *   - dev      → ConsoleMailSender (logs to stdout)
 *   - staging  → SmtpMailSender     (real SMTP, e.g. SendGrid / Mailgun)
 *   - prod     → SesMailSender      (AWS SES SDK)
 *
 * Mail failures are best-effort: spec §R10-S3 mandates that registration
 * succeeds even when mail send fails. Retry logic lives in MailService.
 */
public interface MailSender {

    /**
     * Send a plain-text email.
     *
     * @param to      recipient email address
     * @param subject email subject
     * @param body    email body (plain text for MVP; HTML via separate method later)
     * @throws MailSendException on transient/permanent failure (caller decides retry)
     */
    void send(String to, String subject, String body) throws MailSendException;

    /** Wraps any thrown exception to make retry/circuit-breaker logic type-safe. */
    class MailSendException extends RuntimeException {
        public MailSendException(String msg, Throwable cause) { super(msg, cause); }
        public MailSendException(String msg) { super(msg); }
    }
}