# wanderchina-backend

Spring Boot 3.2 authentication backend for the WanderChina web app.

Implements the `real-auth-backend` OpenSpec change (see
`openspec/changes/real-auth-backend/`).

---

## Quick start (local dev)

```bash
# 1. Start Postgres + Redis
docker compose up -d postgres redis

# 2. Run backend (dev profile auto-seeds demo@wanderchina.com / Demo1234!)
SPRING_PROFILES_ACTIVE=dev mvn spring-boot:run

# 3. Health-check
curl -s http://localhost:8080/actuator/health
# → {"status":"UP"}
```

## Endpoints

| Method | Path                     | Purpose                              |
|--------|--------------------------|--------------------------------------|
| POST   | `/api/auth/register`     | Email + password registration        |
| POST   | `/api/auth/verify-email` | Activate account with emailed code   |
| POST   | `/api/auth/login`        | Issue JWT cookie (httpOnly, 15min)   |
| GET    | `/api/auth/me`           | Return current user from cookie      |
| GET    | `/actuator/health`       | Liveness / readiness probe           |
| GET    | `/actuator/prometheus`   | Prometheus scrape target             |

All `/api/auth/*` responses use the unified envelope:

```json
{
  "code": 200,
  "message": "OK",
  "data": { "user": { /* 6 fields, see UserVO */ } },
  "traceId": "550e8400-e29b-41d4-a716-446655440000"
}
```

## Configuration

Bound via `app.*` in `application.yml`, overrideable by env:

| Env var          | Maps to                  | Notes                          |
|------------------|--------------------------|--------------------------------|
| `JWT_SECRET`     | `app.jwt.secret`         | ≥ 32 bytes (256 bits). MUST be set in prod. |
| `COOKIE_SECURE`  | `app.jwt.cookie.secure`  | `true` in prod (HTTPS)         |
| `AWS_REGION`     | AWS SDK                  | required in `prod` profile     |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | AWS SDK | prod only |
| `SPRING_DATASOURCE_URL` / `_USERNAME` / `_PASSWORD` | Postgres | any profile |
| `APP_MAIL_SMTP_HOST` | `app.mail.smtp.host` | staging only; default `smtp.sendgrid.net` |
| `APP_MAIL_SMTP_PORT` | `app.mail.smtp.port` | staging only; default `587` |
| `APP_MAIL_SMTP_USERNAME` | `app.mail.smtp.username` | staging only; **required** — startup fails if blank |
| `APP_MAIL_SMTP_PASSWORD` | `app.mail.smtp.password` | staging only; **required** — startup fails if blank |
| `APP_MAIL_SMTP_START_TLS` | `app.mail.smtp.start-tls` | staging only; default `true` |

## Profiles

- **`dev`** — console mail, demo seeder, debug logging, `COOKIE_SECURE=false`
- **`staging`** — SMTP mail, no seeder, info logging; fails fast if `APP_MAIL_SMTP_USERNAME`/`PASSWORD` missing
- **`prod`** — SES mail, no seeder, warn+ logging, `COOKIE_SECURE=true`

## Staging 真邮件验证与运维

本地验证 staging 邮件投递（无需真实 SMTP 凭据）：

```bash
# 1. 起 Mailpit（本地 SMTP sink，SMTP :1025 / Web UI :8025）
docker compose --profile mail up -d mailpit

# 2. 以 staging profile + 指向 Mailpit 的凭据启动后端
SPRING_PROFILES_ACTIVE=staging \
APP_MAIL_SMTP_HOST=localhost APP_MAIL_SMTP_PORT=1025 \
APP_MAIL_SMTP_USERNAME=test APP_MAIL_SMTP_PASSWORD=test \
APP_MAIL_SMTP_START_TLS=false \
mvn spring-boot:run

# 3. 注册后在 http://localhost:8025 查看邮件，取出 6 位验证码完成 verify-email
```

运维提示：

- **凭据轮换**：在部署层替换 `APP_MAIL_SMTP_USERNAME` / `APP_MAIL_SMTP_PASSWORD` 并重启实例即可，无需改代码。
- **凭据吊销**：撤销供应商侧 API key 后重启；过渡期注册仍返回 200（best-effort），但邮件发不出，需监控 `MAIL_FINAL_FAILURE` 日志。
- **供应商速率限制**：best-effort 语义下用户可能"注册成功但收不到码"，请监控 `MAIL_FINAL_FAILURE` 与供应商额度告警。
- **回滚**：代码已合并未部署 → revert 本改动；已部署且 fail-fast 启动失败 → 补齐 env 重启，或临时切回 `dev` profile（console 邮件）应急，无数据库回滚。

## Project layout

```
src/main/java/com/wanderchina/auth/
├── AuthApplication.java
├── bootstrap/        DemoUserSeeder (@Profile("dev"))
├── domain/           User entity + UserRepository + UserStatus enum
├── dto/              ApiResult + 5 records (Register/Verify/Login/User/Auth)
├── exception/        5 typed exceptions + GlobalExceptionHandler
├── observability/    TraceIdFilter + JacksonConfig + MetricsConfig
├── ratelimit/        (resources/sliding_window.lua) — see service/RateLimitService
├── security/         JwtTokenProvider + AuthCookieWriter + CookieAuthFilter + SecurityConfig
├── service/          AuthService + MailSender(3 impls) + MailService + RateLimitService
├── validation/       PasswordComplexity annotation + validator
└── web/              AuthController + MeController
```

## Migration management

Flyway is the source of truth for schema. Migrations live in
`src/main/resources/db/migration/` and run on app startup. Do not edit
applied migrations; add a new V<n>__*.sql instead.

## Observability

Every request gets a `traceId` (UUID v4, or honored from `X-Trace-Id`
request header). It's plumbed to:

- SLF4J MDC → log lines are prefixed with `[traceId]`
- Response header `X-Trace-Id` → clients can quote it to support
- Returned in every `ApiResult` body → front-end displays on 5xx

## Security notes

- JWT HS256 with 256-bit secret; clock-skew tolerance ±30s
- BCrypt cost=12
- All rate-limit buckets fall back to DB when Redis is down (fail-open)
- Client IP only honors `X-Forwarded-For` from trusted CIDRs (default: RFC1918)