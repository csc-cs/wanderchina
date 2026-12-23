package com.wanderchina.auth.service;

import com.wanderchina.auth.domain.User;
import com.wanderchina.auth.domain.UserRepository;
import com.wanderchina.auth.domain.UserStatus;
import com.wanderchina.auth.dto.AuthData;
import com.wanderchina.auth.dto.LoginRequest;
import com.wanderchina.auth.dto.RegisterRequest;
import com.wanderchina.auth.dto.UserVO;
import com.wanderchina.auth.dto.VerifyEmailRequest;
import com.wanderchina.auth.exception.AccountLockedException;
import com.wanderchina.auth.exception.EmailNotVerifiedException;
import com.wanderchina.auth.exception.UnauthorizedException;
import com.wanderchina.auth.exception.VerificationCodeExpiredException;
import java.time.Instant;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Auth orchestration — 4 endpoints (register / verify-email / login / me) +
 * state-machine transitions. Mirrors {@code lib/data/auth.ts} 1:1.
 *
 * Lifecycle:
 *   register         → INSERT email_unverified user + mail code (or silent
 *                       200 if email exists — anti-enumeration)
 *   verify-email     → check code; if correct: email_unverified → active
 *                       if wrong 5x:        email_unverified → locked
 *   login            → bcrypt check; success → issue JWT cookie
 *                       failure 5x:          active → locked
 *                       locked && past due:  lazy unlock → re-check password
 *   me               → look up by userId; reject deleted users (401)
 *
 * Concurrency: every state-mutating method runs in a transaction and uses
 * {@link UserRepository#findByEmailForUpdate} to acquire a pessimistic write
 * lock. Without this, two concurrent login attempts could both pass the
 * {@code failedLoginAttempts < 5} check and produce a stale 401.
 *
 * Best-effort mail: {@link MailService} swallows exceptions internally so
 * register() never fails because of a mail outage (spec §R10-S3).
 */
@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);

    /** Lock window after 5 failed login attempts (spec §R3). */
    private static final int LOCK_AFTER_FAILED_ATTEMPTS = 5;
    /** Lock window after 5 wrong verification codes (spec §R2). */
    private static final int LOCK_AFTER_CODE_ATTEMPTS = 5;
    /** Lock duration: 30 minutes. */
    private static final long LOCK_DURATION_SECONDS = 30 * 60L;
    /** Verification code TTL: 15 minutes. */
    private static final long VERIFICATION_CODE_TTL_SECONDS = 15 * 60L;

    private final UserRepository userRepo;
    private final PasswordHasher passwordHasher;
    private final VerificationCodeGenerator codeGenerator;
    private final MailService mailService;
    private final RateLimitService rateLimit;
    private final PlatformTransactionManager txManager;
    private final Clock clock;

    @Autowired
    public AuthService(UserRepository userRepo,
                       PasswordHasher passwordHasher,
                       VerificationCodeGenerator codeGenerator,
                       MailService mailService,
                       RateLimitService rateLimit,
                       PlatformTransactionManager txManager) {
        this(userRepo, passwordHasher, codeGenerator, mailService, rateLimit,
             txManager, Clock.system());
    }

    /** Test-only constructor — allows a fixed Clock. */
    AuthService(UserRepository userRepo,
                PasswordHasher passwordHasher,
                VerificationCodeGenerator codeGenerator,
                MailService mailService,
                RateLimitService rateLimit,
                PlatformTransactionManager txManager,
                Clock clock) {
        this.userRepo = userRepo;
        this.passwordHasher = passwordHasher;
        this.codeGenerator = codeGenerator;
        this.mailService = mailService;
        this.rateLimit = rateLimit;
        this.txManager = txManager;
        this.clock = clock;
    }

    // ── Register ───────────────────────────────────────────────────────────

    /**
     * Register a new user. If the email already exists, silently return 200
     * with the existing user (anti-enumeration, spec §R1-S4) and DO NOT
     * regenerate code, password hash, or send a new email.
     *
     * Returns the resulting user (new or pre-existing) wrapped in AuthData.
     */
    @Transactional
    public AuthData register(RegisterRequest req, String clientIp, String traceId) {
        String email = normalizeEmail(req.email());

        // Rate limit (per-IP + per-email, register buckets).
        checkRateLimit("register", email, clientIp);

        Optional<User> existing = userRepo.findByEmail(email);
        if (existing.isPresent()) {
            User user = existing.get();
            if (user.getStatus() == UserStatus.deleted) {
                // Treat deleted user as unknown email — silently no-op.
                log.info("register: silently ignored — email matches deleted user (traceId={})", traceId);
                return AuthData.of(UserVO.from(user), traceId);
            }
            log.info("register: silently ignored — email already exists (traceId={})", traceId);
            return AuthData.of(UserVO.from(user), traceId);
        }

        User user = User.newUnverified(email, passwordHasher.hash(req.password()));
        String code = codeGenerator.nextCode();
        user.assignVerificationCode(code, clock.now().plusSeconds(VERIFICATION_CODE_TTL_SECONDS));
        user = userRepo.save(user);
        log.info("register: created user id={} email={} (traceId={})", user.getId(), email, traceId);

        // Best-effort mail — does NOT propagate exceptions (spec §R10-S3).
        mailService.sendVerificationEmail(user, code);
        return AuthData.of(UserVO.from(user), traceId);
    }

    // ── Verify Email ───────────────────────────────────────────────────────

    @Transactional
    public AuthData verifyEmail(VerifyEmailRequest req, String clientIp, String traceId) {
        String email = normalizeEmail(req.email());
        checkRateLimit("verify-email", email, clientIp);

        Optional<User> maybeUser = userRepo.findByEmailForUpdate(email);
        // Spec §R2 anti-enumeration: 3 failure modes (not found / deleted /
        // wrong code) must be byte-identical. We collapse all into a single
        // "401 unknown" unless the failure is the lockout state (423).
        if (maybeUser.isEmpty()) {
            throw new UnauthorizedException("verify-email failed", traceId);
        }
        User user = maybeUser.get();

        // deleted → 401 anti-enum
        if (user.getStatus() == UserStatus.deleted) {
            throw new UnauthorizedException("verify-email failed", traceId);
        }
        // locked (with future expiry) → 423 — does NOT increment counter
        if (user.getStatus() == UserStatus.locked && user.getLockedUntil() != null
                && user.getLockedUntil().isAfter(clock.now())) {
            throw new AccountLockedException(traceId, secondsUntil(user.getLockedUntil()));
        }

        // already active → idempotent success (spec §R2-S8)
        if (user.getStatus() == UserStatus.active) {
            return AuthData.of(UserVO.from(user), traceId);
        }

        // No code set OR expired → 410 (this is unique per spec §R2 — code
        // expiry is observable, vs wrong code which is anti-enumerated)
        if (user.getVerificationCode() == null
                || user.getVerificationCodeExpiresAt() == null
                || user.getVerificationCodeExpiresAt().isBefore(clock.now())) {
            throw new VerificationCodeExpiredException(traceId);
        }

        // Wrong code → increment attempt counter; on 5th → lock
        if (!codeMatches(req.verificationCode(), user.getVerificationCode())) {
            int attempts = user.getVerificationCodeAttempts() + 1;
            boolean willLock = attempts >= LOCK_AFTER_CODE_ATTEMPTS;
            // Same rollback concern as login: persist the counter out-of-band.
            persistFailedVerificationAfterCompletion(user.getId());
            if (willLock) {
                throw new AccountLockedException(traceId, LOCK_DURATION_SECONDS);
            }
            throw new UnauthorizedException("verify-email failed", traceId);
        }

        // Correct code → transition email_unverified → active
        user.activate();
        userRepo.save(user);
        log.info("verify-email: user id={} → active (traceId={})", user.getId(), traceId);
        return AuthData.of(UserVO.from(user), traceId);
    }

    // ── Login ───────────────────────────────────────────────────────────────

    /**
     * Email + password login. Returns the user (status=active) and a freshly
     * issued JWT cookie. Side-effects the caller needs to do:
     *   - writeAuthCookie(response, jwt) ← in controller
     */
    @Transactional
    public AuthData login(LoginRequest req, String clientIp, String traceId) {
        String email = normalizeEmail(req.email());
        checkRateLimit("login", email, clientIp);

        Optional<User> maybeUser = userRepo.findByEmailForUpdate(email);
        // 3 failure modes (not found / deleted / wrong password) → byte-identical 401
        if (maybeUser.isEmpty()) {
            throw new UnauthorizedException("login failed", traceId);
        }
        User user = maybeUser.get();

        // deleted → 401 anti-enum
        if (user.getStatus() == UserStatus.deleted) {
            throw new UnauthorizedException("login failed", traceId);
        }
        // email_unverified → 403 — does NOT touch failedLoginAttempts
        if (user.getStatus() == UserStatus.email_unverified) {
            throw new EmailNotVerifiedException(traceId);
        }
        // locked & still in lock window → 423
        if (user.getStatus() == UserStatus.locked && user.getLockedUntil() != null
                && user.getLockedUntil().isAfter(clock.now())) {
            throw new AccountLockedException(traceId, secondsUntil(user.getLockedUntil()));
        }
        // locked but past lock window → LAZY UNLOCK (spec §R3-S7)
        if (user.getStatus() == UserStatus.locked) {
            log.info("login: lazy-unlock user id={} (traceId={})", user.getId(), traceId);
            user.unlock();
        }

        // active (or just-unlocked) → bcrypt verify
        if (!passwordHasher.matches(req.password(), user.getPasswordHash())) {
            int attempts = user.getFailedLoginAttempts() + 1;
            boolean willLock = attempts >= LOCK_AFTER_FAILED_ATTEMPTS;
            // Persist the failed attempt independently of this transaction: the
            // exception thrown below rolls back the current transaction, so a
            // plain save() of the mutated user would be rolled back too and the
            // lockout counter would silently never advance.
            persistFailedLoginAfterCompletion(user.getId());
            if (willLock) {
                throw new AccountLockedException(traceId, LOCK_DURATION_SECONDS);
            }
            throw new UnauthorizedException("login failed", traceId);
        }

        // Success → reset counters, issue JWT
        user.recordSuccessfulLogin();
        userRepo.save(user);
        log.info("login: user id={} (traceId={})", user.getId(), traceId);
        return AuthData.of(UserVO.from(user), traceId);
    }

    // ── Me ──────────────────────────────────────────────────────────────────

    /**
     * Look up current user by id (set in SecurityContext by CookieAuthFilter).
     * Deleted users → 401 (same anti-enum as login). Locked users → 200
     * (their session may still be valid; the lock applies to new logins).
     */
    @Transactional(readOnly = true)
    public AuthData me(Long userId) {
        User user = userRepo.findById(userId)
            .orElseThrow(() -> new UnauthorizedException("me: user not found", ""));
        if (user.getStatus() == UserStatus.deleted) {
            throw new UnauthorizedException("me: deleted", "");
        }
        return AuthData.of(UserVO.from(user), "");
    }

    // ── Helpers ────────────────────────────────────────────────────────────

    /**
     * Persist a failed-login increment once the current transaction finishes.
     * Registered as a {@link TransactionSynchronization} because the caller
     * throws immediately afterwards (rolling back its own transaction, and
     * therefore releasing the pessimistic row lock from
     * {@code findByEmailForUpdate}); the counter is then written in a fresh
     * {@code REQUIRES_NEW} transaction, at which point the lock is free.
     */
    private void persistFailedLoginAfterCompletion(Long userId) {
        registerCounterPersistence(() ->
            userRepo.recordFailedLogin(userId, LOCK_AFTER_FAILED_ATTEMPTS,
                UserStatus.locked, clock.now().plusSeconds(LOCK_DURATION_SECONDS)));
    }

    private void persistFailedVerificationAfterCompletion(Long userId) {
        registerCounterPersistence(() ->
            userRepo.recordFailedVerification(userId, LOCK_AFTER_CODE_ATTEMPTS,
                UserStatus.locked, clock.now().plusSeconds(LOCK_DURATION_SECONDS)));
    }

    private void registerCounterPersistence(Runnable writer) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            // No active transaction (defensive fallback) — write immediately.
            new TransactionTemplate(txManager).executeWithoutResult(tx -> writer.run());
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                TransactionTemplate tt = new TransactionTemplate(txManager);
                tt.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
                tt.executeWithoutResult(tx -> writer.run());
            }
        });
    }

    private void checkRateLimit(String op, String email, String clientIp) {
        RateLimitResult ipResult = rateLimit.check(op, BucketType.IP, clientIp);
        if (!ipResult.allowed()) {
            throw new com.wanderchina.auth.exception.RateLimitedException(
                "ip", ipResult.retryAfterMs());
        }
        RateLimitResult emailResult = rateLimit.check(op, BucketType.EMAIL, email);
        if (!emailResult.allowed()) {
            throw new com.wanderchina.auth.exception.RateLimitedException(
                "email", emailResult.retryAfterMs());
        }
    }

    private static String normalizeEmail(String raw) {
        return raw == null ? null : raw.trim().toLowerCase();
    }

    private static boolean codeMatches(String supplied, String stored) {
        if (supplied == null || stored == null) return false;
        // Constant-time-ish: still vulnerable to timing attack on early exit
        // but both are equal-character length after the format check above.
        return java.security.MessageDigest.isEqual(
            supplied.getBytes(java.nio.charset.StandardCharsets.UTF_8),
            stored.getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }

    private long secondsUntil(Instant target) {
        long diffMs = target.toEpochMilli() - clock.now().toEpochMilli();
        return Math.max(1L, (diffMs + 999L) / 1000L); // ceil & ≥1
    }

    // ── Clock abstraction (enables deterministic tests) ────────────────────

    /** Minimal clock interface so tests can pass a fixed clock. */
    public interface Clock {
        Instant now();
        static Clock system() { return Instant::now; }
    }
}