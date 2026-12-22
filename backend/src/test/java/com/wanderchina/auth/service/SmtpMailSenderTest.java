package com.wanderchina.auth.service;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

/**
 * Unit coverage for {@code staging-smtp-mail} §Requirement: staging SMTP 配置绑定
 * — the startup fail-fast validation. Pure unit test (no Spring context, no
 * Postgres/Redis), since {@link SmtpMailSender#init()} only reads its own fields.
 */
class SmtpMailSenderTest {

    private SmtpMailSender newSender() {
        return new SmtpMailSender(new MailProperties());
    }

    @Test
    void missingUsernameThrows() {
        SmtpMailSender sender = newSender();
        sender.setPassword("secret");

        assertThatThrownBy(sender::init)
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("username");
    }

    @Test
    void missingPasswordThrows() {
        SmtpMailSender sender = newSender();
        sender.setUsername("apikey");

        assertThatThrownBy(sender::init)
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("password");
    }

    @Test
    void defaultsForHostAndPortDoNotThrow() {
        SmtpMailSender sender = newSender();
        sender.setUsername("apikey");
        sender.setPassword("secret");
        // host / port left at their field defaults (smtp.sendgrid.net / 587)

        assertThatCode(sender::init).doesNotThrowAnyException();
    }
}
