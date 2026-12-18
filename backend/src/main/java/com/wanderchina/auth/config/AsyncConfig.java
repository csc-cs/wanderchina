package com.wanderchina.auth.config;

import java.util.concurrent.Executor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

/**
 * Async executors — currently only {@code mailExecutor}, used by
 * {@link com.wanderchina.auth.service.MailService} so that SMTP/SES retries
 * never block Tomcat servlet threads (F-06).
 *
 * Sizing rationale:
 *   - core=2  : baseline for low traffic; mail retries are rare.
 *   - max=8   : headroom for a thundering herd after a transient outage.
 *   - queue=64: bounded so a hard outage doesn't OOM the JVM.
 *
 * Rejection policy: CallerRuns — if the queue fills, the calling thread
 * (which is itself an async one) runs the task. Better than silently
 * dropping mail.
 */
@Configuration
@EnableAsync
public class AsyncConfig {

    private static final Logger log = LoggerFactory.getLogger(AsyncConfig.class);

    @Bean(name = "mailExecutor")
    Executor mailExecutor() {
        ThreadPoolTaskExecutor exec = new ThreadPoolTaskExecutor();
        exec.setCorePoolSize(2);
        exec.setMaxPoolSize(8);
        exec.setQueueCapacity(64);
        exec.setThreadNamePrefix("mail-");
        exec.setRejectedExecutionHandler(new java.util.concurrent.ThreadPoolExecutor.CallerRunsPolicy());
        // Initialize so MDC is NOT inherited — mail tasks don't need
        // the request's traceId. (We log to={} subject={} instead.)
        exec.initialize();
        log.info("mailExecutor initialized: core=2 max=8 queue=64");
        return exec;
    }
}