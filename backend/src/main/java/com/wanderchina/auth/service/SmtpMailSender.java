package com.wanderchina.auth.service;

import java.util.Properties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Profile;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/**
 * Staging-profile mail sender — talks to a real SMTP relay (SendGrid / Mailgun /
 * company relay). Wired with JavaMailSender, which Spring Boot auto-configures
 * from {@code spring.mail.*} properties.
 *
 * Activated only when {@code spring.profiles.active=staging}.
 */
@Component
@Profile("staging")
@ConfigurationProperties(prefix = "app.mail.smtp")
public class SmtpMailSender implements MailSender {

    private static final Logger log = LoggerFactory.getLogger(SmtpMailSender.class);

    private final JavaMailSenderImpl delegate = new JavaMailSenderImpl();
    private final MailProperties props;
    private String host = "smtp.sendgrid.net";
    private int port = 587;
    private String username;
    private String password;
    private boolean startTls = true;

    public SmtpMailSender(MailProperties props) {
        this.props = props;
    }

    @Override
    public void send(String to, String subject, String body) throws MailSendException {
        try {
            SimpleMailMessage msg = new SimpleMailMessage();
            msg.setFrom(props.getFrom());
            msg.setTo(to);
            msg.setSubject(props.getSubjectPrefix() + subject);
            msg.setText(body);
            delegate.send(msg);
            log.info("SMTP mail sent to={} subject={}", to, subject);
        } catch (MailException e) {
            throw new MailSendException("SMTP send failed: " + e.getMessage(), e);
        }
    }

    // ── Property wiring ────────────────────────────────────────────────────
    @jakarta.annotation.PostConstruct
    void init() {
        // Fail fast: staging SMTP auth is mandatory. host/port have sane defaults,
        // so only username/password are validated here (see spec §staging SMTP 配置绑定).
        if (!StringUtils.hasText(username)) {
            throw new IllegalStateException("app.mail.smtp.username must be set in staging profile");
        }
        if (!StringUtils.hasText(password)) {
            throw new IllegalStateException("app.mail.smtp.password must be set in staging profile");
        }
        delegate.setHost(host);
        delegate.setPort(port);
        delegate.setUsername(username);
        delegate.setPassword(password);
        Properties p = delegate.getJavaMailProperties();
        p.put("mail.smtp.auth", "true");
        p.put("mail.smtp.starttls.enable", String.valueOf(startTls));
        p.put("mail.smtp.connectiontimeout", "5000");
        p.put("mail.smtp.timeout", "5000");
        p.put("mail.smtp.writetimeout", "5000");
    }

    public String getHost() { return host; }
    public void setHost(String host) { this.host = host; }
    public int getPort() { return port; }
    public void setPort(int port) { this.port = port; }
    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }
    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }
    public boolean isStartTls() { return startTls; }
    public void setStartTls(boolean startTls) { this.startTls = startTls; }
}