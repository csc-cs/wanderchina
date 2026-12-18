# Spec: real-auth-backend-alignment 实现对齐

> **Capability**: real-auth-backend-alignment
> **Change**: real-auth-backend-alignment
> **Version**: 1.0.0
> **Last Updated**: 2026-08-25
> **Related**: proposal.md / design.md / tasks.md
> **上游**: [real-auth-backend](../../real-auth-backend/specs/real-auth-backend/spec.md) — 业务契约本 change 不动
> **下游**: 解锁 [auth-frontend-prod](../../auth-frontend-prod/specs/auth-frontend-prod/spec.md) e2e

---

## Purpose

本 change 是 [real-auth-backend](../../real-auth-backend/) 的**纯实现对齐 follow-up**。它不引入新业务规则、不修改 API 契约、不修改数据库 schema,**唯一目的是让现有 Java 源码通过 `mvn compile`,让 `mvn spring-boot:run` 能启动服务**。

**交付物**:
1. ✅ `mvn compile` 0 错误
2. ✅ Spring Boot dev profile 启动成功
3. ✅ `/api/auth/me` 返 401(字节级一致)
4. ✅ 解除前端 `auth-frontend-prod` e2e 阻塞

**Out of Scope**:
- API 契约(URL / Request / Response / 状态码 / headers)继承自 [real-auth-backend spec](../../real-auth-backend/specs/real-auth-backend/spec.md),一字不改
- 单元 / 集成 / 契约测试(后续 `real-auth-backend-tests` change)
- MailSender 实现(已有 ConsoleMailSender,验证邮件打印即可)
- JWT 签发验证(若 JwtTokenProvider / AuthCookieWriter 类有 bug,本 change 不修)
- K8s / prod profile 配置(仅 dev profile 启动验证)

---

## ADDED Requirements

### Requirement: Java Compilation Succeeds

The Java source tree at `backend/src/main/java/com/wanderchina/auth/` SHALL compile without errors using `mvn -B -e -ntp compile` on Java 17 with Maven 3.9.x.

#### Scenario: mvn compile on empty local repo

- **WHEN** developer runs `mvn -B -e -ntp -DskipTests compile` from `backend/`
- **THEN** build completes with `BUILD SUCCESS`
- **AND** zero compile errors are reported for any file under `src/main/java/com/wanderchina/auth/`

#### Scenario: No new business-code warnings

- **WHEN** build completes
- **THEN** no warnings are emitted for any file under `src/main/java/com/wanderchina/auth/`
- **AND** third-party library warnings (Spring / Hibernate / Jackson) MAY appear but are not introduced by this change

### Requirement: Exception Constructors Accept Correlation Trace ID

The four custom auth exceptions SHALL each provide a constructor that accepts a trace identifier for log correlation at call sites, while remaining compatible with `GlobalExceptionHandler` reading traceId from MDC.

#### Scenario: AccountLockedException with traceId

- **WHEN** `AuthService` throws `new AccountLockedException(traceId, 1800L)` where traceId is a non-null String and 1800L is the retry-after seconds
- **THEN** the exception is constructed successfully
- **AND** `getRetryAfterSec()` returns 1800 (cast/rounded to int)
- **AND** the traceId is NOT stored on the exception (handler reads it from MDC at serialization time)

#### Scenario: RateLimitedException with scope and ms

- **WHEN** `AuthService` throws `new RateLimitedException("ip", 30_000L)` where 30_000L is ms-until-reset
- **THEN** the exception is constructed successfully
- **AND** `getRetryAfterSec()` returns 30 (ceil of 30000 / 1000)
- **AND** the scope label is NOT stored (handler emits only the seconds count)

#### Scenario: EmailNotVerifiedException with traceId

- **WHEN** `AuthService` throws `new EmailNotVerifiedException(traceId)`
- **THEN** the exception is constructed with message `"Email not verified"`
- **AND** traceId is accepted but NOT stored

#### Scenario: VerificationCodeExpiredException with traceId

- **WHEN** `AuthService` throws `new VerificationCodeExpiredException(traceId)`
- **THEN** the exception is constructed with message `"Verification code expired"`
- **AND** traceId is accepted but NOT stored

### Requirement: AuthData Static Factory

The `AuthData` record SHALL provide a static factory `of(user, traceId)` that constructs a new `AuthData` from a `UserVO`, accepting but discarding a traceId parameter for log correlation at call sites.

#### Scenario: AuthData.of builds record

- **WHEN** `AuthService` calls `AuthData.of(userVO, traceId)`
- **THEN** a new `AuthData(userVO)` is returned
- **AND** `authData.user()` equals `userVO`
- **AND** traceId is NOT stored on the record

### Requirement: AuthService Compiles With Correct Imports

`AuthService.java` SHALL compile after removing the three invalid imports pointing to the non-existent `com.wanderchina.auth.ratelimit` package; `BucketType`, `RateLimitResult`, and `RateLimitService` SHALL be resolved from the same `com.wanderchina.auth.service` package.

#### Scenario: Same-package resolution

- **WHEN** `AuthService.java` references `BucketType.IP`, `rateLimit.check(...)`, or constructs a `RateLimitResult`
- **THEN** the Java compiler resolves them from `com.wanderchina.auth.service` (no import statement required)
- **AND** no `cannot find symbol` errors are emitted

### Requirement: RateLimitService Catches Redis Failures Via Parent Class

`RateLimitService.check(...)` SHALL catch `org.springframework.dao.DataAccessException` (which transitively covers `RedisConnectionFailureException`) in a single catch clause, replacing the previous invalid multi-catch form.

#### Scenario: Redis connection failure caught

- **WHEN** the underlying `StringRedisTemplate.execute(...)` throws `RedisConnectionFailureException`
- **THEN** the exception is caught by `catch (DataAccessException ex)`
- **AND** the degraded DB fallback path executes
- **AND** behavior is identical to the prior `multi-catch` intent

#### Scenario: Other Spring Data exceptions caught

- **WHEN** `redis.execute(...)` throws any other `DataAccessException` subclass (e.g. `RedisSystemException`, `InvalidDataAccessApiUsageException`)
- **THEN** the same fallback path executes

### Requirement: Dockerfile Builder Has Maven Available

The `backend/Dockerfile` builder stage SHALL use a base image that contains Maven 3.9.x pre-installed, so the `RUN mvn ...` commands inside the stage do not fail with `mvn: not found`.

#### Scenario: docker build succeeds

- **WHEN** `docker build -t wanderchina-backend backend/` is executed
- **THEN** the builder stage successfully runs `mvn dependency:go-offline` and `mvn package`
- **AND** the final stage receives `target/*.jar` from the builder

### Requirement: AuthService Constructor Autowire

`AuthService` SHALL be Spring-instantiable via constructor injection. The class declares two constructors (a 5-arg production constructor and a 6-arg test-only constructor accepting `Clock`); Spring SHALL unambiguously pick the production constructor when bootstrapping the application context.

#### Scenario: Production constructor chosen by Spring

- **WHEN** Spring instantiates `AuthService` during application context refresh
- **THEN** the 5-arg public constructor is invoked (not the 6-arg package-private one)
- **AND** `Clock.system()` is supplied as the default clock
- **AND** no `BeanInstantiationException` / `NoSuchMethodException: <init>()` is raised

#### Scenario: 6-arg constructor remains available for tests

- **WHEN** a unit test instantiates `AuthService` directly with `new AuthService(..., fixedClock)`
- **THEN** the 6-arg constructor is invoked (still package-private / public-in-same-package)
- **AND** the production 5-arg `@Autowired` annotation does not prevent manual construction

### Requirement: UserRepository Pessimistic-Lock Query

`UserRepository.findByEmailForUpdate(email)` SHALL acquire a row-level pessimistic write lock on the matching `users` row, used by `AuthService` to serialize concurrent state-machine transitions. The method SHALL be backed by an explicit JPQL `@Query` (not a derived query) so that the method-name parser does not interpret `ForUpdate` as a property of `String`.

#### Scenario: Spring Data accepts the method

- **WHEN** Spring Data scans `UserRepository` during application context refresh
- **THEN** the `@Query` annotation is recognized as the method's query source
- **AND** no `PropertyReferenceException: No property 'forUpdate' found for type 'String'` is raised

#### Scenario: Query returns the user (case-insensitive)

- **WHEN** the application calls `findByEmailForUpdate("Foo@Bar.com")` against a database row with `email = "foo@bar.com"`
- **THEN** the matching `User` is returned
- **AND** the `SELECT ... FOR UPDATE` SQL lock is held for the duration of the surrounding `@Transactional` boundary

#### Scenario: Pessimistic lock annotation honored

- **WHEN** `AuthService.verifyEmail` / `login` runs in a transaction and calls `findByEmailForUpdate(email)`
- **THEN** Hibernate emits `SELECT ... FOR UPDATE` (visible in pg_stat_activity if observed concurrently)
- **AND** a second concurrent caller on the same email blocks until the first transaction commits

### Requirement: Auto-Register @ConfigurationProperties Beans

All `@ConfigurationProperties` classes in the `com.wanderchina.auth` package tree SHALL be automatically registered as Spring beans without per-class `@EnableConfigurationProperties(...)` declarations. The application SHALL scan for them via `@ConfigurationPropertiesScan` on the main class.

#### Scenario: MailProperties bean available

- **WHEN** Spring instantiates `ConsoleMailSender` (which depends on `MailProperties`)
- **THEN** `MailProperties` is auto-bound from `application.yml` under `app.mail.*`
- **AND** no `NoSuchBeanDefinitionException: MailProperties` is raised

#### Scenario: JwtProperties bean available

- **WHEN** Spring instantiates `AuthCookieWriter` / `JwtTokenProvider` (which depend on `JwtProperties`)
- **THEN** `JwtProperties` is auto-bound from `application.yml` under `app.jwt.*`
- **AND** no `NoSuchBeanDefinitionException: JwtProperties` is raised

#### Scenario: RateLimitProperties bean available

- **WHEN** Spring instantiates `RateLimitService` (which depends on `RateLimitProperties`)
- **THEN** `RateLimitProperties` is auto-bound
- **AND** no `NoSuchBeanDefinitionException: RateLimitProperties` is raised

### Requirement: Redis Lettuce Connection Pool Dependency Present

The backend `pom.xml` SHALL declare `org.apache.commons:commons-pool2` as a runtime dependency whenever `spring.data.redis.lettuce.pool.enabled` is `true` in any active profile. Without this, `LettucePoolingClientConfiguration` cannot load `GenericObjectPoolConfig` and the application context fails to start.

#### Scenario: Application context boots with Lettuce pool enabled

- **WHEN** Spring Boot starts with `application.yml` setting `spring.data.redis.lettuce.pool.enabled: true` (the dev / staging / prod default)
- **THEN** `commons-pool2` is on the classpath
- **AND** `LettuceConnectionConfiguration` constructs a pooling `LettuceConnectionFactory`
- **AND** no `ClassNotFoundException: org.apache.commons.pool2.impl.GenericObjectPoolConfig` is raised

#### Scenario: Dependency version managed by Spring Boot BOM

- **WHEN** the developer inspects `pom.xml`
- **THEN** the `commons-pool2` entry has no explicit `<version>` element
- **AND** the resolved version is governed by `spring-boot-starter-parent` (Spring Boot 3.2.5 → commons-pool2 2.12.0)

#### Scenario: Dependency declared at runtime scope (or unspecified)

- **WHEN** `mvn dependency:tree` is run
- **THEN** `commons-pool2` appears with scope `compile` (default — not `test`, not `provided`)
- **AND** the artifact is bundled inside the Spring Boot fat-jar `BOOT-INF/lib/`

### Requirement: UserStatus Enum Names Match DB CHECK Constraint

The `UserStatus` enum SHALL name its constants in lowercase (`active`, `locked`, `deleted`, `email_unverified`) so that `@Enumerated(EnumType.STRING)` writes values matching the `V1__create_users.sql` CHECK constraint (`CHECK (status IN ('active','locked','deleted','email_unverified'))`). The DB schema is the source of truth (per `real-auth-backend` spec §6.1); Java identifier naming convention (SCREAMING_SNAKE) yields to the contract.

#### Scenario: Enum constant names are lowercase

- **WHEN** `UserStatus.java` is inspected
- **THEN** it declares exactly four constants: `active`, `locked`, `deleted`, `email_unverified`
- **AND** none of `ACTIVE`, `LOCKED`, `DELETED`, `EMAIL_UNVERIFIED` appear as enum constants

#### Scenario: All Java references use lowercase enum constants

- **WHEN** `grep -r "UserStatus\.[A-Z]" backend/src/main/java` is run
- **THEN** zero results are returned

#### Scenario: Register persists lowercase status

- **WHEN** `AuthService.register` is called for a new email
- **THEN** Hibernate inserts `users.status = 'email_unverified'` (lowercase)
- **AND** the V1 `users_status_check` constraint accepts the row
- **AND** no `PSQLException: violates check constraint "users_status_check"` is raised

#### Scenario: Verify-email transitions to lowercase active

- **WHEN** `AuthService.verifyEmail` is called with the correct code
- **THEN** Hibernate updates `users.status = 'active'` (lowercase)
- **AND** the CHECK constraint accepts the transition `email_unverified → active`

#### Scenario: Lock transition persists lowercase locked

- **WHEN** `AuthService.login` / `verifyEmail` triggers the 5th-failed-attempt lock
- **THEN** Hibernate updates `users.status = 'locked'` (lowercase)
- **AND** the CHECK constraint accepts the transition

#### Scenario: API responses carry lowercase status

- **WHEN** `/api/auth/me` is called for an active user
- **THEN** the response `data.user.status` field equals `"active"` (lowercase), matching the DB column value 1:1

### Requirement: UnauthorizedException Constructor Arguments in Canonical Order

`MeController` SHALL call `new UnauthorizedException(traceId, context)` with arguments in the constructor's declared order — `traceId` first (UUID string from MDC), `context` second (human-readable mode label for internal logs only). The constructor signature is immutable; the call site MUST match it.

#### Scenario: /api/auth/me returns 401 with UUID traceId

- **WHEN** an anonymous request hits `GET /api/auth/me` (no JWT cookie)
- **THEN** `MeController` throws `UnauthorizedException(currentTraceId(), "no auth context")`
- **AND** the response body is byte-identical:
  ```json
  {"code":401,"message":"Unauthorized","data":null,"traceId":"<uuid>"}
  ```
- **AND** the `traceId` field is a UUID string, NOT the literal `"no auth context"` or `"malformed principal"`

#### Scenario: Malformed JWT principal handled correctly

- **WHEN** a JWT cookie is present but parses to a non-numeric principal
- **THEN** `MeController` throws `UnauthorizedException(currentTraceId(), "malformed principal")`
- **AND** the response `traceId` field is the UUID (not `"malformed principal"`)

#### Scenario: No compile-time detection (parameter type matches both)

- **WHEN** `mvn compile` runs
- **THEN** the swap does NOT cause a compile error (both `String` parameters — order is the bug)
- **AND** the fix requires only swapping arguments at the call site

### Requirement: Docker Compose Redis Env Vars Use Spring Boot 3.x Property Names

The `backend/docker-compose.yml` `backend` service SHALL declare Redis connection details using the Spring Boot 3.x property namespace `spring.data.redis.*`, exposed as env vars `SPRING_DATA_REDIS_HOST` and `SPRING_DATA_REDIS_PORT`. The legacy `SPRING_REDIS_*` namespace (Spring Boot 2.x) is NOT recognized in Spring Boot 3.x and SHALL NOT be used.

#### Scenario: Lettuce connects to the Redis container

- **WHEN** the backend container starts with `docker compose --profile backend up -d --build`
- **THEN** Spring binds `spring.data.redis.host=redis` and `spring.data.redis.port=6379` from environment variables
- **AND** `LettuceConnectionFactory` resolves the hostname `redis` via Docker's internal DNS
- **AND** no `RedisConnectionException: Unable to connect to localhost/<unresolved>:6379` is logged

#### Scenario: Redis health indicator reports UP

- **WHEN** Spring Boot Actuator aggregates component health
- **THEN** the `redis` health indicator reports `UP`
- **AND** `/actuator/health` returns HTTP 200 (not 503)
- **AND** `{"status":"UP"}` is the body (when auth allows details)

#### Scenario: Rate limiter and cache use Redis

- **WHEN** `RateLimitService.check(...)` runs against any bucket
- **THEN** `StringRedisTemplate` operations hit the `wanderchina-redis` container
- **AND** the per-IP and per-email counters persist across requests (and across container restarts if `appendonly yes` is set in docker-compose)

### Requirement: Prod Profile Cookie `Secure` Flag Defaults To True

The `prod` profile of `application.yml` SHALL override `app.jwt.cookie.secure` to default to `true` (overridable via `COOKIE_SECURE` env var). The base profile default of `false` (for dev) MUST NOT leak into production, where `Secure` is required by spec [§R9-S2](https://github.com/).

#### Scenario: Prod deployment with no env var sets Secure

- **WHEN** the backend starts with `SPRING_PROFILES_ACTIVE=prod` AND `COOKIE_SECURE` is unset
- **THEN** `JwtProperties.cookie.secure === true`
- **AND** the `Set-Cookie: accessToken=...` header emitted on login carries the `Secure` attribute
- **AND** browsers refuse to store the cookie on `http://` (defense-in-depth — even if a misconfigured proxy serves over HTTP, the cookie is never sent)

#### Scenario: Prod deployment with explicit env var override

- **WHEN** the backend starts with `SPRING_PROFILES_ACTIVE=prod` AND `COOKIE_SECURE=false` (e.g., a temporary staging test)
- **THEN** `JwtProperties.cookie.secure === false`
- **AND** the override is recorded in the deployment manifest / K8s Secret for audit

#### Scenario: Dev profile unaffected

- **WHEN** the backend starts with `SPRING_PROFILES_ACTIVE=dev` AND `COOKIE_SECURE` is unset
- **THEN** `JwtProperties.cookie.secure === false` (base profile default, used for http://localhost:3000 dev loop)
- **AND** the override in the prod profile does NOT leak

### Requirement: CORS Exposes `Retry-After` Header For Cross-Origin Reads

`SecurityConfig.corsConfigurationSource()` SHALL call `cfg.setExposedHeaders(List.of("Retry-After"))` so that browser JavaScript on cross-origin requests can read the `Retry-After` response header on `423` (account locked) and `429` (rate limited) responses. Without this, the CORS spec hides non-simple response headers from the fetch API, breaking the frontend's `res.retryAfter` countdown UI (per `auth-frontend-prod` [§R7 Retry-After Parsing](../../auth-frontend-prod/specs/auth-frontend-prod/spec.md)).

#### Scenario: 423 response exposes Retry-After to JS

- **WHEN** the backend responds `423 Locked` with `Retry-After: 1800` to a cross-origin request from `https://wanderchina.com`
- **THEN** the response carries `Access-Control-Expose-Headers: Retry-After`
- **AND** `fetch(...).headers.get('Retry-After')` returns `'1800'`
- **AND** `AuthApiResult.retryAfter` is populated with `1800` (per frontend spec)

#### Scenario: 429 response exposes Retry-After to JS

- **WHEN** the backend responds `429 Too Many Requests` with `Retry-After: 30` to a cross-origin request
- **THEN** the same `Access-Control-Expose-Headers` header is present
- **AND** `res.headers.get('Retry-After')` returns `'30'`

#### Scenario: Same-origin dev requests unaffected

- **WHEN** the backend is behind Next.js `rewrites()` (dev), browser sees same-origin
- **THEN** CORS headers are not consulted
- **AND** `Retry-After` is readable regardless of `setExposedHeaders`

---

## MODIFIED Requirements

无。本 change 不修改 [real-auth-backend spec](../../real-auth-backend/specs/real-auth-backend/spec.md) 中已锁定的任何 Requirement。

---

## REMOVED Requirements

无。

---

## 验证矩阵

| 验证项 | 命令 / 操作 | 通过标准 |
|---|---|---|
| Maven 编译 | `mvn -B -e -ntp -DskipTests compile` | `BUILD SUCCESS` |
| Dockerfile 构建 | `docker build -t wanderchina-backend backend/` | `Successfully tagged wanderchina-backend` |
| Spring Boot 启动 | `docker run --rm wanderchina-backend` (dev profile) | 日志出现 `Started AuthApplication in X.XXX seconds` |
| 401 字节级一致 | `curl -i http://localhost:8080/api/auth/me` | status 401, body `{"code":401,"message":"Unauthorized","data":null,"traceId":"<uuid>"}` |
| 注册 smoke | `curl -X POST /api/auth/register -d '{"email":"x@y.com","password":"ValidPass1"}'` | 200, console 出现 `[MAIL] to=x@y.com ...` |
| Flyway 迁移 | 检查 logs | `Successfully applied X migrations` |
| 前端 e2e | 浏览器跑 `register → verify-email → login` | Header 显示登录态 + httpOnly cookie |

---

**版本**: 1.0.0
**最后更新**: 2026-08-25
**关联**: proposal.md / design.md / tasks.md
**上游 spec**: [real-auth-backend/spec.md](../../real-auth-backend/specs/real-auth-backend/spec.md)
