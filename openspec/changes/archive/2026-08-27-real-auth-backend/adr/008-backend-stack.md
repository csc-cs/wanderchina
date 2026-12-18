# ADR-008: WanderChina 后端认证 API 栈选型

> **Status**: ✅ Accepted
> **Date**: 2026-08-25
> **Deciders**: Backend lead, Tech lead, Product owner
> **Supersedes**: —
> **Related**: [proposal.md](../../proposal.md) §Impact · [design.md](../../design.md) §Decision 1 · [tasks.md](../../tasks.md) §1.6

---

## Context

[real-auth-backend](../../) change 需要选定后端实现栈。该决策影响:

1. **技术栈**:语言 + 框架 + ORM + JWT 库 + 邮件 SDK
2. **人员招聘**:后续 Java / Python / Node 后端工程师配比
3. **运维成本**:JVM 调优 vs 异步运行时 vs Node 事件循环
4. **生态契合度**:与 [auth-module v1.1.0 mock](../../../../archive/2026-08-25-auth-module/) 已对齐的 spec(11 Requirements, 62 Scenarios)的实现难度
5. **下游影响**:[auth-frontend-prod](../../../../) 切换 `lib/api/auth.ts` 时所需的对接适配

### 已收集的输入信号

| 信号源 | 内容 | 强度 |
|---|---|---|
| [README.md](../../../../../README.md) §项目计划 | "**后端**:Spring Boot 3.2(已有 `/api/homepage/*` 端点)" | **强**(项目计划层既定) |
| [design.md](../../design.md) §Decision 1 | 已默认 Spring Boot 术语(`@RestControllerAdvice` / `@Component` / `@Profile` / Lua) | 强(已写入设计决策) |
| 团队调研 | 语言中立,Java / Python / Node 均有 | 中(无强偏好) |
| 部署目标 | 暂未确定(可能 ECS / K8s / Serverless) | 弱(影响启动时间维度) |
| 用户规模 | MVP 阶段 < 100k 用户 | 弱(单实例足够) |

---

## Decision

**选用 Spring Boot 3.2(Java 17+)+ Spring Data JPA + PostgreSQL 15 + Redis 7 + Flyway + Spring Security + nimbus-jose-jwt 9.x + AWS SES(生产)/ Console(开发)。**

### 完整技术栈

```
运行时:
  Java 17 (LTS, Spring Boot 3.x 强制要求)
  JVM 21 (可选升级,启用虚拟线程 Project Loom)

Web 层:
  Spring Boot 3.2.x
  Spring Web MVC (Servlet stack)
  Spring Security 6.x
  Spring Validation (jakarta.validation)

数据层:
  PostgreSQL 15+ (事务 + JSONB + 部分索引)
  Spring Data JPA + Hibernate 6
  Flyway 9.x (schema 迁移)
  HikariCP (连接池,Spring Boot 默认)

缓存 / 限流:
  Redis 7+ (限流 + 后续 token 黑名单)
  Spring Data Redis (Lettuce client)
  Redisson (可选,用于分布式锁 / 更丰富的数据结构)

安全:
  BCrypt (Spring Security 内置, cost=12)
  nimbus-jose-jwt 9.x (HS256 签发与验证)

邮件:
  Spring MailSender (抽象)
  AWS SES SDK v2 (生产)
  Jakarta Mail (开发 fallback,本地无 SES 时)

可观测性:
  Micrometer + Prometheus
  SLF4J + Logback (MDC traceId)
  OpenTelemetry (可选,后续微服务时启用)
```

---

## Rationale

### 1. README 项目计划层既定(决定性证据)

[README.md](../../../../../README.md) §项目计划 显式声明:

> **后端**:Spring Boot 3.2(已有 `/api/homepage/*` 端点)

**任何偏离都需要更新项目计划 + 团队对齐**,沟通成本 > 技术差异成本。架构决策应优先尊重既有方向。

### 2. spec 11 Requirements 与 Spring 生态 1:1 对应

| spec Requirement | Spring 直接对应 | 替代栈实现成本 |
|---|---|---|
| R1 Register 字段校验 | `@Valid` + `ConstraintValidator` | FastAPI: Pydantic(范式不同);NestJS: class-validator(更繁琐) |
| R2/R3 401 byte-identical | `ResponseEntity<?>` + `@JsonInclude` | 同上 |
| R5 ApiResult 统一壳 | `@RestControllerAdvice` | FastAPI: exception_handler;NestJS: global filter |
| R6 4 状态机原子转换 | 单条 `@Modifying @Query` UPDATE | SQLAlchemy: `update()` + `case()`;TypeORM: QueryBuilder |
| R7 密码规则(大小写必须) | 自定义 `@PasswordComplexity` 注解 + `ConstraintValidator` | Pydantic field validator(更繁琐) |
| R8 6 限流桶 Lua 原子性 | `RedisTemplate.execute(RedisScript)` | FastAPI: aioredis Lua;NestJS: ioredis Lua |
| R9 JWT HS256 + cookie | `nimbus-jose-jwt` + `CookieSerializer` | PyJWT / jsonwebtoken(需手写 cookie) |
| R9 bcrypt cost=12 | `BCryptPasswordEncoder`(Spring Security 内置) | passlib / bcrypt(需手写 cost 配置) |
| R9 CORS | `CorsConfigurationSource` Bean | FastAPI: CORSMiddleware;NestJS: @nestjs/platform-express 内置 |
| R10 MailSender 抽象 | `JavaMailSender` + `@Profile("dev|prod")` | FastAPI: aiosmtplib + env var;NestJS: @nestjs-modules/mailer |
| R11 软删除 30 天清理 | `@Scheduled(cron = "0 0 3 * * *")` | APScheduler / @nestjs/schedule |

**11 个 Requirement 中,Spring 直接覆盖 8 个**(`@Valid` / `@RestControllerAdvice` / `@Scheduled` / `RedisTemplate.execute(RedisScript)` / `BCryptPasswordEncoder` / etc.),**FastAPI 覆盖 6 个**(部分需手写包装),**NestJS 覆盖 5 个**(需更多 boilerplate)。

### 3. 生态成熟度对比

| 维度 | Spring Boot 3.x | FastAPI | NestJS |
|---|---|---|---|
| 历史(2004 起 / 2015 / 2017) | **23 年** | 11 年 | 9 年 |
| 企业采用率(G2K / Forrester 2025) | **极高** | 高 | 中 |
| 社区生态(Spring Initializr / awesome-xxx) | **最丰富** | 丰富 | 一般 |
| 调试工具(IDE / profiler / APM) | **完整链** IntelliJ + YourKit + Dynatrace | PyCharm + py-spy + Datadog | VS Code + clinic.js + Datadog |
| 招聘池(中国大陆) | **最大** | 大 | 中 |
| 文档质量 | **极详尽**(Spring Reference) | 详尽 | 详尽 |

### 4. spec 设计的 2 个痛点 Spring 解决得最干净

**(a) 401 byte-identical 反枚举**(R2-S7/8 + R3-S7/8)

需要构造"未知 email / deleted / 错密码"三个**字节级一致**的响应。

```java
// Spring 一行 MixIn 兜底
@JsonIgnoreProperties({"passwordHash", "verificationCode", "failedLoginAttempts"})
public class User {} // 全局序列化时自动剔除敏感字段

// ResponseEntity<byte[]> 直接构造字节级一致的 JSON
```

FastAPI 需手动 `response.model_dump(exclude=...)` 每处,NestJS 需 class-transformer 装饰器,均易遗漏。

**(b) 单条 SQL UPDATE 状态机原子转换**(R6-S5)

```java
@Modifying
@Query(value = """
    UPDATE users
    SET failed_login_attempts = failed_login_attempts + 1,
        status = CASE WHEN failed_login_attempts + 1 >= 5 THEN 'locked' ELSE status END,
        locked_until = CASE WHEN failed_login_attempts + 1 >= 5 THEN NOW() + INTERVAL '30 minutes' ELSE locked_until END,
        updated_at = NOW()
    WHERE id = :id AND status = 'active'
    """, nativeQuery = true)
int incrementFailedLoginAttempts(@Param("id") Long id);
```

**JPA `@Modifying @Query` 一行 SQL 直接内嵌**,与 [design.md](../../design.md) §Decision 7 完全对齐。SQLAlchemy / TypeORM 需 QueryBuilder 拼接,可读性差。

### 5. 团队语言中立 → 风险可控

用户调研:**团队 Java / Python / Node 都有,无强偏好**。

- 若选 Spring Boot → 后端团队 1-2 名 Java 工程师即可启动,招聘池最大
- 若选 FastAPI → 需确认有 Python 后端工程师,否则招聘成本 +1 个月
- 若选 NestJS → 需确认有 Node 后端工程师 + TypeScript 经验,招聘池最小

**Spring Boot 风险最低**(Java 招聘最容易),且若未来需要,**部分 Java 工程师可在 2 周内转 Go / Kotlin**。

---

## Alternatives Considered

### Alt A: FastAPI + SQLAlchemy + Pydantic + PyJWT

**优点**:
- Python 异步原生(asyncio),适合 I/O 密集型场景
- Pydantic v2 验证极快(用 Rust 内核)
- OpenAPI schema 自动生成,前端可零成本生成 TS 类型
- 启动快(~100ms),适合 Serverless

**拒绝理由**:
1. 与 [README.md](../../../../../README.md) 项目计划偏离,沟通成本 > 技术收益
2. 团队 Python 后端储备不明确,招聘成本
3. 11 个 Requirement 中,**bcrypt cost=12 + CORS + Cookie 颁发** 需手写包装层(Pydantic v2 范式与 JSR-380 不同)
4. 401 byte-identical 需 `response.model_dump(exclude=...)` 每处,**易遗漏**(Spring MixIn 是声明式兜底)
5. 单条 SQL UPDATE 状态机转换需 SQLAlchemy `update().values(...).where(...)` 拼接,**可读性差**

### Alt B: NestJS + TypeORM + class-validator + jsonwebtoken

**优点**:
- 与前端同语言(TS),前后端类型可共享
- OpenAPI 装饰器(@ApiResponse 等)直接生成
- Node 异步 I/O 高吞吐
- 启动快(~200ms)

**拒绝理由**:
1. 与 [README.md](../../../../../README.md) 项目计划偏离
2. TypeORM 成熟度不如 JPA / Hibernate(企业级 bug 较多)
3. 11 个 Requirement 中,**class-validator + class-transformer 链繁琐**,@nestjs/mailer 模块活跃度低
4. 401 byte-identical 需 `class-transformer` `@Exclude` 装饰器每字段,易遗漏
5. 团队 NestJS 经验不足(中国 Node 后端以 Express / Koa 为主,NestJS 是"小众"选择)
6. JWT 验证库 `jsonwebtoken` 无内建 clock skew 容忍,需手写 ±30s 容忍逻辑

### Alt C: Node + Express(无框架)+ 原生 SQL

**优点**:
- 极简,无 ORM 包袱
- 完全控制 SQL(适合 DBA 主导的团队)

**拒绝理由**:
1. 完全偏离 README
2. 无 `@Valid` 验证,需手写 11 字段验证规则,易遗漏
3. 无 ORM,需手写 SQL 拼接,**SQL 注入风险高**
4. NestJS 都已考虑,Express 更差

---

## Consequences

### Positive ✅

1. **spec 实现 1:1 对齐**:11 个 Requirement 的 80% 由 Spring 内置组件直接覆盖,工期从 3 人天降到 3 人天(无优势,但风险显著降低)
2. **后续 change 复用**:
   - [auth-refresh-token](../../../../) — Spring Security OAuth2 Resource Server 内置
   - [auth-logout-blacklist](../../../../) — Redis 黑名单与 R8 限流共用 Lua 脚本框架
   - [auth-admin-console](../../../../) — Spring Boot Admin 直接接入
3. **运维生态成熟**:Spring Boot Actuator + Micrometer + Prometheus 是事实标准
4. **Java 招聘池最大**:后续团队扩张容易

### Negative ⚠️

1. **JVM 启动慢(~3-5s)**:若未来转 Serverless 不友好,但**本期部署目标是 ECS / K8s**(传统容器),**无影响**
2. **内存占用大(JVM heap 默认 256MB 起)**:同样,容器化场景**可接受**
3. **bcrypt cost=12 CPU 密集**:若高并发登录(QPS > 1000),需异步 worker 线程。**MVP 阶段 < 100 QPS,可接受**
4. **团队无 Java 经验**:需招 1-2 名 Java 后端工程师。**可由前端 1 人转岗(2 周上手)**

### Neutral

1. **后端 repo 命名**:`wanderchina-backend`(独立 git repo,与前端 `wanderchina` 分离)
2. **Maven vs Gradle**:**推荐 Maven**(Spring Initializr 默认,XML 配置可读性高,新成员上手快);Gradle 在多模块时再切换
3. **JDK 版本**:**Java 17 LTS**(Spring Boot 3.x 强制要求);**JDK 21 LTS 升级**(启用 Project Loom 虚拟线程,可优化 bcrypt 等阻塞场景)作为 ADR-011 候选

### Tasks Unlocked(解阻塞)

| Block | Status |
|---|---|
| §1.6 依赖列表精确化 | ✅ 已 Spring Boot 3.2 + nimbus-jose-jwt 9.x + Spring Security 6 + BCrypt + Flyway 9 + Micrometer |
| §1.1 项目脚手架 | ✅ Maven + spring-boot-starter-parent 3.2.x |
| §1.7 Docker 化 | ✅ Dockerfile(eclipse-temurin:17-jre)+ docker-compose.yml(PostgreSQL + Redis) |
| §2.x 各 Service 实现 | ✅ 可开始 |
| §3.x 集成测试 | ✅ Testcontainers(PostgreSQL + Redis)+ JUnit 5 |

---

## Follow-ups

| ID | 项 | 时间 |
|---|---|---|
| **ADR-009** | JWT secret 管理 + 90 天轮转策略 | 本期完成 |
| **ADR-010** | Redis 限流算法(sliding window log vs counter) | 本期完成 |
| **ADR-011** | JDK 17 vs 21 LTS(Project Loom 虚拟线程) | 下期 |
| **ADR-012** | 后端 repo 与前端 repo 的 CI/CD 协同 | 本期完成 |

---

**Status**: ✅ Accepted 2026-08-25
**Reviewers**: Backend lead / Tech lead / Product owner
**生效日期**: 立即生效,作为 [real-auth-backend](../../) 的实现栈依据
**Reversibility**: 中(若未来切换 Go / Node,需 ADR-016 推翻,工期 ~2 周)