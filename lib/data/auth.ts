/**
 * @deprecated since 2026-08-25 — use `@/lib/api/auth.ts` (real backend) instead.
 *
 * This file is kept ONLY as a unit-test fixture / offline-dev fallback.
 * The production Next.js build tree-shakes it because `@/lib/api/auth.ts`
 * no longer imports from here (verified by CI grep:
 * `grep -r "from '@/lib/data/auth'" lib components app` must return 0 results).
 *
 * OpenSpec change: [auth-frontend-prod](../../../changes/auth-frontend-prod/proposal.md)
 * Real backend contract: [real-auth-backend spec](../../../changes/real-auth-backend/specs/real-auth-backend/spec.md)
 *
 * ────────────────────────────────────────────────────────────────────────
 * Original mock-first notes (archived):
 * Implements the contract from auth-module v1.1.0 spec §4 — in-memory user
 * store with the 4-state machine (active / locked / deleted / email_unverified),
 * anti-enumeration 401 responses, rate limiting (per-IP + per-email buckets),
 * lazy unlock, and a deterministic verification-code generator for demo.
 * ────────────────────────────────────────────────────────────────────────
 */

import type {
  ApiResult,
  AuthData,
  LoginRequest,
  RegisterRequest,
  UserStatus,
  UserVO,
  VerifyEmailRequest,
} from '@/types/auth';

// ---------- internal types ----------

interface StoredUser {
  id: number;
  username: string | null;
  email: string; // always lowercase
  passwordHash: string; // bcrypt-style mock — never leaves server
  status: UserStatus;
  failedLoginAttempts: number;
  lockedUntil: number | null; // epoch ms
  emailVerifiedAt: number | null;
  verificationCode: string | null;
  verificationCodeExpiresAt: number | null;
  verificationCodeAttempts: number;
  createdAt: number;
  updatedAt: number;
}

// ---------- tiny "bcrypt" mock ----------

function hashPassword(plain: string): string {
  // Deterministic non-cryptographic mock — sufficient to distinguish passwords client-side.
  let h = 5381;
  for (let i = 0; i < plain.length; i++) h = (h * 33) ^ plain.charCodeAt(i);
  return `mock$${h.toString(36)}${plain.length}`;
}

function verifyPassword(plain: string, hash: string): boolean {
  return hashPassword(plain) === hash;
}

// ---------- in-memory store ----------

let nextUserId = 1000;
const users: Map<string, StoredUser> = new Map(); // keyed by lowercase email

function findByEmail(email: string): StoredUser | null {
  return users.get(email.toLowerCase()) ?? null;
}

function toVO(u: StoredUser): UserVO {
  return {
    id: u.id,
    username: u.username,
    email: u.email,
    status: u.status,
    createdAt: new Date(u.createdAt).toISOString(),
    updatedAt: new Date(u.updatedAt).toISOString(),
  };
}

function traceId(): string {
  // crypto.randomUUID is available in Node 19+ and modern browsers; guarded for SSR.
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Fallback: time + random — good enough for a mock traceId.
  return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 10)}`;
}

function now(): number {
  return Date.now();
}

// ---------- rate limit buckets (per IP + per email) ----------
// For mock purposes "IP" is collapsed to a single bucket since we have no real IP.

const ipBuckets: Map<string, { count: number; resetAt: number }> = new Map();
const emailBuckets: Map<string, { count: number; resetAt: number }> = new Map();

interface RateLimit {
  perWindow: number;
  windowMs: number;
}

const RATE_LIMITS: Record<string, { ip: RateLimit; email?: RateLimit }> = {
  register: {
    ip: { perWindow: 5, windowMs: 60 * 60 * 1000 }, // 5/hour per IP (per spec §4.1)
    email: { perWindow: 3, windowMs: 60 * 60 * 1000 }, // 3/hour per email
  },
  'verify-email': {
    ip: { perWindow: 10, windowMs: 60 * 1000 }, // 10/min per IP (per spec §4.2)
    email: { perWindow: 10, windowMs: 60 * 60 * 1000 }, // 10/hour per email
  },
  login: {
    ip: { perWindow: 10, windowMs: 60 * 1000 }, // 10/min per IP (per spec §4.3)
    email: { perWindow: 20, windowMs: 60 * 60 * 1000 }, // 20/hour per email
  },
};

function consumeBucket(
  bucket: Map<string, { count: number; resetAt: number }>,
  key: string,
  limit: RateLimit,
): { allowed: boolean; retryAfterSec: number } {
  const t = now();
  const entry = bucket.get(key);
  if (!entry || entry.resetAt <= t) {
    bucket.set(key, { count: 1, resetAt: t + limit.windowMs });
    return { allowed: true, retryAfterSec: Math.ceil(limit.windowMs / 1000) };
  }
  if (entry.count >= limit.perWindow) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - t) / 1000) };
  }
  entry.count += 1;
  return { allowed: true, retryAfterSec: Math.ceil((entry.resetAt - t) / 1000) };
}

function rateLimited(
  op: 'register' | 'login' | 'verify-email',
  email: string,
): { limited: boolean; retryAfterSec: number } {
  const cfg = RATE_LIMITS[op];
  const ip = consumeBucket(ipBuckets, 'global', cfg.ip);
  if (!ip.allowed) return { limited: true, retryAfterSec: ip.retryAfterSec };
  if (cfg.email) {
    const em = consumeBucket(emailBuckets, email.toLowerCase(), cfg.email);
    if (!em.allowed) return { limited: true, retryAfterSec: em.retryAfterSec };
  }
  return { limited: false, retryAfterSec: 0 };
}

// ---------- validation helpers (mirror spec constraints) ----------

function isBlank(s: unknown): s is null | undefined | '' {
  return s == null || (typeof s === 'string' && s.trim() === '');
}

function normalizeEmail(s: string): string {
  return s.trim().toLowerCase();
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateEmail(email: string): string | null {
  if (isBlank(email)) return 'email: must not be blank';
  if (email.length > 255) return 'email: size must be between 1 and 255';
  if (!EMAIL_RE.test(email)) return 'email: must be a well-formed email address';
  return null;
}

function validatePasswordRegister(password: string): string | null {
  const passwordRuleMsg =
    'password: must contain at least one uppercase letter and one lowercase letter, length must be 8 to 64';
  if (isBlank(password)) return 'password: must not be blank';
  if (password.length < 8 || password.length > 64) return passwordRuleMsg;
  if (!/[A-Z]/.test(password)) return passwordRuleMsg;
  if (!/[a-z]/.test(password)) return passwordRuleMsg;
  return null;
}

function validatePasswordLogin(password: string): string | null {
  if (isBlank(password)) return 'password: must not be blank';
  if (password.length > 64) return 'password: size must be between 1 and 64';
  return null;
}

function validateVerificationCode(code: string): string | null {
  if (isBlank(code)) return 'verificationCode: must not be blank';
  if (code.length !== 6) return 'verificationCode: size must be exactly 6';
  if (!/^\d{6}$/.test(code)) return 'verificationCode: must contain only digits';
  return null;
}

// ---------- anti-enumeration helpers ----------

// 401 responses are byte-identical for "user not found" / "deleted" / "wrong password"
// per spec §4.3 — same JSON payload, no Set-Cookie.
function unauthorizedResponse(): ApiResult<AuthData> {
  return { code: 401, message: 'Unauthorized', data: null, traceId: traceId() };
}

// ---------- verification code generator ----------
// For demo purposes, code is predictable: last 6 digits of timestamp.
// In dev console we log the code so testers can read it.

function generateVerificationCode(): string {
  return (Date.now() % 1_000_000).toString().padStart(6, '0');
}

// ---------- endpoint: register ----------

export interface RegisterResult {
  ok: boolean;
  status: number;
  body: ApiResult<AuthData>;
  retryAfter?: number; // seconds, when 429
  headers?: Record<string, string>;
}

export async function register(req: RegisterRequest): Promise<RegisterResult> {
  const headers: Record<string, string> = {};
  const rl = rateLimited('register', req.email ?? '');
  if (rl.limited) {
    headers['Retry-After'] = String(rl.retryAfterSec);
    return {
      ok: false,
      status: 429,
      body: { code: 429, message: 'Too many requests', data: null, traceId: traceId() },
      retryAfter: rl.retryAfterSec,
      headers,
    };
  }

  const emailErr = validateEmail(req.email);
  if (emailErr) {
    return {
      ok: false,
      status: 400,
      body: { code: 400, message: emailErr, data: null, traceId: traceId() },
    };
  }
  const pwErr = validatePasswordRegister(req.password);
  if (pwErr) {
    return {
      ok: false,
      status: 400,
      body: { code: 400, message: pwErr, data: null, traceId: traceId() },
    };
  }

  const email = normalizeEmail(req.email);
  const existing = findByEmail(email);

  if (existing) {
    // anti-enumeration: silent 200 — return existing user without creating a new row
    // and without sending a fresh code.
    return {
      ok: true,
      status: 200,
      body: { code: 200, message: 'OK', data: { user: toVO(existing) }, traceId: traceId() },
    };
  }

  const code = generateVerificationCode();
  const t = now();
  const user: StoredUser = {
    id: nextUserId++,
    username: null,
    email,
    passwordHash: hashPassword(req.password),
    status: 'email_unverified',
    failedLoginAttempts: 0,
    lockedUntil: null,
    emailVerifiedAt: null,
    verificationCode: code,
    verificationCodeExpiresAt: t + 15 * 60 * 1000,
    verificationCodeAttempts: 0,
    createdAt: t,
    updatedAt: t,
  };
  users.set(email, user);

  // Mock "send mail": log to console. Real backend would call MailSender.
  console.info(`[MAIL] to=${email} subject="Verify your email" body="Your code is ${code} (15 minutes)"`);

  return {
    ok: true,
    status: 200,
    body: { code: 200, message: 'OK', data: { user: toVO(user) }, traceId: traceId() },
  };
}

// ---------- endpoint: verify-email ----------

export async function verifyEmail(req: VerifyEmailRequest): Promise<RegisterResult> {
  const headers: Record<string, string> = {};
  const rl = rateLimited('verify-email', req.email ?? '');
  if (rl.limited) {
    headers['Retry-After'] = String(rl.retryAfterSec);
    return {
      ok: false,
      status: 429,
      body: { code: 429, message: 'Too many requests', data: null, traceId: traceId() },
      retryAfter: rl.retryAfterSec,
      headers,
    };
  }

  const emailErr = validateEmail(req.email);
  if (emailErr) {
    return {
      ok: false,
      status: 400,
      body: { code: 400, message: emailErr, data: null, traceId: traceId() },
    };
  }
  const codeErr = validateVerificationCode(req.verificationCode);
  if (codeErr) {
    return {
      ok: false,
      status: 400,
      body: { code: 400, message: codeErr, data: null, traceId: traceId() },
    };
  }

  const email = normalizeEmail(req.email);
  const user = findByEmail(email);

  // Byte-identical 401 for "not found" / "deleted" / "wrong code" — anti-enumeration.
  if (!user) {
    return { ok: false, status: 401, body: unauthorizedResponse() };
  }

  // locked → 423 (regardless of input)
  if (user.status === 'locked') {
    const remainingSec = user.lockedUntil ? Math.max(1, Math.ceil((user.lockedUntil - now()) / 1000)) : 1800;
    headers['Retry-After'] = String(remainingSec);
    return {
      ok: false,
      status: 423,
      body: { code: 423, message: 'Account locked', data: null, traceId: traceId() },
      retryAfter: remainingSec,
      headers,
    };
  }

  // deleted → 401 (anti-enumeration)
  if (user.status === 'deleted') {
    return { ok: false, status: 401, body: unauthorizedResponse() };
  }

  // email_unverified only — anything else (active) is a no-op idempotent 200.
  if (user.status !== 'email_unverified') {
    return {
      ok: true,
      status: 200,
      body: { code: 200, message: 'OK', data: { user: toVO(user) }, traceId: traceId() },
    };
  }

  // expired code → 410
  if (!user.verificationCode || !user.verificationCodeExpiresAt || user.verificationCodeExpiresAt <= now()) {
    return {
      ok: false,
      status: 410,
      body: { code: 410, message: 'Verification code expired', data: null, traceId: traceId() },
    };
  }

  const submitted = req.verificationCode.trim();
  if (submitted !== user.verificationCode) {
    user.verificationCodeAttempts += 1;
    user.updatedAt = now();
    if (user.verificationCodeAttempts >= 5) {
      user.status = 'locked';
      user.lockedUntil = now() + 30 * 60 * 1000;
      const remainingSec = Math.ceil((user.lockedUntil - now()) / 1000);
      headers['Retry-After'] = String(remainingSec);
      return {
        ok: false,
        status: 423,
        body: { code: 423, message: 'Account locked', data: null, traceId: traceId() },
        retryAfter: remainingSec,
        headers,
      };
    }
    return { ok: false, status: 401, body: unauthorizedResponse() };
  }

  // success — activate
  user.status = 'active';
  user.verificationCode = null;
  user.verificationCodeExpiresAt = null;
  user.verificationCodeAttempts = 0;
  user.emailVerifiedAt = now();
  user.updatedAt = now();

  return {
    ok: true,
    status: 200,
    body: { code: 200, message: 'OK', data: { user: toVO(user) }, traceId: traceId() },
  };
}

// ---------- endpoint: login ----------

export async function login(req: LoginRequest): Promise<RegisterResult & { accessToken?: string }> {
  const rl = rateLimited('login', req.email ?? '');
  if (rl.limited) {
    return {
      ok: false,
      status: 429,
      body: { code: 429, message: 'Too many requests', data: null, traceId: traceId() },
      retryAfter: rl.retryAfterSec,
      headers: { 'Retry-After': String(rl.retryAfterSec) },
    };
  }

  const emailErr = validateEmail(req.email);
  if (emailErr) {
    return {
      ok: false,
      status: 400,
      body: { code: 400, message: emailErr, data: null, traceId: traceId() },
    };
  }
  const pwErr = validatePasswordLogin(req.password);
  if (pwErr) {
    return {
      ok: false,
      status: 400,
      body: { code: 400, message: pwErr, data: null, traceId: traceId() },
    };
  }

  const email = normalizeEmail(req.email);
  const user = findByEmail(email);

  // deleted / not found → 401 (anti-enumeration)
  if (!user || user.status === 'deleted') {
    return { ok: false, status: 401, body: unauthorizedResponse() };
  }

  // locked + locked_until > now → 423
  if (user.status === 'locked' && user.lockedUntil && user.lockedUntil > now()) {
    const remainingSec = Math.max(1, Math.ceil((user.lockedUntil - now()) / 1000));
    return {
      ok: false,
      status: 423,
      body: { code: 423, message: 'Account locked', data: null, traceId: traceId() },
      retryAfter: remainingSec,
      headers: { 'Retry-After': String(remainingSec) },
    };
  }

  // email_unverified → 403 (regardless of password correctness — per spec §4.3)
  if (user.status === 'email_unverified') {
    return {
      ok: false,
      status: 403,
      body: { code: 403, message: 'Email not verified', data: null, traceId: traceId() },
    };
  }

  // Lazy unlock: locked but locked_until <= now → unlock before evaluating password.
  if (user.status === 'locked' && (!user.lockedUntil || user.lockedUntil <= now())) {
    user.status = 'active';
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    user.updatedAt = now();
  }

  // Wrong password → 401 (or 423 on 5th attempt). Increment failed_login_attempts atomically.
  // Per spec §R3: 5th wrong password MUST return 423 with Retry-After + 'Account locked'.
  if (!verifyPassword(req.password, user.passwordHash)) {
    if (user.status === 'active') {
      user.failedLoginAttempts += 1;
      if (user.failedLoginAttempts >= 5) {
        user.status = 'locked';
        user.lockedUntil = now() + 30 * 60 * 1000;
        user.updatedAt = now();
        const remainingSec = Math.max(1, Math.ceil((user.lockedUntil - now()) / 1000));
        return {
          ok: false,
          status: 423,
          body: { code: 423, message: 'Account locked', data: null, traceId: traceId() },
          retryAfter: remainingSec,
          headers: { 'Retry-After': String(remainingSec) },
        };
      }
    }
    user.updatedAt = now();
    return { ok: false, status: 401, body: unauthorizedResponse() };
  }

  // Success — issue mock JWT and persist.
  user.failedLoginAttempts = 0;
  user.lockedUntil = null;
  user.updatedAt = now();

  const accessToken = `mock-jwt-${user.id}-${Date.now()}`;

  return {
    ok: true,
    status: 200,
    body: { code: 200, message: 'OK', data: { user: toVO(user) }, traceId: traceId() },
    accessToken,
    headers: {
      'Set-Cookie': `accessToken=${accessToken}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=900`,
    },
  };
}

// ---------- session helpers (used by AuthProvider for client-side persistence) ----------

export async function me(accessToken: string | null): Promise<UserVO | null> {
  if (!accessToken) return null;
  const m = /^mock-jwt-(\d+)-/.exec(accessToken);
  if (!m) return null;
  const userId = Number(m[1]);
  for (const u of users.values()) {
    if (u.id === userId && u.status !== 'deleted') return toVO(u);
  }
  return null;
}

// ─── dev/test-only helper ──────────────────────────────────────────────────
// Clears all in-memory state (users + rate-limit buckets + nextUserId counter).
// Exposed for smoke tests / unit tests. Has no effect in production builds
// because real backend replaces this entire module.
export function __resetForTesting(): void {
  users.clear();
  ipBuckets.clear();
  emailBuckets.clear();
  nextUserId = 1000;
}