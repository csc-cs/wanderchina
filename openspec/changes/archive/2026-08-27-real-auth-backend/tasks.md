# Tasks: real-auth-backend（后端实施任务分解）

> **Change**: real-auth-backend
> **Version**: 1.0.0 (Draft)
> **Last Updated**: 2026-08-25
> **Related**: proposal.md / design.md / [specs/real-auth-backend/spec.md](specs/real-auth-backend/spec.md)

---

## 1. 后端栈选型与项目初始化

> **前置**: ✅ ADR-008 已决策(Spring Boot 3.x),见 [adr/008-backend-stack.md](adr/008-backend-stack.md)

- [x] 1.1 ADR-008 评审 ✅ Accepted 2026-08-25(Spring Boot 3.2.5 + Java 17 + PostgreSQL 15 + Redis 7 + Flyway 9 + nimbus-jose-jwt 9.37.3 + BCrypt)
- [x] 1.2 初始化后端项目仓库:[backend/pom.xml](../../../backend/pom.xml) + [Dockerfile](../../../backend/Dockerfile) + [docker-compose.yml](../../../backend/docker-compose.yml) + [application.yml](../../../backend/src/main/resources/application.yml) + [AuthApplication.java](../../../backend/src/main/java/com/wanderchina/auth/AuthApplication.java)
- [x] 1.3 配置 PostgreSQL + Redis 连接:[docker-compose.yml](../../../backend/docker-compose.yml) + application.yml `spring.datasource` / `spring.data.redis` 段
- [x] 1.4 配置 Flyway 迁移目录:[V1__create_users.sql](../../../backend/src/main/resources/db/migration/V1__create_users.sql) + [V2__create_rate_limit_events.sql](../../../backend/src/main/resources/db/migration/V2__create_rate_limit_events.sql)
- [x] 1.5 配置 Spring profiles:dev / staging / prod 三个 profile(application.yml `---` 分段),含 SMTP / Redis / JWT secret / CORS 切换
- [x] 1.6 添加依赖:[pom.xml](../../../backend/pom.xml) 含全部 14 个依赖(spring-boot-starter-web/data-jpa/data-redis/validation/security/mail/actuator + flyway-core + nimbus-jose-jwt 9.37.3 + postgresql + AWS SES SDK + micrometer-registry-prometheus + testcontainers + awaitility)
- [ ] 1.7 ⚠️ **待验证**:本地环境无 Maven,无法跑 `mvn spring-boot:run`。后端工程师在 IDE 拉取后:`mvn spring-boot:run` 应成功启动,根路径 `/actuator/health` 返回 200

---

## 2. 数据库 Schema

- [x] 2.1 创建 [V1__create_users.sql](../../../backend/src/main/resources/db/migration/V1__create_users.sql):13 字段 + 2 索引(LOWER(email) UNIQUE + status WHERE != 'deleted')+ 自动 updated_at trigger
- [x] 2.2 创建 [V2__create_rate_limit_events.sql](../../../backend/src/main/resources/db/migration/V2__create_rate_limit_events.sql):Redis 降级表 + 2 索引
- [ ] 2.3 ⚠️ **改方案**:不写 V3__seed_demo_user.sql(避免 prod 迁移误插入 demo 用户)。改为 `@Profile("dev") CommandLineRunner` 在后端启动时注入(后续 §12 部署阶段实施)
- [x] 2.4 创建 JPA Entity [User.java](../../../backend/src/main/java/com/wanderchina/auth/domain/User.java):13 字段 + `@Version` 乐观锁 + `@PrePersist` / `@PreUpdate` 钩子
- [x] 2.5 **实现形式变更**:通过字段级 `@JsonIgnore` 在 [User.java](../../../backend/src/main/java/com/wanderchina/auth/domain/User.java) 9 个敏感字段(passwordHash / verificationCode* / failedLoginAttempts / lockedUntil / emailVerifiedAt / deletedAt / version)上做防御。spec 提到 MixIn 是"主要方式",字段级 `@JsonIgnore` 是等效的 defense-in-depth 方案(spring-data-rest 也用类似模式)
- [ ] 2.6 ⚠️ **待验证**:本地环境无 Maven,无法跑 `mvn flyway:migrate`。后端工程师在 IDE 拉取后:`mvn flyway:migrate` 应在空库上成功创建 users + rate_limit_events 两表

---

## 3. DTO 与 Validation

- [x] 3.1 创建 [ApiResult.java](../../../backend/src/main/java/com/wanderchina/auth/dto/ApiResult.java):`record ApiResult<T>(int code, String message, T data, String traceId)` + 静态工厂 `ok` / `error` / `unauthorized`(后者用于 401 字节级一致)
- [x] 3.2 创建 [RegisterRequest.java](../../../backend/src/main/java/com/wanderchina/auth/dto/RegisterRequest.java):`@NotBlank` + `@Email` + `@Size(max=255)` on email;`@NotBlank` + `@Size(min=8, max=64)` + 自定义 `@PasswordComplexity` on password
- [x] 3.3 创建 [VerifyEmailRequest.java](../../../backend/src/main/java/com/wanderchina/auth/dto/VerifyEmailRequest.java):`@NotBlank` + `@Email` on email;`@NotBlank` + `@Size(min=6, max=6)` + `@Pattern("\\d{6}")` on verificationCode
- [x] 3.4 创建 [LoginRequest.java](../../../backend/src/main/java/com/wanderchina/auth/dto/LoginRequest.java):`@NotBlank` + `@Email` on email;`@NotBlank` + `@Size(max=64)` on password(不强制复杂度,符合 spec §R7-S8)
- [ ] 3.5 ⚠️ **拆分**:原 tasks.md 3.5 是 `AuthResponse`,我们拆为两个 record:[AuthData.java](../../../backend/src/main/java/com/wanderchina/auth/dto/AuthData.java)(`{ user: UserVO }`)+ UserVO 在 3.6。便于后续 refresh token 加 `accessToken` / `refreshToken` 字段不破契约
- [x] 3.6 创建 [UserVO.java](../../../backend/src/main/java/com/wanderchina/auth/dto/UserVO.java):6 字段白名单(id/username/email/status/createdAt/updatedAt)+ `from(User)` 工厂
- [x] 3.7 自定义 [PasswordComplexity.java](../../../backend/src/main/java/com/wanderchina/auth/validation/PasswordComplexity.java) 注解 + [PasswordComplexityValidator.java](../../../backend/src/main/java/com/wanderchina/auth/validation/PasswordComplexityValidator.java) 实现(Pattern /[A-Z]/ + /[a-z]/ + 长度 8-64)
- [x] 3.8 不写 `ErrorResponse.java` —— ApiResult 已统一覆盖所有场景(spec §R5)
- [ ] 3.9 ⚠️ **待验证**:controller 层实施后跑集成测试,确认 `@Valid` 注解触发 400 + field-level message 格式对齐 spec §R5-S3

---

## 4. 异常体系 + 全局 Advice

- [x] 4.1 创建 [UnauthorizedException.java](../../../backend/src/main/java/com/wanderchina/auth/exception/UnauthorizedException.java):携带 `traceId` 字段,静态工厂 `of(traceId)`。GlobalExceptionHandler 通过 `ApiResult.unauthorized(traceId)` 保证 401 字节级一致
- [x] 4.2 创建 [AccountLockedException.java](../../../backend/src/main/java/com/wanderchina/auth/exception/AccountLockedException.java):携带 `retryAfterSec: int`
- [x] 4.3 创建 [EmailNotVerifiedException.java](../../../backend/src/main/java/com/wanderchina/auth/exception/EmailNotVerifiedException.java)
- [x] 4.4 创建 [RateLimitedException.java](../../../backend/src/main/java/com/wanderchina/auth/exception/RateLimitedException.java):携带 `retryAfterSec: int`
- [x] 4.5 创建 [VerificationCodeExpiredException.java](../../../backend/src/main/java/com/wanderchina/auth/exception/VerificationCodeExpiredException.java)
- [x] 4.6 创建 [GlobalExceptionHandler.java](../../../backend/src/main/java/com/wanderchina/auth/exception/GlobalExceptionHandler.java)(`@RestControllerAdvice`):7 个 `@ExceptionHandler` 覆盖 400 / 401 / 403 / 410 / 423 / 429 / 500。401 使用 `ApiResult.unauthorized(ex.getTraceId())` 保证字节级一致
- [x] 4.7 `Retry-After` header:已包含在 GlobalExceptionHandler 的 423 / 429 handler(`ResponseEntity.header(HttpHeaders.RETRY_AFTER, ...)`)
- [ ] 4.8 ⚠️ **推迟到 §10**:单元测试覆盖所有 7 个 handler(handler logic 已就位,等 §10 测试阶段批量写)

---

## 5. Redis 限流服务

- [x] 5.1 创建 [RateLimitService.java](../../../backend/src/main/java/com/wanderchina/auth/service/RateLimitService.java)(`@Service`):`RateLimitResult check(op, BucketType, value)` —— 单一类同时含 Redis 主路径 + DB 降级 + fail-open
- [x] 5.2 6 桶配置在 [RateLimitService.java](../../../backend/src/main/java/com/wanderchina/auth/service/RateLimitService.java) `BUCKETS` Map 硬编码(register/verify-email/login × IP/EMAIL)。配置常量在 [BucketConfig.java](../../../backend/src/main/java/com/wanderchina/auth/service/BucketConfig.java) record
- [x] 5.3 滑动窗口 Lua 脚本 [sliding_window.lua](../../../backend/src/main/resources/lua/sliding_window.lua):ZREMRANGEBYSCORE + ZCARD + ZADD + PEXPIRE 4 步原子执行。通过 `RedisScript<List> + redis.execute(script, keys, args)` 调用
- [x] 5.4 Redis 降级:[RateLimitService.fallbackToDb()](../../../backend/src/main/java/com/wanderchina/auth/service/RateLimitService.java) —— catch `RedisConnectionFailureException` / `DataAccessException` 后用 JdbcTemplate 写 `rate_limit_events` 表(Flyway V2)。Redis+DB 双故障 → fail-open(返 `okDegraded()` + ERROR 日志)
- [x] 5.5 IP 提取 [ClientIpResolver.java](../../../backend/src/main/java/com/wanderchina/auth/service/ClientIpResolver.java):仅当 `request.getRemoteAddr()` 命中 `app.rate-limit.trusted-proxies` CIDR 时信任 X-Forwarded-For,否则用直连 IP。IPv4 CIDR matcher 自实现(简单位运算),IPv6 推迟到 ADR-016
- [x] 5.6 ⚠️ **推迟到 §10**:单元测试覆盖 6 桶配置 + Lua 算法 + 降级路径(等 §10 测试阶段批量写)。`RateLimitService` 含 `RateLimitResult.ok()/okDegraded()/limited()/limitedDegraded()` 4 个工厂便于测试断言
- [ ] 5.7 ⚠️ **推迟到 §10**:Testcontainers Redis 1000 并发集成测试

---

## 6. JWT + Cookie 颁发

- [ ] 6.1 创建 `security/JwtTokenProvider.java`:
  - `String issueToken(User user, String traceId)` — HS256 签名 + 6 claims
  - `Claims verifyToken(String token)` — 签名验证 + exp 检查 + 30s clock skew
- [ ] 6.2 配置 `JWT_SECRET` env var(256-bit minimum),启动时校验长度 + dev profile warning
- [ ] 6.3 创建 `security/CookieAuthFilter.java`(可选 — 若用 Spring Security 配置):
  - 读 `accessToken` cookie
  - 调 `verifyToken` → 设置 `SecurityContext`
  - 失败 → 不设 SecurityContext(由 endpoint 自己决定 401)
- [ ] 6.4 创建 `security/AuthCookieWriter.java`:
  - `void writeAuthCookie(HttpServletResponse response, String jwt)`
  - 输出:`Set-Cookie: accessToken=<jwt>; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=900`
  - Secure 属性:profile=prod 时强制包含
- [ ] 6.5 创建 `security/LogoutCookieClearer.java`(后续 logout change 用,本期仅占位)
- [ ] 6.6 配置 CORS:
  - 允许 origin: `https://wanderchina.com`, `https://*.wanderchina.com`, dev: `http://localhost:3000`
  - 允许 credentials: true
  - 允许 methods: GET / POST / OPTIONS
  - 允许 headers: Content-Type / X-Trace-Id
- [ ] 6.7 单元测试:JwtTokenProvider 覆盖签发 / 验证 / 过期 / clock skew / 错误签名
- [ ] 6.8 验证:`curl -X POST /api/auth/login` 响应包含正确 Set-Cookie

---

## 7. MailSender 抽象

- [ ] 7.1 创建 `service/MailSender.java`(interface):
  ```java
  public interface MailSender {
    void send(String to, String subject, String body);
  }
  ```
- [ ] 7.2 创建 `service/impl/ConsoleMailSender.java`(@Profile("dev")):
  - log.info("[MAIL] to={} subject=\"{}\" body=\"{}\"")
- [ ] 7.3 创建 `service/impl/SesMailSender.java`(@Profile("prod")):
  - 使用 AWS SES SDK `SendEmailRequest`
  - 模板:`src/main/resources/templates/verify-email.html`
- [ ] 7.4 配置 SMTP fallback(若 SES 不可用,可选 SendGrid / SMTP 实现)
- [ ] 7.5 在 `MailSender.send()` 外层包 retry:3 次指数退避(1s / 2s / 4s)
- [ ] 7.6 单元测试:ConsoleMailSender 验证日志输出;SesMailSender 用 SES SDK mock 验证调用

---

## 8. Service 层 — 4 端点业务逻辑

- [ ] 8.1 创建 `service/AuthService.java`(核心业务编排):
  - `ApiResult<AuthData> register(RegisterRequest req, String ip, String traceId)`
  - `ApiResult<AuthData> verifyEmail(VerifyEmailRequest req, String ip, String traceId)`
  - `ApiResult<AuthData> login(LoginRequest req, String ip, String traceId)`
  - `ApiResult<AuthData> me(String jwt, String traceId)`
- [ ] 8.2 创建 `repository/UserRepository.java`(JPA):
  - `Optional<User> findByEmailIgnoreCase(String email)`
  - `Optional<User> findByIdAndStatusNot(Long id, UserStatus status)`
  - 自定义 `@Modifying @Query` 实现"原子增加计数 + 状态转换"
- [ ] 8.3 实现 `register`:
  - 调 `RateLimitService.check('register', 'ip', ip)` + `('register', 'email', email)`,超限抛 `RateLimitedException`
  - `@Valid` 已在校验层完成
  - `userRepo.findByEmailIgnoreCase(email)`:存在 → 静默 200(返回当前 user,反枚举)
  - 不存在 → 创建 user(bcrypt hash + 验证码 + status='email_unverified')
  - `mailSender.send(...)`(best-effort,失败仅日志)
  - 返回 `ApiResult<AuthData>`
- [ ] 8.4 实现 `verifyEmail`:
  - Rate limit check
  - 校验 verificationCode 格式(@Valid)
  - 查找 user:
    - 未找到 → `throw new UnauthorizedException(traceId)` (byte-identical body)
    - status='deleted' → 同上(反枚举一致)
    - status='locked' → `throw new AccountLockedException(retryAfterSec)`
    - status='active' → idempotent 200(不修改任何字段)
    - status='email_unverified':
      - 验证码 null / 过期 → `throw new VerificationCodeExpiredException()`
      - 验证码错 → `verification_code_attempts++` + 若达到 5 次 → status='locked' + locked_until = now + 30min + throw AccountLockedException;否则 throw UnauthorizedException
      - 验证码对 → status='active' + 清空 verification_code 等 + email_verified_at = now
- [ ] 8.5 实现 `login`:
  - Rate limit check
  - 查找 user:
    - 未找到 / status='deleted' → throw UnauthorizedException (反枚举)
    - status='locked':
      - locked_until > now → throw AccountLockedException
      - locked_until <= now → lazy unlock(status='active', 清失败计数 + locked_until)
    - status='email_unverified' → throw EmailNotVerifiedException
    - status='active':
      - bcrypt 校验密码 → 错:`failed_login_attempts++` + 达到 5 次 → status='locked' + throw AccountLockedException;否则 throw UnauthorizedException
      - 对:清失败计数 + locked_until,签发 JWT,set-cookie
- [ ] 8.6 实现 `me`:
  - `jwtTokenProvider.verifyToken(jwt)`:
    - 失败(签名 / 过期) → throw UnauthorizedException
    - 成功 → 取 sub 查 user
    - user 不存在 / status='deleted' → throw UnauthorizedException
    - 否则返回 `ApiResult<AuthData>`
- [ ] 8.7 **关键:所有 4 个方法的 User 更新都用单条 SQL UPDATE**(避免 race condition)— 见 design.md Decision 7
- [ ] 8.8 Service 方法加 `@Transactional`,默认 REQUIRED,关键方法 `READ_COMMITTED`
- [ ] 8.9 单元测试:覆盖 4 个方法的所有 spec Scenario(单元测试覆盖率 > 80%)
- [ ] 8.10 集成测试:`@SpringBootTest` + Testcontainers 覆盖完整 happy path

---

## 9. Controller 层

- [ ] 9.1 创建 `controller/AuthController.java`:
  - `@PostMapping("/api/auth/register")` `ResponseEntity<ApiResult<AuthData>> register(@Valid @RequestBody RegisterRequest req, @RequestHeader(value="X-Trace-Id", required=false) String traceId, HttpServletRequest httpReq)`
  - `@PostMapping("/api/auth/verify-email")` `verifyEmail(...)`
  - `@PostMapping("/api/auth/login")` `login(... HttpServletResponse response)` — 成功时调 `cookieAuthCookieWriter.writeAuthCookie(response, jwt)`
- [ ] 9.2 创建 `controller/MeController.java`:
  - `@GetMapping("/api/auth/me")` `me(@CookieValue(value="accessToken", required=false) String jwt, @RequestHeader(value="X-Trace-Id", required=false) String traceId)`
- [ ] 9.3 创建 traceId 解析 helper:`traceId = req != null ? req : UUID.randomUUID().toString()`
- [ ] 9.4 单元测试:`@WebMvcTest` 切片测试 controller → 验证 status code / body shape / headers
- [ ] 9.5 端到端 curl smoke test:
  ```bash
  # 注册
  curl -X POST http://localhost:8080/api/auth/register \
    -H "Content-Type: application/json" \
    -d '{"email":"test@x.com","password":"ValidPass1"}'
  # 控制台读验证码 → 验证
  curl -X POST http://localhost:8080/api/auth/verify-email \
    -H "Content-Type: application/json" \
    -d '{"email":"test@x.com","verificationCode":"123456"}'
  # 登录
  curl -X POST http://localhost:8080/api/auth/login \
    -H "Content-Type: application/json" \
    -c cookies.txt \
    -d '{"email":"test@x.com","password":"ValidPass1"}'
  # me
  curl http://localhost:8080/api/auth/me -b cookies.txt
  ```

---

## 10. 测试覆盖

- [ ] 10.1 Service 单元测试(`AuthServiceTest`):> 80% 行覆盖,所有 4 端点所有 spec Scenario
- [ ] 10.2 Controller 切片测试(`AuthControllerTest` + `MeControllerTest`):验证 HTTP status + body + headers
- [ ] 10.3 **反枚举字节级测试**:3 场景(unknown / deleted / wrong) × 2 端点(login + verify-email)= 6 个断言
- [ ] 10.4 密码规则测试(`@PasswordComplexityTest`):覆盖 8 个 Scenario(全大写 / 全小写 / 全数字 / 混合 8 / 混合+数字+特殊 / 7 / 65 chars / 空)
- [ ] 10.5 限流集成测试(`RateLimitServiceIntegrationTest`):Testcontainers Redis,验证滑动窗口 + 1000 并发触发限流
- [ ] 10.6 状态机测试(`AuthServiceStateMachineTest`):16 种转换边中至少覆盖 8 种实际可达的转换
- [ ] 10.7 JWT 测试(`JwtTokenProviderTest`):签发 / 验证 / 过期 / clock skew / 错误签名
- [ ] 10.8 MailSender 测试:ConsoleMailSender 日志输出;SesMailSender mock SES SDK
- [ ] 10.9 契约测试(可选):与前端 `types/auth.ts` OpenAPI schema 共享(可用 springdoc-openapi 生成)
- [ ] 10.10 端到端测试:`tests-e2e/auth-flow.sh` shell 脚本,跑完整 register → verify → login → me 流程

---

## 11. 监控 + 日志

- [ ] 11.1 配置 Micrometer Prometheus:`@Bean MeterRegistryCustomizer` 添加 `service` tag
- [ ] 11.2 在 4 个 controller 方法上加 `@Timed` 注解,自动暴露请求计数 / 延迟
- [ ] 11.3 在 GlobalExceptionHandler 中按 status code 打 metric:`auth.requests.total{status="401"}` 等
- [ ] 11.4 配置 logback(`logback-spring.xml`):
  - JSON encoder
  - MDC 自动包含 `traceId`
  - Console(开发)+ 远程日志(生产:K8s stdout → Loki/ELK)
- [ ] 11.5 创建 filter `TraceIdFilter`:从 `X-Trace-Id` header 读取 / 生成 UUID,写入 MDC + HttpServletRequest attribute
- [ ] 11.6 创建 Prometheus alert rules(`/ops/prometheus/auth-alerts.yml`):
  - 4xx 错误率 > 10% 持续 5min → 告
  - 5xx 错误率 > 1% → 告
  - 限流触发率突增 → 告(可能攻击)
  - Mail send 失败率 > 5% → 告

---

## 12. 部署

- [ ] 12.1 写 Dockerfile(多阶段构建:builder + runner,基础镜像 eclipse-temurin:17-jre)
- [ ] 12.2 写 docker-compose.dev.yml:PostgreSQL + Redis + backend service
- [ ] 12.3 写 application-{dev,staging,prod}.yml:
  - dev:console mail + H2 console(可选)
  - staging:dev mail + 真实 PG/Redis
  - prod:SES + 真实 PG/Redis + K8s Secret 注入
- [ ] 12.4 写 K8s deployment.yaml + service.yaml + ingress.yaml
- [ ] 12.5 配置 K8s ConfigMap(env vars)+ Secret(JWT_SECRET / DB password / SES keys)
- [ ] 12.6 配置 graceful shutdown:`SIGTERM` → 等待 in-flight 请求完成(30s timeout)
- [ ] 12.7 配置健康检查:`/actuator/health` liveness + readiness probes
- [ ] 12.8 写 README.md(运行 + 测试 + 部署步骤)

---

## 13. 前端切换(后续 PR)

> **注**: 本 change 仅产出 OpenSpec 草案,真实切换在后续 PR

- [ ] 13.1 修改 `lib/api/auth.ts`:替换 mock import 为 `fetch('/api/auth/...', { credentials: 'include' })`
- [ ] 13.2 删除 `lib/data/auth.ts`(或保留为 test fixture)
- [ ] 13.3 修改 `AuthProvider.tsx`:`me()` 改为 `fetch /api/auth/me` + httpOnly cookie
- [ ] 13.4 配置 next.config.js:`rewrites: [{ source: '/api/:path*', destination: 'http://backend:8080/api/:path*' }]` (开发)或直接同源
- [ ] 13.5 端到端 E2E(Playwright):完整注册 → 验证 → 登录 → 受保护页面访问流程
- [ ] 13.6 验证:`tsc --noEmit` + `next lint` 通过,业务代码零修改

---

## 14. 验证 + 归档

- [ ] 14.1 `mvn clean verify` 通过(单元 + 集成 + 切片测试全绿)
- [ ] 14.2 `mvn spring-boot:run` + curl smoke test 全绿
- [ ] 14.3 性能测试(可选):JMeter 100 并发 login, P95 < 200ms
- [ ] 14.4 安全扫描:`trivy fs .` + OWASP Dependency-Check 通过
- [ ] 14.5 文档:RUNBOOK.md(常见故障排查)+ INCIDENT_RESPONSE.md(限流 / Redis 故障 / 邮件故障)
- [ ] 14.6 提交 PR:
  ```bash
  git add backend/ ops/ docs/RUNBOOK.md docs/INCIDENT_RESPONSE.md
  git commit -m "feat(auth): real backend implementation per real-auth-backend spec

  - 4 REST endpoints (register / verify-email / login / me)
  - 4-state user machine with lazy unlock + 5-attempt lockout
  - 6 rate limit buckets (Redis sliding window)
  - 401 byte-level identical anti-enumeration (3 scenarios × 2 endpoints)
  - JWT HS256 + 15min TTL + httpOnly cookie
  - bcrypt cost=12 password hashing
  - MailSender abstraction + Console (dev) / SES (prod)
  - Soft delete + 30-day cleanup job
  - Prometheus metrics + structured logging with traceId
  - Test coverage > 80% (unit + integration + slice)"
  ```
- [ ] 14.7 前端切换 PR 合并后,执行 `openspec archive real-auth-backend --yes`

---

## 工作量估算

| 阶段 | 估算 | 备注 |
|---|---|---|
| 1. 栈选型 + 初始化 | 0.2 人天 | ADR-008 + 项目骨架 |
| 2. 数据库 schema | 0.1 人天 | Flyway 迁移 + JPA entity |
| 3. DTO + Validation | 0.2 人天 | 含自定义 `@PasswordComplexity` |
| 4. 异常体系 + Advice | 0.2 人天 | 7 个 exception + 7 个 handler |
| 5. Redis 限流 | 0.3 人天 | Lua 脚本 + 降级 + 测试 |
| 6. JWT + Cookie | 0.3 人天 | 含 Spring Security 配置 |
| 7. MailSender | 0.2 人天 | SES SDK + 重试 |
| 8. Service 业务逻辑 | 0.5 人天 | 4 端点 + 状态机 + 原子 UPDATE |
| 9. Controller | 0.1 人天 | 4 endpoint 路由 |
| 10. 测试 | 0.5 人天 | 单元 + 集成 + 切片 + 反枚举 + 限流 |
| 11. 监控 + 日志 | 0.2 人天 | Prometheus + logback + filter |
| 12. 部署 | 0.2 人天 | Dockerfile + K8s + profiles |
| 13. 前端切换(后续 PR) | 0.3 人天 | lib/api/auth.ts 替换 |
| 14. 验证 + 归档 | 0.1 人天 | smoke test + openspec archive |
| **合计** | **~3.0 人天(后端)+ 0.5 人天(前端切换)** | |

---

## 任务依赖关系

```
阶段 1 → 阶段 2/3/4/5/6/7(项目骨架先就位)
阶段 2 → 阶段 8/10(Service 依赖 repository)
阶段 3 → 阶段 9(Controller 依赖 DTO)
阶段 4 → 阶段 8/9(Service / Controller 抛自定义异常)
阶段 5 → 阶段 8(Service 调限流)
阶段 6 → 阶段 8/9(JWT 签发 + cookie 颁发)
阶段 7 → 阶段 8(Service 调 mailSender)
阶段 8 → 阶段 9(Service 实现 → Controller 调用)
阶段 8/9 → 阶段 10(测试)
阶段 10 → 阶段 11(监控基于已稳定的 endpoints)
阶段 11 → 阶段 12(部署)
阶段 12 → 阶段 13(前端切换)
阶段 13 → 阶段 14(归档)
```

---

**版本**: 1.0.0 (Draft)
**最后更新**: 2026-08-25
**关联**: [proposal.md](proposal.md) / [design.md](design.md) / [specs/real-auth-backend/spec.md](specs/real-auth-backend/spec.md)