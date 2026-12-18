package com.wanderchina.auth.bootstrap;

import com.wanderchina.auth.domain.User;
import com.wanderchina.auth.domain.UserRepository;
import com.wanderchina.auth.domain.UserStatus;
import com.wanderchina.auth.service.PasswordHasher;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Dev-profile demo seeder. Runs once at app startup in the {@code dev}
 * profile, creating a verified test account so devs don't have to click
 * through the email loop every morning.
 *
 *   email:    demo@wanderchina.com
 *   password: Demo1234!     (meets §R8 rule: ≥1 upper, ≥1 lower, ≥8 chars)
 *   status:   ACTIVE        (skip the verify-email step)
 *
 * Idempotent: if the user already exists, no-op.
 *
 * NOT active in staging / prod — controlled via @Profile("dev").
 */
@Component
@Profile("dev")
public class DemoUserSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoUserSeeder.class);
    private static final String DEMO_EMAIL = "demo@wanderchina.com";
    private static final String DEMO_PASSWORD = "Demo1234!";

    private final UserRepository userRepo;
    private final PasswordHasher passwordHasher;

    public DemoUserSeeder(UserRepository userRepo, PasswordHasher passwordHasher) {
        this.userRepo = userRepo;
        this.passwordHasher = passwordHasher;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (userRepo.findByEmail(DEMO_EMAIL).isPresent()) {
            log.info("[seed] demo user already exists — skipping");
            return;
        }
        User user = User.newUnverified(DEMO_EMAIL, passwordHasher.hash(DEMO_PASSWORD));
        user.activate(); // jump straight to ACTIVE for dev convenience
        userRepo.save(user);
        log.warn("⚠️  [seed] demo user created — email={} password={}", DEMO_EMAIL, DEMO_PASSWORD);
        log.warn("    Only active in dev profile. NEVER deploy to prod.");
    }
}