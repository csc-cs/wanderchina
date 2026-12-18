# Proposal: real-auth-backend（真实后端 API 落地）

> **Change**: real-auth-backend  
> **Version**: 1.0.0  
> **Last Updated**: 2026-08-25  
> **Priority**: P0  
> **Workload**: ~3 人天(后端团队) + ~1 人天(前端切换)  
> **Related**: design.md / tasks.md / [specs/real-auth-backend/spec.md](specs/real-auth-backend/spec.md)  
> **上游**: 已归档 [auth-module v1.1.0](../archive/2026-08-25-auth-module/) (mock-first 前端)  
> **下游**:
> - [auth-frontend-prod](../..) — 前端从 mock 切换到真实后端(httpOnly cookie + Zustand + Zod 迁移)
> - [auth-cookie-path-refinement](../../) — `Path=/` cookie 路径细粒度拆分(后续)

---

## Why

当前 `auth-module` 实施完全基于客户端 mock backend (`lib/data/auth.ts`)。所有数据(用户 / 验证码 / 锁定状态 / 限流桶)都存在浏览器进程的 Map 中,**刷新即丢失**、**换浏览器即失效**、**多设备不同步**。这无法支撑：

1. **多用户真实场景**:demo 账号 `demo@wanderchina.com / Demo1234!` 在所有用户的浏览器里都能登录(因为 mock 是 in-memory 全局共享)
2. **真实邮件投递**:目前验证码靠 `console.info('[MAIL] to=...')` 模拟
3. **跨设备会话**:手机登录后 PC 不会同步登录态
4. **安全审计**:无法记录失败登录 / IP 异常 / 暴力破解尝试

**为何拆分为独立 change**：

- 当前 mock 阶段是**故意**简化(design.md v1.0.0 已显式标注 mock 边界)
- 后端实现是**独立技术栈**(Java/Spring Boot / Python/FastAPI / Node/Nest 任选,与前端无关)
- 切换到真实后端时,前端代码仅需**替换** `lib/api/auth.ts` 的实现,**业务逻辑零修改**(因为 mock-first 时已对齐 spec 契约)

---

## What Changes

| 动作 | 路径 |
|---|---|
| **新建** | `backend/src/main/java/.../auth/`(或选定后端栈对应路径) |
| 新建 | `backend/.../auth/controller/{AuthController,MeController}` |
| 新建 | `backend/.../auth/service/{AuthService,RateLimitService,MailSender}` |
| 新建 | `backend/.../auth/repository/UserRepository`(JPA / MyBatis / 等) |
| 新建 | `backend/.../auth/dto/{RegisterRequest,VerifyEmailRequest,LoginRequest,AuthResponse}` |
| 新建 | `backend/.../auth/security/{JwtTokenProvider,CookieAuthenticationFilter}` |
| 新建 | `backend/src/main/resources/db/migration/V1__create_users.sql` |
| 新建 | `backend/src/main/resources/application.yml`(含 SMTP / Redis / JWT 配置) |
| 新建 | `backend/src/test/.../auth/`(单元 + 集成测试) |
| 修改 | 前端 `lib/api/auth.ts` — 切换实现指向真实后端 `fetch()` |
| 修改 | 前端 `lib/data/auth.ts` — 删除(替换为 stub 或保留作 test fixture) |
| 修改 | 前端 `AuthProvider.tsx` — 移除 mock `me()` 依赖,改用 cookie + `fetch /api/auth/me` |

> **本 change 范围**:仅后端实现 + 前端切换适配代码。前端**业务逻辑**(register / login / verify 表单)零修改,因为 spec 已对齐契约。

---

## Capabilities

### New Capabilities

| ID | Capability | 包含 |
|----|-----------|------|
| `auth-api-contract` | 4 个 REST 端点 | `POST /api/auth/register` / `verify-email` / `login` + `GET /api/auth/me` |
| `auth-token-store` | JWT 颁发与验证 | HS256 + 15min TTL + httpOnly cookie + Redis 黑名单(后续 refresh) |
| `auth-user-state-machine` | 4 状态机 | `active` / `locked` / `deleted` / `email_unverified` + 字段守卫 |
| `auth-rate-limit` | 分布式限流 | Redis sliding-window 6 桶(register ip/email + verify ip/email + login ip/email) |
| `auth-mail-sender` | 邮件投递 | SMTP 抽象 + mock 实现(开发环境) + SES/SendGrid 实现(生产) |
| `auth-password-hash` | 密码哈希 | bcrypt cost=12(主流推荐)+ 异步 worker 线程防阻塞 |
| `auth-anti-enumeration` | 字节级 401 | "unknown email" / "deleted user" / "wrong password" 三态响应字节级一致 |
| `auth-cookie-set` | httpOnly cookie | `Set-Cookie: accessToken=...; HttpOnly; Secure; SameSite=Lax; Max-Age=900; Path=/` |

### Modified Capabilities

无(`auth-module` 前端架构已为本次切换做好准备)

### Out of Scope(本 change 不包含)

- `POST /api/auth/refresh` + refresh token rotation(后续 [auth-refresh-token](../..))
- `POST /api/auth/logout` 服务端 token 黑名单(后续 [auth-logout-blacklist](../..))
- `POST /api/auth/resend-code`(后续 [auth-resend-verification-code](../..))
- 找回密码 / 第三方登录(Google / 微信) / MFA(后续变更)
- i18n 邮件模板 / SMS 验证码(后续 [auth-i18n](../..) + [auth-sms-2fa](../..))
- 真实用户头像上传 / OAuth profile sync(后续 [auth-profile-sync](../..))
- 密码策略动态配置(目前固定 8-64 + 2 复杂度)(后续 [auth-password-policy](../..))

---

## Impact

**新增后端文件**(示例以 Spring Boot 3.x + JPA + PostgreSQL + Redis 为参考栈；实际栈可换):

```
backend/
├── src/main/java/com/wanderchina/auth/
│   ├── AuthApplication.java
│   ├── controller/
│   │   ├── AuthController.java        # POST /api/auth/register|verify-email|login
│   │   └── MeController.java          # GET /api/auth/me
│   ├── service/
│   │   ├── AuthService.java           # 业务逻辑编排
│   │   ├── RateLimitService.java      # Redis sliding window
│   │   ├── MailSender.java            # SMTP 抽象 + impl
│   │   ├── UserStateMachine.java      # 4 态转换规则
│   │   └── VerificationCodeService.java
│   ├── repository/
│   │   └── UserRepository.java        # JPA
│   ├── domain/
│   │   └── User.java                  # @Entity
│   ├── dto/
│   │   ├── ApiResult.java             # 统一响应壳
│   │   ├── RegisterRequest.java
│   │   ├── VerifyEmailRequest.java
│   │   ├── LoginRequest.java
│   │   ├── AuthResponse.java
│   │   └── ErrorResponse.java
│   ├── security/
│   │   ├── JwtTokenProvider.java      # HS256 签发 + 验证
│   │   ├── CookieAuthenticationFilter.java
│   │   └── PasswordEncoder.java       # bcrypt cost=12
│   ├── exception/
│   │   ├── GlobalExceptionHandler.java # @ControllerAdvice
│   │   ├── UnauthorizedException.java  # 401
│   │   ├── AccountLockedException.java # 423
│   │   └── EmailNotVerifiedException.java # 403
│   └── validation/
│       └── (jakarta.validation 注解 + 自定义 validators)
├── src/main/resources/
│   ├── application.yml                # DB / Redis / SMTP / JWT 配置
│   └── db/migration/
│       └── V1__create_users.sql       # Flyway 迁移
└── src/test/java/com/wanderchina/auth/
    ├── AuthControllerTest.java        # @WebMvcTest 切片测试
    ├── AuthServiceTest.java           # @SpringBootTest 集成
    ├── RateLimitServiceTest.java      # Redis 集成(用 Testcontainers)
    └── contract/
        ├── RegisterContractTest.java   # 与前端共享的契约测试(可选 OpenAPI)
        ├── VerifyEmailContractTest.java
        └── LoginContractTest.java
```

**数据库 schema**(V1 迁移):

```sql
CREATE TABLE users (
  id BIGSERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  username VARCHAR(64),
  password_hash VARCHAR(255) NOT NULL,
  status VARCHAR(32) NOT NULL CHECK (status IN ('active','locked','deleted','email_unverified')),
  failed_login_attempts INT NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  email_verified_at TIMESTAMPTZ,
  verification_code VARCHAR(6),
  verification_code_expires_at TIMESTAMPTZ,
  verification_code_attempts INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ  -- 软删除时间(可选)
);

CREATE INDEX idx_users_email_lower ON users (LOWER(email));
CREATE INDEX idx_users_status ON users (status) WHERE status != 'deleted';

CREATE TABLE rate_limit_events (
  id BIGSERIAL PRIMARY KEY,
  bucket_key VARCHAR(128) NOT NULL,    -- 'register:ip:1.2.3.4' | 'login:email:alice@x.com'
  op VARCHAR(32) NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_rl_bucket_time ON rate_limit_events (bucket_key, occurred_at DESC);
```

**Redis key 设计**:

```
auth:rl:{op}:{key}:{window_start}  →  INCR + EXPIRE windowMs
                                      (例: auth:rl:login:ip:1.2.3.4:2026-08-25T10:00)
```

**新增前端依赖**:无(纯 `fetch()` 即可)

**修改前端文件**:

| 路径 | 修改 |
|---|---|
| `lib/api/auth.ts` | 替换 mock 实现为 `fetch('/api/auth/...')`,Response 解析逻辑不变(对齐契约) |
| `lib/data/auth.ts` | 删除(或移至 `tests/fixtures/mock-auth.ts` 作单元测试 fixture) |
| `components/auth/AuthProvider.tsx` | `me()` 调用从 mock 改为 `fetch('/api/auth/me', { credentials: 'include' })` |
| `app/providers.tsx` | 删除(若存在) — cookie-based 不再需要 localStorage |
| `next.config.js` | 添加 `rewrites` 或保留 `/api/auth/*` 走独立后端 |

**依赖后端选型决策**(需 ADR):

| 候选 | 优点 | 缺点 |
|---|---|---|
| **Spring Boot 3.x + JPA + PostgreSQL + Redis** | Java 生态成熟,Jackson MixIn 防敏感字段泄漏,@Valid 注解方便 | 启动慢,内存占用大 |
| **FastAPI + SQLAlchemy + PostgreSQL + Redis** | 启动快,异步原生,OpenAPI 自动生成 | Python 团队依赖 |
| **NestJS + TypeORM + PostgreSQL + Redis** | 与前端同语言(TS),OpenAPI 装饰器 | 团队 Nest 经验需要验证 |

> **建议**:若团队 Java 为主 → Spring Boot;若 Python 为主 → FastAPI;若全栈 TypeScript → NestJS。本 change **栈无关**,仅定义契约。

---

## 团队评审清单(Acceptance Criteria)

### 后端契约对齐 ✅

- [ ] 4 个端点契约与 [specs/real-auth-backend/spec.md](specs/real-auth-backend/spec.md) 完全对齐
- [ ] 6 种 HTTP 状态码语义对齐:200 / 400 / 401 / 403 / 410 / 423 / 429
- [ ] `ApiResult<T>` 统一响应壳在所有 4 个端点生效
- [ ] 401 byte-level identical 三个反枚举场景通过测试
- [ ] `Retry-After` header 在 423 / 429 场景精确返回秒数

### 数据模型 ✅

- [ ] `users` 表 13 字段对齐 spec §6.1
- [ ] `email` UNIQUE 约束 + lowercase index
- [ ] `status` CHECK 约束 4 态
- [ ] `verification_code` 6 位数字 + 15min TTL
- [ ] 软删除字段 `deleted_at`(可选)或 status='deleted' 标记

### 安全 ✅

- [ ] 密码 bcrypt cost=12
- [ ] JWT HS256 + 15min TTL
- [ ] `Set-Cookie` 含 HttpOnly + Secure + SameSite=Lax + Path=/ + Max-Age=900
- [ ] 4 状态机转换规则覆盖所有边界(包含 lazy unlock)
- [ ] 6 限流桶对齐 spec §7
- [ ] 错误响应不含敏感字段(passwordHash / verificationCode 等不返回 body)
- [ ] SQL 注入防护:全部用 PreparedStatement / JPA / 参数化查询
- [ ] CORS 配置:仅允许 wanderchina.com 域

### 邮件投递 ✅

- [ ] SMTP 抽象接口 `MailSender`
- [ ] 开发环境:console 打印验证码(保留 mock 行为)
- [ ] 生产环境:SES / SendGrid / SMTP 任选(配置切换)
- [ ] 邮件模板英文 + i18n key 占位(后续翻译)

### 监控 ✅

- [ ] 每个端点有 Prometheus metrics:请求计数 / 延迟 / 错误码分布
- [ ] 4xx / 5xx 错误率超阈值告警
- [ ] 限流触发次数埋点(用于调整阈值)
- [ ] 结构化日志含 traceId(沿用前端传入的 `X-Trace-Id` header)

### 测试 ✅

- [ ] 单元测试:每个 service 类 > 80% 行覆盖
- [ ] 集成测试:`@SpringBootTest` 覆盖 4 端点 happy path + 关键异常分支
- [ ] 契约测试:与前端 OpenAPI schema 共享(可选 Pact)
- [ ] Rate limit 测试:Testcontainers + Redis 验证滑动窗口行为
- [ ] 端到端:Postman / curl scripts 验证 4 端点 + 状态机转换

### 部署 ✅

- [ ] Flyway 迁移脚本可在空库上成功初始化
- [ ] `application.yml` 含 dev/staging/prod 三 profile
- [ ] Redis / Postgres / SMTP 连接配置通过 env var 注入
- [ ] Dockerfile + docker-compose.yml(本地开发栈)
- [ ] 优雅关闭(`SIGTERM` 处理 in-flight 请求)

### OpenSpec ✅

- [ ] `openspec validate real-auth-backend --strict` 通过
- [ ] 后端 PR 提交后,前端 PR 切换 `lib/api/auth.ts` 实现
- [ ] `openspec archive real-auth-backend --yes` 归档

---

**版本**: 1.0.0  
**最后更新**: 2026-08-25  
**关联**: [auth-module v1.1.0 (mock 前端)](../archive/2026-08-25-auth-module/) → 本 change(真实后端)→ [auth-frontend-prod](下游)  
**ADR**: ADR-008 (后端栈选型)+ ADR-009 (JWT secret 管理)+ ADR-010 (Redis 限流算法选型)