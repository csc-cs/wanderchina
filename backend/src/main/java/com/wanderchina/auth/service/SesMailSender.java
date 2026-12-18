package com.wanderchina.auth.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.services.ses.SesClient;
import software.amazon.awssdk.services.ses.model.Body;
import software.amazon.awssdk.services.ses.model.Content;
import software.amazon.awssdk.services.ses.model.Destination;
import software.amazon.awssdk.services.ses.model.Message;
import software.amazon.awssdk.services.ses.model.SendEmailRequest;

/**
 * Production-profile mail sender — AWS SES SDK v2.
 *
 * Activated only when {@code spring.profiles.active=prod}.
 *
 * The {@link SesClient} bean is auto-configured by the AWS SDK Spring Boot
 * starter using {@code AWS_REGION} / {@code AWS_ACCESS_KEY_ID} /
 * {@code AWS_SECRET_ACCESS_KEY} env vars (or IAM role for the task).
 */
@Component
@Profile("prod")
public class SesMailSender implements MailSender {

    private static final Logger log = LoggerFactory.getLogger(SesMailSender.class);

    private final SesClient sesClient;
    private final MailProperties props;

    public SesMailSender(SesClient sesClient, MailProperties props) {
        this.sesClient = sesClient;
        this.props = props;
    }

    @Override
    public void send(String to, String subject, String body) throws MailSendException {
        try {
            SendEmailRequest req = SendEmailRequest.builder()
                .source(props.getFrom())
                .destination(Destination.builder().toAddresses(to).build())
                .message(Message.builder()
                    .subject(Content.builder()
                        .data(props.getSubjectPrefix() + subject)
                        .charset("UTF-8")
                        .build())
                    .body(Body.builder()
                        .text(Content.builder().data(body).charset("UTF-8").build())
                        .build())
                    .build())
                .build();
            sesClient.sendEmail(req);
            log.info("SES mail sent to={} subject={}", to, subject);
        } catch (SdkException e) {
            throw new MailSendException("SES send failed: " + e.getMessage(), e);
        }
    }
}