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

## Profiles

- **`dev`** — console mail, demo seeder, debug logging, `COOKIE_SECURE=false`
- **`staging`** — SMTP mail, no seeder, info logging
- **`prod`** — SES mail, no seeder, warn+ logging, `COOKIE_SECURE=true`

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