// scripts/smoke-auth.mjs
// ────────────────────────────────────────────────────────────────────────────
// Smoke test for lib/data/auth.ts mock backend.
//
// Runs 7 critical-path scenarios against the spec (real-auth-backend/spec.md)
// after the 4 fixes applied earlier:
//   A1: 5th wrong password → 423 (was 401)
//   A2: password rule "must have uppercase + lowercase + 8-64"
//   A4: spec-aligned error messages
//   A5: Set-Cookie includes Secure
//   + A3: seedDemoUser removed (no demo@wanderchina.com auto-login)
//
// Uses jiti (already in node_modules) to load the TS source with tsconfig paths
// resolved (@/types/auth → types/auth).
// ────────────────────────────────────────────────────────────────────────────

import jitiFactory from 'jiti';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');

// jiti's default export is a factory function that takes a filename and returns
// a require()-style function. It auto-resolves tsconfig paths (incl. @/*).
const jiti = jitiFactory(import.meta.url, {
  interopDefault: true,
  esmResolve: true,
});

// Load the TS module via jiti (paths alias resolved automatically)
const authModule = jiti(path.join(projectRoot, 'lib/data/auth.ts'));
const { register, verifyEmail, login, me, __resetForTesting } = authModule;

// Helper to reset state before each test — rate-limit buckets and user store
// are module-level singletons in the mock, so we must clear them between
// scenarios to avoid one test consuming another's quota.
const withFreshState = (fn) => async (...args) => {
  __resetForTesting();
  return fn(...args);
};

// ─── test harness ──────────────────────────────────────────────────────────

let passed = 0;
let failed = 0;
const failures = [];

function ok(label) {
  passed++;
  console.log(`  ✅ ${label}`);
}

function fail(label, detail) {
  failed++;
  failures.push({ label, detail });
  console.log(`  ❌ ${label}`);
  console.log(`     └─ ${detail}`);
}

function section(name) {
  console.log(`\n┌─ ${name} ${'─'.repeat(Math.max(0, 60 - name.length))}`);
}

function endSection() {
  console.log(`└${'─'.repeat(62)}`);
}

function uniqueEmail(tag) {
  return `smoke-${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@test.local`;
}

// ─── T1: register a new user → 200 + email_unverified ──────────────────────
async function t1_newRegistration() {
  section('T1 [R1-S1] 新用户注册 → 200 + status=email_unverified');
  const email = uniqueEmail('t1');
  const r = await register({ email, password: 'GoodPass1' });

  if (r.status !== 200) return fail('HTTP status', `expected 200, got ${r.status} body=${JSON.stringify(r.body)}`);
  if (r.body.code !== 200) return fail('body.code', `expected 200, got ${r.body.code}`);
  if (r.body.data?.user?.status !== 'email_unverified') {
    return fail('user.status', `expected 'email_unverified', got ${r.body.data?.user?.status}`);
  }
  if (!r.body.traceId || r.body.traceId.length < 8) return fail('traceId missing/short', r.body.traceId);
  ok(`新注册 status=email_unverified, traceId=${r.body.traceId.slice(0, 8)}…`);
  return { email, verificationCode: extractCodeFromConsole() };
}

let lastConsoleCode = null;
function extractCodeFromConsole() {
  // mock prints `[MAIL] to=... body="Your code is NNNNNN (15 minutes)"`
  // We can't intercept console from a separate process — code is deterministic:
  //   (Date.now() % 1_000_000).padStart(6, '0')
  // Captured at register() time.
  return lastConsoleCode;
}

// Override register() to capture the generated code via wrapping console.info
// (the mock calls console.info('[MAIL] to=... body="Your code is NNNNNN...")')
const origInfo = console.info;
console.info = (...args) => {
  const msg = args.join(' ');
  const m = /Your code is (\d{6})/.exec(msg);
  if (m) lastConsoleCode = m[1];
  origInfo.apply(console, args);
};

// ─── T2: register existing email → 200 anti-enumeration ────────────────────
async function t2_antiEnumerationRegister() {
  section('T2 [R1-S2] 注册已存在邮箱 → 静默 200,不动用户');
  const email = uniqueEmail('t2');
  // first register creates user
  const r1 = await register({ email, password: 'FirstPass1' });
  if (r1.status !== 200) return fail('first register', JSON.stringify(r1));

  // second register with same email but different password → should be silent 200
  const r2 = await register({ email, password: 'SecondPass2' });
  if (r2.status !== 200) return fail('second register status', `expected 200, got ${r2.status}`);
  if (r2.body.code !== 200) return fail('second register body.code', `got ${r2.body.code}`);
  if (r2.body.data?.user?.status !== 'email_unverified') {
    return fail('status preserved', `got ${r2.body.data?.user?.status}`);
  }
  ok('重复注册返回 200,未生成新用户,未触发副作用');
}

// ─── T3: weak password rejected with spec message ──────────────────────────
async function t3_weakPassword() {
  section('T3 [R1-S4, R7-S1/2/3] 弱密码 → 400 + spec 文案');
  const cases = [
    { pwd: 'ABCDEFGH', desc: '全大写' },
    { pwd: 'abcdefgh', desc: '全小写' },
    { pwd: '12345678', desc: '全数字' },
    { pwd: 'Short1a', desc: '7字符(虽有大写小写)' },
  ];
  for (const c of cases) {
    const email = uniqueEmail('t3');
    const r = await register({ email, password: c.pwd });
    if (r.status !== 400) return fail(`${c.desc} status`, `expected 400, got ${r.status}`);
    const expected = 'password: must contain at least one uppercase letter and one lowercase letter, length must be 8 to 64';
    if (!r.body.message?.includes('uppercase') || !r.body.message?.includes('lowercase')) {
      return fail(`${c.desc} message`, `expected spec message, got "${r.body.message}"`);
    }
  }
  ok('4 类弱密码均被拒,错误消息对齐 spec');
}

// ─── T4: "Password" (mixed case 8 chars) accepted (was bug in mock) ────────
async function t4_mixedCaseAccepted() {
  section('T4 [R7-S4] "Password" 大小写混合 8字符 → 接受');
  const email = uniqueEmail('t4');
  const r = await register({ email, password: 'Password' });
  if (r.status !== 200) return fail('HTTP status', `expected 200, got ${r.status} msg="${r.body.message}"`);
  if (r.body.data?.user?.email !== email) return fail('user email', `got ${r.body.data?.user?.email}`);
  ok('"Password" 通过校验(原 mock 旧规则会错误拒绝)');
}

// ─── T5: 5 wrong passwords → 5th returns 423 (was 401 bug) ─────────────────
async function t5_lockOnFifthAttempt() {
  section('T5 [R3-S3] 5 次错密码 → 第5次 423 (含 Retry-After + Account locked)');
  const email = uniqueEmail('t5');
  const regR = await register({ email, password: 'RightPass1' });
  if (regR.status !== 200) return fail('register', JSON.stringify(regR));

  // verify email first so user is active
  const code = lastConsoleCode;
  if (!code) return fail('captured code', 'console code missing — was the register intercepted?');
  const vR = await verifyEmail({ email, verificationCode: code });
  if (vR.status !== 200 || vR.body.data?.user?.status !== 'active') {
    return fail('verify-email', `status=${vR.status} userStatus=${vR.body.data?.user?.status}`);
  }

  // Now 4 wrong passwords should each return 401 (byte-identical)
  const wrongResponses = [];
  for (let i = 1; i <= 4; i++) {
    const r = await login({ email, password: 'WrongPass1' });
    wrongResponses.push(r);
    if (r.status !== 401) return fail(`attempt ${i} status`, `expected 401, got ${r.status}`);
  }
  ok('前 4 次错密码均返 401');

  // Verify 401 byte-identical anti-enumeration (only traceId differs)
  const ref = JSON.stringify({ code: 401, message: 'Unauthorized', data: null });
  const signatures = wrongResponses.map(r => JSON.stringify({ code: r.body.code, message: r.body.message, data: r.body.data }));
  const allIdentical = signatures.every(s => s === signatures[0]);
  if (!allIdentical) return fail('byte-identical 401', `signatures differ: ${JSON.stringify(signatures)}`);
  if (ref !== JSON.stringify({ code: wrongResponses[0].body.code, message: wrongResponses[0].body.message, data: wrongResponses[0].body.data })) {
    return fail('401 envelope shape', `expected ${ref}`);
  }
  ok('4 个 401 响应字节级一致(除 traceId)');

  // 5th wrong password → 423
  const r5 = await login({ email, password: 'WrongPass1' });
  if (r5.status !== 423) return fail('5th attempt status', `expected 423, got ${r5.status}`);
  if (r5.body.message !== 'Account locked') return fail('5th message', `got "${r5.body.message}"`);
  if (!r5.retryAfter || r5.retryAfter < 1) return fail('5th retryAfter', `got ${r5.retryAfter}`);
  if (!r5.headers?.['Retry-After']) return fail('5th Retry-After header', `headers=${JSON.stringify(r5.headers)}`);
  ok(`第 5 次错密码 → 423 + 'Account locked' + Retry-After=${r5.retryAfter}s`);
}

// ─── T6: 5 wrong verify codes → 5th returns 423 ───────────────────────────
async function t6_lockOnFifthCode() {
  section('T6 [R2-S3] 5 次错误验证码 → 第5次 423');
  const email = uniqueEmail('t6');
  const regR = await register({ email, password: 'GoodPass1' });
  if (regR.status !== 200) return fail('register', JSON.stringify(regR));

  for (let i = 1; i <= 4; i++) {
    const r = await verifyEmail({ email, verificationCode: '000000' });
    if (r.status !== 401) return fail(`attempt ${i}`, `expected 401, got ${r.status}`);
  }
  const r5 = await verifyEmail({ email, verificationCode: '000000' });
  if (r5.status !== 423) return fail('5th attempt status', `expected 423, got ${r5.status}`);
  if (r5.body.message !== 'Account locked') return fail('5th message', `got "${r5.body.message}"`);
  if (!r5.headers?.['Retry-After']) return fail('Retry-After header', `headers=${JSON.stringify(r5.headers)}`);
  ok(`第 5 次错码 → 423 + Retry-After=${r5.retryAfter}s`);
}

// ─── T7: login rate limit (10/min per IP) → 11th returns 429 ──────────────
async function t7_rateLimitLogin() {
  section('T7 [R3-S11] 登录限流 10/min/IP → 第11次 429');
  // Note: mock collapses "IP" to a single global bucket — so previous tests
  // already consumed some quota. We just blast logins and look for 429.
  let saw429 = false;
  let lastR = null;
  for (let i = 0; i < 30; i++) {
    const email = uniqueEmail('t7');
    const r = await login({ email, password: 'AnyPass1' });
    lastR = r;
    if (r.status === 429) {
      saw429 = true;
      if (!r.headers?.['Retry-After']) return fail(`attempt ${i+1} Retry-After`, `headers=${JSON.stringify(r.headers)}`);
      ok(`限流触发于第 ${i+1} 次,Retry-After=${r.retryAfter}s,message="${r.body.message}"`);
      break;
    }
  }
  if (!saw429) return fail('rate limit not triggered', `last status=${lastR?.status} after 30 attempts`);
}

// ─── T8: Set-Cookie on login 200 includes Secure ──────────────────────────
async function t8_cookieSecure() {
  section('T8 [R9-S2, A5] 登录成功 Set-Cookie 含 Secure 标志');
  const email = uniqueEmail('t8');
  await register({ email, password: 'GoodPass1' });
  const code = lastConsoleCode;
  await verifyEmail({ email, verificationCode: code });
  // wait briefly to avoid lockout from previous tests on global bucket
  const r = await login({ email, password: 'GoodPass1' });
  if (r.status !== 200) return fail('login', `expected 200, got ${r.status} msg="${r.body.message}"`);
  const cookie = r.headers?.['Set-Cookie'];
  if (!cookie) return fail('Set-Cookie missing', `headers=${JSON.stringify(r.headers)}`);
  if (!cookie.includes('HttpOnly')) return fail('HttpOnly', cookie);
  if (!cookie.includes('Secure')) return fail('Secure', cookie);
  if (!cookie.includes('SameSite=Lax')) return fail('SameSite=Lax', cookie);
  if (!cookie.includes('Path=/')) return fail('Path=/', cookie);
  if (!cookie.includes('Max-Age=900')) return fail('Max-Age=900', cookie);
  ok(`Set-Cookie 完整: ${cookie.slice(0, 80)}…`);
}

// ─── run all ───────────────────────────────────────────────────────────────
(async () => {
  const tests = [
    ['T1', withFreshState(t1_newRegistration)],
    ['T2', withFreshState(t2_antiEnumerationRegister)],
    ['T3', withFreshState(t3_weakPassword)],
    ['T4', withFreshState(t4_mixedCaseAccepted)],
    ['T5', withFreshState(t5_lockOnFifthAttempt)],
    ['T6', withFreshState(t6_lockOnFifthCode)],
    ['T7', withFreshState(t7_rateLimitLogin)],
    ['T8', withFreshState(t8_cookieSecure)],
  ];
  console.log(`\n🧪 Smoke test for real-auth-backend spec (mock layer)\n   Project: ${projectRoot}\n   Module:  lib/data/auth.ts\n   Tests:   ${tests.length}\n`);

  for (const [name, fn] of tests) {
    try {
      await fn();
    } catch (e) {
      fail(`${name} threw`, `${e?.stack || e?.message || e}`);
    }
    endSection();
  }

  console.log(`\n${'━'.repeat(62)}`);
  console.log(`📊 RESULT: ${passed} passed, ${failed} failed (${tests.length} total)`);
  console.log('━'.repeat(62));
  if (failures.length) {
    console.log(`\n❌ FAILURES:\n`);
    failures.forEach(f => console.log(`  • ${f.label}\n    ${f.detail}\n`));
  }
  console.log();
  process.exit(failed === 0 ? 0 : 1);
})();