# Design: real-auth-backend（后端 API 内设计决策）

> **Change**: real-auth-backend
> **Version**: 1.0.0
> **Last Updated**: 2026-08-25
> **Related**: proposal.md / tasks.md / [specs/real-auth-backend/spec.md](specs/real-auth-backend/spec.md)

---

## Context

本 change 实现 4 个 REST 端点 + 4 状态机 + 6 限流桶 + JWT cookie 颁发,服务 wanderchina 用户身份能力。**契约层**已在 [spec.md](specs/real-auth-backend/spec.md) 锁定(对齐 [auth-module v1.1.0](../archive/2026-08-25-auth-module/) mock 实现),本文档专注于**实现层**的决策:

- 后端栈选型(Java/Python/Node — 见 ADR-008)
- 数据模型(单表 vs 分表)
- 限流算法(fixed window vs sliding window vs token bucket)
- JWT 签发与验证(secret 管理 + 算法选型)
- 邮件投递抽象(开发 mock + 生产 SES)
- 错误响应统一格式(ControllerAdvice + Exception mapping)
- 事务边界与并发安全(状态机原子转换)
- 软删除 vs 硬删除策略

mock 阶段的所有行为已在 `lib/data/auth.ts` 实现过一遍,本 change 在真实持久层 + 真实网络层复现,**不引入新的业务规则**。

---

## Goals / Non-Goals

### Goals

- 4 端点契约与 spec 100% 对齐(端点 URL / 请求 schema / 响应 schema / 状态码 / headers)
- 4 状态机 + lazy unlock + 5-attempt lockout 与 mock 行为字节级一致
- 6 限流桶 per-IP + per-email,Redis 滑动窗口实现
- 401 byte-level identical 三反枚举场景
- bcrypt cost=12 密码哈希
- JWT HS256 + 15min TTL + httpOnly cookie 颁发
- SMTP 抽象 + 开发/生产双实现
- 单端点 P95 延迟 < 200ms(无外部依赖路径)
- 单元 + 集成 + 契约三层测试,关键路径覆盖率 > 80%

### Non-Goals

- 不做 refresh token rotation(后续 [auth-refresh-token](../..))
- 不做服务端 logout 黑名单(cookie TTL 15min 自然过期即可,后续 logout 时主动清除)
- 不做 resend 验证码(后续 [auth-resend-verification-code](../..))
- 不做密码找回 / OAuth / MFA
- 不做 i18n 邮件模板(本期英文即可)
- 不做 SMS 2FA / 设备指纹
- 不做 admin 后台(后续 [auth-admin-console](../..))
- 不做审计日志的 SIEM 集成(本期仅结构化日志 + 保留 30 天)

---

## Decisions

### Decision 1: 后端栈选型 — Java + Spring Boot 3.x

**Context**: 团队有 Java 背景(假设),需要严格类型 + 成熟生态。

**Decision**:

- **Spring Boot 3.2.x**(Java 17+,Jakarta EE 命名空间)
- **Spring Security 6.x**(认证 filter chain + Cookie 颁发 + CSRF)
- **Spring Data JPA + Hibernate 6**(ORM)
- **PostgreSQL 15+**(事务 + JSONB + 部分索引)
- **Redis 7+**(限流 + 后续 token 黑名单)
- **Flyway 9.x**(schema 迁移)
- **nimbus-jose-jwt 9.x**(HS256 签发与验证)
- **Jackson MixIn**(敏感字段防泄漏)
- **Micrometer + Prometheus**(metrics)

**Rationale**:

- Spring Security 原生支持 Cookie 颁发 + CSRF(后续 refresh 必备)
- @Valid 注解 + 自定义 ConstraintValidator 复用 spec §Requirement 7 的 5 条校验规则
- Flyway 迁移脚本可重放(测试 + 生产环境一致)
- Jackson MixIn 在序列化时剔除敏感字段,即便 Service 层误返也能兜底
- 项目计划文档 [README.md](../../../../README.md) §项目计划 已明确"Sprint Boot 3.2",与本决策方向一致

**Alternatives Considered**:

- FastAPI → **拒绝**:团队 Python 经验不足;Pydantic 范式与 JSR-380 不同,需手写包装层
- NestJS → **拒绝**:全栈 TypeScript 团队尚不成熟;TypeORM 成熟度不足

> 见 [ADR-008](adr/008-backend-stack.md) 详细记录(2026-08-25 ✅ Accepted)

---

### Decision 2: 单表 users(无分表)

**Context**: wanderchina MVP 阶段用户量预期 < 100k,无需分库分表。

**Decision**:

- 单表 `users` 包含 spec §6.1 所有 13 字段
- 软删除字段 `deleted_at`(nullable TIMESTAMPTZ)
- 索引:`(LOWER(email))` UNIQUE + `(status) WHERE status != 'deleted'` 部分索引
- 验证码存表内字段(不另设 `verification_codes` 表)— 简单且足够

**Rationale**:

- MVP 阶段单表查询性能足够(100k 行内)
- 验证码表内字段便于"过期清理" — `verification_code_expires_at < NOW()` 直接判过期
- 部分索引避免 `status='deleted'` 大量脏数据拖慢查询

**Alternatives Considered**:

- 分表(users + user_credentials + user_verification_codes) → **拒绝**:MVP 阶段过度设计
- 单独 audit_logs 表 → **接受(后续)** — 本期用结构化日志,后续单独 change 加表

---

### Decision 3: Redis 滑动窗口限流(非 fixed window)

**Context**: spec §Requirement 7 要求 6 个限流桶(register ip/email + verify ip/email + login ip/email),每个桶 perWindow + windowMs 不同。

**Decision**:

- Redis key: `auth:rl:{op}:{bucket_type}:{value}:{window_start}`
- 算法:滑动窗口(sliding window log)
  - 每次请求 `ZADD` 当前 timestamp 到 sorted set
  - `ZREMRANGEBYSCORE` 清理早于 (now - windowMs) 的 entry
  - `ZCARD` 获取当前窗口内请求数
  - 若 > perWindow → 返回 429 + `Retry-After`
- 原子性:Lua 脚本保证 4 步操作的原子性
- TTL:key 自动 `EXPIRE windowMs`(避免内存膨胀)

**Rationale**:

- 滑动窗口精度高(避免 fixed window 边界 burst)
- Redis 内存占用可控:每个 key 至多 perWindow 个 entry,自动过期
- Lua 脚本保证并发安全(无需 Redis Transaction)

**Alternatives Considered**:

- Fixed window counter → **拒绝**:边界 burst 风险(例如 10:59:59 5 次 + 11:00:00 5 次,瞬间 10 次)
- Token bucket → **接受备选**:内存友好但配置复杂(本期不需要 burst 容忍)
- 数据库限流(rate_limit_events 表) → **拒绝**:高并发下表锁压力大

> 见 ADR-010

---

### Decision 4: JWT HS256 + 15min TTL(httpOnly cookie)

**Context**: spec §Requirement 9 要求 token 颁发 + cookie 同步。需决定签名算法、TTL、存储位置。

**Decision**:

- **算法**:HS256(共享 secret,256-bit)
- **TTL**:900 秒(15 分钟)
- **存储**:httpOnly cookie,`Path=/`, `Secure`(生产), `SameSite=Lax`
- **claims**:
  ```json
  {
    "sub": "user-id-123",
    "email": "alice@example.com",
    "status": "active",
    "iat": 1724567890,
    "exp": 1724568790,
    "traceId": "uuid"
  }
  ```
- **secret 管理**:env var `JWT_SECRET`(生产 K8s Secret), dev 用默认值 + 启动 warning
- **Clock skew 容忍**:±30 秒

**Rationale**:

- HS256 足够(单服务签名验证,无需 RS256 跨服务)
- 15min TTL 短到减少泄漏窗口,长到不频繁登录
- `Secure` + `SameSite=Lax` 防 CSRF + 仅 HTTPS 传输
- claims 含 status 让 filter 可在请求早期判断状态机分支,无需 DB 查询(可选优化)

**Alternatives Considered**:

- RS256 → **拒绝**:无跨服务验证需求,密钥管理复杂度高
- accessToken 存 localStorage → **拒绝**:XSS 攻击面大(spec v1.1.0 已确认)
- session id 存 Redis → **接受备选**:服务端可控性更强,但增加 Redis RTT

> 见 ADR-009 (JWT secret 管理 + 轮转策略)

---

### Decision 5: 邮件投递 — MailSender 接口 + 双实现

**Context**: 开发环境无 SMTP,生产需接入 SES/SendGrid。

**Decision**:

```java
public interface MailSender {
  void send(String to, String subject, String body);
}

@Component
@Profile("dev")
class ConsoleMailSender implements MailSender {
  public void send(String to, String subject, String body) {
    log.info("[MAIL] to={} subject=\"{}\" body=\"{}\"", to, subject, body);
  }
}

@Component
@Profile("prod")
class SesMailSender implements MailSender {
  // SES SDK 调用
}
```

- 模板:`src/main/resources/templates/verify-email.html`(英文)+ 后续 i18n 抽 `MessageSource`
- 失败重试:3 次指数退避,失败后写日志告警(不阻塞注册流程)

**Rationale**:

- 接口 + profile 切换零代码修改
- 开发环境零外部依赖(无 SMTP 也能跑)
- 失败重试避免 SES 临时故障导致验证码丢失

**Alternatives Considered**:

- 单一 SES SDK 硬编码 → **拒绝**:开发环境强制连 SES
- 直接用 Spring MailSender → **接受备选**:但失去 profile 切换的灵活性

---

### Decision 6: 统一错误响应 + ControllerAdvice 兜底

**Context**: 4 端点需返回一致的 `ApiResult<T>` 错误壳。

**Decision**:

- 全局 `@RestControllerAdvice` 捕获 3 类异常:
  - `MethodArgumentNotValidException`(validation 失败) → 400 + 字段级 message
  - 自定义 `UnauthorizedException` / `AccountLockedException` / `EmailNotVerifiedException` → 401 / 423 / 403
  - 其他 `Exception` → 500 + 兜底 message + traceId
- 401 反枚举:`UnauthorizedException` 携带 traceId 参数,在 advice 中确保三态(unknown/deleted/wrong-password)字节级一致
- `Retry-After` header 在 423 / 429 由 advice 统一添加

**Rationale**:

- 单一兜底点防止 controller 漏写异常处理
- traceId 串起请求全链路(前端传入 `X-Trace-Id` → 服务端接收 → 日志 → 响应体)
- 字节级一致通过"不携带任何上下文参数"实现(traceId 是唯一变量)

**Alternatives Considered**:

- 每个 controller try/catch → **拒绝**:易遗漏
- ResponseStatusException → **拒绝**:失去统一壳格式

---

### Decision 7: 事务边界 — 状态机原子转换

**Context**: 5-attempt lockout / lazy unlock / 注册插入 都涉及多字段更新,需原子性。

**Decision**:

- Service 方法加 `@Transactional`,默认 `REQUIRED`
- 关键方法(verifyEmail / login)用 `READ_COMMITTED` 隔离级别
- `failed_login_attempts += 1` + `status = 'locked'` + `locked_until = now + 30min` 用**单条 UPDATE**:
  ```sql
  UPDATE users
  SET failed_login_attempts = failed_login_attempts + 1,
      status = CASE WHEN failed_login_attempts + 1 >= 5 THEN 'locked' ELSE status END,
      locked_until = CASE WHEN failed_login_attempts + 1 >= 5 THEN NOW() + INTERVAL '30 minutes' ELSE locked_until END,
      updated_at = NOW()
  WHERE id = ? AND status = 'active'
  ```
- 并发安全:乐观锁(`@Version` 字段)防 ABA 问题(可选 — MVP 阶段可省)

**Rationale**:

- 单条 UPDATE 保证计数 + 状态转换原子性(避免 SELECT + UPDATE 之间的 race)
- `READ_COMMITTED` 足够(spec 不要求 snapshot 隔离)
- 乐观锁增加复杂度,MVP 阶段单条 UPDATE 已能 cover 95% 场景

**Alternatives Considered**:

- `SELECT ... FOR UPDATE` + UPDATE → **拒绝**:行锁粒度粗,高并发吞吐差
- 乐观锁(@Version) → **接受备选**:准确但需前端适配 409 Conflict 重试

---

### Decision 8: 软删除 — status='deleted'(非物理删除)

**Context**: GDPR + 审计需要保留用户数据痕迹,但需对前端"已注销"语义。

**Decision**:

- 用户主动注销 → `UPDATE users SET status = 'deleted', deleted_at = NOW() WHERE id = ?`
- 所有 4 端点对 `status = 'deleted'` 用户:等价于"unknown email"(401 反枚举)
- 30 天后定时清理(`DELETE FROM users WHERE status = 'deleted' AND deleted_at < NOW() - INTERVAL '30 days'`)

**Rationale**:

- 即时满足"注销"语义(status 切换)
- 30 天宽限期允许误操作恢复
- 物理删除的不可逆性避开 GDPR 风险

**Alternatives Considered**:

- 硬删除 → **拒绝**:违反 GDPR "被遗忘权"宽限期实践
- 单独 is_deleted 布尔字段 → **拒绝**:与 status 语义重叠,双标志易脱节

---

### Decision 9: cookie Path=/ + SameSite=Lax

**Context**: cookie 颁发需确保所有 `/api/*` 共享登录态。

**Decision**:

- `Set-Cookie: accessToken=...; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=900`
- (后续) `Domain=.wanderchina.com` 若需跨子域共享(本期不需要,留 ADR-009)

**Rationale**:

- `Path=/` 让所有 `/api/auth/*` + `/api/community/*` 都能读 cookie
- `SameSite=Lax` 允许第三方链接(如邮件)跳转后保留会话(用户从邮件链接验证)

**Alternatives Considered**:

- `SameSite=Strict` → **拒绝**:第三方邮件链接登录被拒(spec §Anti-enumeration 反例)

---

### Decision 10: traceId 端到端串联

**Context**: 错误排查需要跨前后端链路追踪。

**Decision**:

- 前端生成 UUID v4,放 `X-Trace-Id` header
- 服务端接收后写入 MDC,日志自动附加
- 错误响应 `ApiResult.traceId` 字段填充该值
- Redis 限流日志含 traceId(便于排查限流触发)

**Rationale**:

- 一个 ID 串联前端→后端→日志→客户端错误展示
- 用户报障时只需提供 traceId,客服可直接定位日志

---

## Risks / Trade-offs

| Risk | Impact | Mitigation |
|---|---|---|
| Redis 故障导致限流失效 | 暴力破解攻击窗口 | 降级到 DB 限流(`rate_limit_events` 表兜底)+ 告警 |
| 邮件投递失败用户无法激活 | 用户注册流程中断 | 3 次重试 + 客服手动触发 + 后续 resend-code change |
| JWT secret 泄漏 | 所有用户 token 可伪造 | K8s Secret 加密 + 90 天轮转 + 旧 secret grace window |
| bcrypt cost=12 CPU 密集 | 高并发登录吞吐下降 | 异步 worker 线程(若需要)+ 单实例 P95 < 200ms 监控 |
| 部分索引 `WHERE status != 'deleted'` 失效(用户全 deleted) | 索引膨胀 | 30 天清理任务 |
| 软删除 30 天宽限期的法律风险 | GDPR 严格地区 | 法务 review(本期 ADR) |
| `SameSite=Lax` 仍受 CSRF | 写操作被诱导 | 后续 refresh + CSRF token(本期 GET 端点不受影响) |

---

## 与已归档 auth-module v1.1.0 mock 的边界

| mock 行为 | 真实后端实现 | 一致性保证 |
|---|---|---|
| 4 状态机 | DB `status` 字段 + 状态转换规则 | 单测覆盖所有 16 种状态转换 |
| 字节级 401 反枚举 | `UnauthorizedException` + advice 字节级构造 | 集成测试比对三态响应 |
| 6 限流桶 | Redis Lua 滑动窗口 | 集成测试跑 1000 并发 |
| 验证码生成 (`(Date.now() % 1M).padStart(6)`) | `SecureRandom.nextInt(1_000_000)` 6 位 | mock 行为保留为 dev profile 默认 |
| 控制台打印邮件 | SMTP 抽象 + console 实现(dev) | 完全一致 |
| `traceId` 用 `crypto.randomUUID()` | `UUID.randomUUID().toString()` | 完全一致 |
| **密码规则**(`≥2 种 / 8-64`) | **新规则(`大小写必须 + 8-64`)** | 单测覆盖所有 4 种边界场景 |

---

**版本**: 1.0.0
**最后更新**: 2026-08-25
**关联**: proposal.md / tasks.md / [specs/real-auth-backend/spec.md](specs/real-auth-backend/spec.md)
**ADR**: 008 (后端栈选型)/ 009 (JWT secret)/ 010 (限流算法)