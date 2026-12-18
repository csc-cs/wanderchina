package com.wanderchina.auth.domain;

/**
 * 4-state user machine per spec §Requirement: User State Machine.
 *
 * Transitions (see AuthService for canonical implementation):
 *   email_unverified → active      (verify-email with correct code)
 *   email_unverified → locked      (5 wrong verification codes)
 *   active          → active       (login with correct password, idempotent)
 *   active          → locked       (5 wrong passwords — see spec §R3-S3)
 *   locked          → active       (lazy unlock on login when locked_until <= now)
 *   locked          → locked       (login attempt while locked_until > now)
 *   *               → deleted      (account deletion, future change)
 */
public enum UserStatus {
    active,
    locked,
    deleted,
    email_unverified
}