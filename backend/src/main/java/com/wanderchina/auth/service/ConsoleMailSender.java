package com.wanderchina.auth.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * Dev-profile mail sender. Prints the email to stdout instead of sending it,
 * so developers can copy the verification code from their terminal.
 *
 * Activated only when {@code spring.profiles.active=dev} (or includes dev).
 */
@Component
@Profile({"dev", "default"})
public class ConsoleMailSender implements MailSender {

    private static final Logger log = LoggerFactory.getLogger(ConsoleMailSender.class);

    private final MailProperties props;

    public ConsoleMailSender(MailProperties props) {
        this.props = props;
    }

    @Override
    public void send(String to, String subject, String body) {
        // Use a banner so devs can spot the code in noisy test logs.
        log.info("╔══════════════════════════════════════════════════════════════╗");
        log.info("║  📧 DEV MAIL (would have been sent via real provider)");
        log.info("║  From:    {}", props.getFrom());
        log.info("║  To:      {}", to);
        log.info("║  Subject: {} {}", props.getSubjectPrefix(), subject);
        log.info("╠══════════════════════════════════════════════════════════════╣");
        for (String line : body.split("\\r?\\n")) {
            log.info("║  {}", line);
        }
        log.info("╚══════════════════════════════════════════════════════════════╝");
    }
}