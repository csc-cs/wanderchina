# Design: real-auth-backend-alignment 实现决策

> **Change**: real-auth-backend-alignment
> **Version**: 1.0.0
> **Last Updated**: 2026-08-25
> **Related**: proposal.md / tasks.md / [specs/real-auth-backend-alignment/spec.md](specs/real-auth-backend-alignment/spec.md)

---

## Context

[real-auth-backend](../real-auth-backend/) 的 OpenSpec 4 件套(proposal/design/tasks/spec)完整且已通过 `openspec validate --strict`。其 `tasks.md` 中大量子项标 [x] 表示「完成」,但 `mvn compile` 实际产出 19+ 编译错误。

本 change 不引入新需求,只在**实现层**做最小改动,让 `real-auth-backend` 已写好的 `GlobalExceptionHandler` / `AuthController` / `MeController` / `RateLimitService` / `AuthService` 互相能编译通过。**业务规则、API 契约、数据库 schema 一律不动**。

---

## Goals / Non-Goals

### Goals

- 让 `mvn compile` 通过、0 业务代码警告
- 让 `mvn spring-boot:run -Dspring-boot.run.profiles=dev` 启动成功
- 7 个目标文件改动总行数 ≤ 50 行(纯对齐,无新逻辑)
- `GlobalExceptionHandler` 的 7 个 `@ExceptionHandler` 保持不变(回读 traceId 路径不变)

### Non-Goals

- 不重写 `AuthService` 业务逻辑(8 端点 happy path / 状态机 / 限流逻辑保持原样)
- 不补 `real-auth-backend` §10 的单元/集成测试(后续独立 change)
- 不实现 MailSender 的 SES/SMTP 形态(后续 change)
- 不实现 JWT 签发(`JwtTokenProvider` + `AuthCookieWriter` 类存在但本 change 不强制启用)

---

## Decisions

### Decision 1: exception 构造函数 —— 新增 traceId 接受但不存储

**Context**: `AuthService` 在抛 `AccountLockedException(traceId, long)` 等时,要求构造函数能接收 `traceId`。但当前 `GlobalExceptionHandler.handleXxx(...)` 都从 MDC 自己读 traceId(`MDC.get("traceId")`),不从 exception 对象读。

**Decision**: 给 4 个 exception 各加一个**接受 traceId 但丢弃**的构造函数。理由:
- 与现有 handler 的实现兼容(无 API 改动)
- 调用方代码 `throw new AccountLockedException(traceId, retryAfterSec)` 在生产代码里自然(traceId 已在作用域内)
- 留出未来扩展空间:若想改用 exception 自带 traceId(测试时绕过 MDC),无需改调用方

```java
// AccountLockedException.java 新增
public AccountLockedException(String traceId, long retryAfterSec) {
    this(retryAfterSec > Integer.MAX_VALUE ? Integer.MAX_VALUE : (int) retryAfterSec);
}
```

```java
// RateLimitedException.java 新增
public RateLimitedException(String scope, long retryAfterMs) {
    this((int) Math.max(1L, (retryAfterMs + 999L) / 1000L));
}
```

```java
// EmailNotVerifiedException.java 新增
public EmailNotVerifiedException(String traceId) {
    super("Email not verified");
}
```

```java
// VerificationCodeExpiredException.java 新增
public VerificationCodeExpiredException(String traceId) {
    super("Verification code expired");
}
```

**Alternatives Considered**:

- 改 `AuthService` 把 traceId 从 throw 表达式里删 → **拒绝**:会让 service 层 signature 与 [real-auth-backend §R10-S1 一致性要求](../../archive/2026-08-25-auth-module/specs/auth-module/spec.md) 冲突(那个 mock 保留 traceId 是为了日志串联)
- 改 `GlobalExceptionHandler` 从 exception 读 traceId → **拒绝**:与现有实现偏离,需要 sync 改 4 个 handler,影响面更大

### Decision 2: `AuthData.of(user, traceId)` 静态工厂

**Context**: `AuthService` 5 处调用 `AuthData.of(UserVO, traceId)`。当前 `AuthData` 是 `record(UserVO user)` 无此工厂。

**Decision**: 在 record 内加静态工厂,接受 traceId 但仅构造 `new AuthData(user)`:

```java
public record AuthData(UserVO user) {
    public static AuthData of(UserVO user, String traceId) {
        return new AuthData(user);
    }
}
```

**Rationale**: 与 Decision 1 同思路 —— 不破坏 call site、可读性更好(`AuthData.of(...)` 比 `new AuthData(...)` 更显式表达「构建语义」)。

### Decision 3: 删除 3 个错误的 ratelimit 包 import

**Context**: `AuthService` 顶部有 3 个 import:
```java
import com.wanderchina.auth.ratelimit.BucketType;
import com.wanderchina.auth.ratelimit.RateLimitResult;
import com.wanderchina.auth.ratelimit.RateLimitService;
```
但这些类实际在 `com.wanderchina.auth.service` 包(与 `AuthService` 同包),`ratelimit` 子包不存在。

**Decision**: 直接删除这 3 行。Java 编译器会自动在同包内解析 `BucketType` / `RateLimitResult` / `RateLimitService`,无需 import。

**Rationale**: 
- 同包类不需 import
- 若日后真要建 `ratelimit` 子包(`real-auth-backend-rate-limiter` 等后续 change),再补 import 即可

### Decision 4: `RateLimitService` 多 catch 拆为单 catch

**Context**: 当前代码:
```java
catch (RedisConnectionFailureException | DataAccessException ex)
```
但 `RedisConnectionFailureException extends DataAccessException`,**多 catch 不允许父-子并列**(JLS §14.20.2)。

**Decision**: 改为单 catch:
```java
catch (DataAccessException ex)
```
因 `RedisConnectionFailureException` 继承自 `DataAccessException`,自动被覆盖。

**Rationale**: 等价语义、消除编译错误、无新行为。

### Decision 5: Dockerfile builder 基础镜像切换

**Context**: 当前 Dockerfile:
```dockerfile
FROM eclipse-temurin:17-jdk AS builder
...
RUN mvn -B -e -ntp dependency:go-offline
```
但 `eclipse-temurin:17-jdk` 镜像**不含 mvn**,`mvn: not found` 报错。

**Decision**: 改用 `maven:3.9-eclipse-temurin-17`(官方 Maven 镜像,含 JDK 17 + Maven 3.9):
```dockerfile
FROM maven:3.9-eclipse-temurin-17 AS builder
WORKDIR /build
COPY pom.xml .
RUN --mount=type=cache,target=/root/.m2 mvn -B -e -ntp dependency:go-offline
COPY src ./src
RUN --mount=type=cache,target=/root/.m2 mvn -B -e -ntp -DskipTests package
```

**Rationale**: 
- 一行改动,消解 ~5 分钟构建失败
- 运行时镜像仍用 `eclipse-temurin:17-jre`(最小化,不需 mvn)
- Maven 缓存挂载保留 `--mount=type=cache` pattern,二次构建速度 < 30s

### Decision 6: Windows 主机 Maven 调用方式

**Context**: 用户主机无 mvn(`/usr/bin/mvn` not found),只有 Docker。无 Maven Wrapper(`backend/mvnw` 不存在)。

**Decision**: 提供 `backend/build-jar.bat` 调用 docker run maven:

```bat
@echo off
docker run --rm ^
  -v "C:\Users\16439\wanderchina\backend:/build" ^
  -v maven-repo:/root/.m2 ^
  -w /build ^
  maven:3.9-eclipse-temurin-17 ^
  mvn -B -e -ntp -DskipTests package
```

**Rationale**:
- `maven-repo` 是命名卷,跨构建复用依赖缓存(二次构建 < 30s)
- 跳过测试(`-DskipTests`),仅产 JAR;测试后续 change 再补
- 输出到 `target/*.jar` 直接被后续 `docker run -v ...` 装载

**Alternatives Considered**:

- 让用户装本地 JDK + Maven → **拒绝**:用户主机配环境成本高、Docker 已就绪
- 直接修 `docker-compose.yml` 用 `--profile backend` → **拒绝**:该 profile 触发 `docker build`,同样会卡在 mvn 上;此 change 修 Dockerfile 后才能用
- Git Bash 直接 `docker run` → **失败**:`${PWD}` 在 Git Bash 被翻译成 `/c/...`,Docker Desktop 不认;`.bat` 走 cmd.exe 路径解析正常

---

## Risks / Trade-offs

| Risk | Impact | Mitigation |
|---|---|---|
| 5 个 exception 新构造函数被误用(传 traceId 又以为存了 traceId) | 调试时困惑 | Javadoc 明确「traceId 不存储,handler 从 MDC 读」 |
| Maven 镜像版本漂移 | 未来 Maven 4.0 可能 breaking | 当前锁定 `3.9-eclipse-temurin-17` tag,后续 change 升级 |
| `real-auth-backend` 其他未完成 task(JWT / MailSender / 测试)阻塞后续 feature | 业务功能不完整 | 每个后续能力开独立 change(`real-auth-backend-tests`、`real-auth-backend-mail-ses` 等),scope 收敛 |
| `build-jar.bat` 硬编码 Windows 路径 | 其他开发者 fork 后路径不符 | Javadoc 注明「仅本地 Windows 开发用,CI 走 Dockerfile」 |

---

## 与上游 change 的边界

| 上游 `real-auth-backend` 任务 | 本 change 处理? | 备注 |
|---|---|---|
| §3 DTO/Validation | ❌ 部分(仅 AuthData 加工厂) | 其他 DTO 已对齐 |
| §4 异常体系 + Advice | ✅ 全部对齐(exception 构造函数) | handler 不变 |
| §5 Redis 限流 | ✅ RateLimitService catch 写法对齐 | Lua 脚本、降级逻辑不变 |
| §6 JWT + Cookie | ❌ 不在本 change | JwtTokenProvider / AuthCookieWriter 类存在但本 change 不验证 e2e 是否签发 JWT(仅验证服务起得来 + /me 401) |
| §7 MailSender | ❌ 不在本 change | MailProperties / ConsoleMailSender 已存在,本 change 不验证邮件 |
| §8 Service 业务逻辑 | ✅ AuthService 编译对齐 | 业务规则不变 |
| §9 Controller | ❌ 不在本 change | AuthController / MeController 已存在 |
| §10 测试 | ❌ 不在本 change | 后续 `real-auth-backend-tests` |
| §11 监控 + 日志 | ❌ 不在本 change | Prometheus 已配 actuator endpoints,不验证 |
| §12 部署 | ✅ Dockerfile builder 修复 | docker-compose profile=backend 仍不可用(因 build 依赖后续 change) |

---

**版本**: 1.0.0
**最后更新**: 2026-08-25
**关联**: proposal.md / tasks.md / [specs/real-auth-backend-alignment/spec.md](specs/real-auth-backend-alignment/spec.md)
