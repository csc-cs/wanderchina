# Design: staging-smtp-mail

> **Change**: 2026-12-22-staging-smtp-mail
> **版本**: 1.0.0
> **最后更新**: 2026-12-22
> **关联**: [proposal.md](proposal.md) / [tasks.md](tasks.md) / [specs/staging-smtp-mail/spec.md](specs/staging-smtp-mail/spec.md)

---

## Context

`MailSender` 抽象与三实现（Console / Smtp / Ses）由 `real-auth-backend` 落地，
`MailService` 已封装异步派发 + 重试（max-attempts=3 / 指数退避）+ best-effort
（失败不阻断注册，spec §R10-S3）。2026-12-22 实测 dev 链路完全通。

**缺口**：`SmtpMailSender` 标注 `@ConfigurationProperties(prefix = "app.mail.smtp")`，
但 `application.yml` 的 staging profile 只有 `app.mail.sender-type: smtp`，
无 `app.mail.smtp.*` 配置。结果：`host` 用类字段默认 `smtp.sendgrid.net:587`，
`username`/`password` 为 null，而 `init()` 强制 `mail.smtp.auth=true` → 认证失败 →
每次注册重试 3 次后打 `MAIL_FINAL_FAILURE`，邮件实际从未投递。
用户切 staging 以为能收真邮件，实际收不到且只有 ERROR 日志能看出问题。

**核心约束**：
- 0 个新依赖（`spring-boot-starter-mail` 已在 pom.xml）
- 不破坏 dev（console）与 prod（SES）行为
- 注册 best-effort 语义不变（失败仍 200）
- 凭据不落明文、不入 git
- 不引入新 capability（这是补齐 staging 实现，非契约变更）

## 目标 / 非目标

**目标：**

- staging 启动时 SMTP 配置完整且来自环境变量
- staging 注册能把 6 位验证码真实投递到用户邮箱
- 配置缺失时启动期 fail-fast（不是运行期静默失败）
- 失败有 `MAIL_FINAL_FAILURE` 可检索日志

**非目标：**

- 不动 prod SES 链路
- 不动 dev console 行为
- 不改验证码生成/校验/过期/锁定逻辑
- 不做 HTML 邮件模板
- 不改 `MailService` 重试参数（沿用现有）

## 决策

### 决策 1：配置绑定走 `app.mail.smtp.*` + 环境变量占位，不改 @ConfigurationProperties prefix

**背景**：`SmtpMailSender` 已用 `@ConfigurationProperties(prefix = "app.mail.smtp")`，字段名
`host`/`port`/`username`/`password`/`startTls`（Spring relaxed binding 接受 `start-tls`）。
JavaMailSenderImpl 由类内 `delegate` 持有，`@PostConstruct init()` 把字段灌入 delegate。

**决策**：保持 prefix 与字段名不变，只在 `application.yml` staging 段补：
```yaml
app:
  mail:
    sender-type: smtp
    smtp:
      host: ${APP_MAIL_SMTP_HOST:smtp.sendgrid.net}
      port: ${APP_MAIL_SMTP_PORT:587}
      username: ${APP_MAIL_SMTP_USERNAME:}
      password: ${APP_MAIL_SMTP_PASSWORD:}
      start-tls: ${APP_MAIL_SMTP_START_TLS:true}
```

**理由**：改动面最小——不动 Java 绑定代码，只补配置。host / port 给合理默认值，
让本地 Mailpit 等场景无需设满 5 个变量；username / password 留空默认，交给决策 2 的启动校验兜底。

**备选方案**：
- 改用 `spring.mail.*` + Spring Boot 自动配置的 `JavaMailSender` → **拒绝**（要重写注入方式，且失去 per-profile 精确控制）
- 把凭据写死在 `application-staging.yml` → **拒绝**（明文凭据入 git，安全风险）

### 决策 2：启动期 fail-fast 只校验 username / password，不校验 host / port（统一决策）

**背景**：现有 `init()` 在 `@PostConstruct` 里设置 delegate，但不校验 username/password，
缺配置时直到第一次 send 才发现，且因 best-effort 只留下 ERROR 日志，部署者不易察觉。

**决策**：在 `SmtpMailSender.init()` 增加校验，且**只针对 username / password**——
二者任一为空时抛 `IllegalStateException("app.mail.smtp.username/password must be set in staging profile")`，阻断启动。
host / port 因有默认值（`smtp.sendgrid.net` / `587`），**不纳入 fail-fast 校验**。

**理由**：
- 这是本 change 的**统一口径**：配置层（决策 1）给 host/port 默认值、username/password 空默认；
  校验层（决策 2）只拦后者。spec 的 `缺少 SMTP 凭据时启动即失败` Scenario 与本决策完全一致——
  它只对 username/password 声明 fail-fast，对 host/port 明确声明"有默认值、不触发失败"。
- staging 是预生产环境，用户名/密码是认证必需项；缺失却静默失败会让整套注册流程不可用却难以定位。
- 用 `org.springframework.util.StringUtils.hasText()` 判断（spring-core 已随 spring-boot 引入，无新依赖）。

**备选方案**：
- 用 Spring `${VAR:?error}` 让绑定期直接报错 → **拒绝**（与决策 1 的"host/port 默认值"策略冲突，
  且报错文案是 Spring 通用格式；Java 层显式校验能给出更友好的字段名提示）
- 校验 host / port → **拒绝**（它们有合理默认值，强制注入增加部署负担且无实际收益）

### 决策 3：成功日志只记 to + subject，不记验证码正文

**背景**：`ConsoleMailSender` 把整个邮件正文（含 6 位验证码）打到日志——dev 场景可接受，
但 staging 若照做，验证码会进日志系统（ELK/CloudWatch），等于把一次性密钥落盘。

**决策**：`SmtpMailSender` 成功日志只记 `to` 与 `subject`：
`log.info("SMTP mail sent to={} subject={}", to, subject)`。现有代码已是这样，
本 change 明确固化该行为并写入 spec，防止后续有人"对齐 dev"把正文也打出来。

**理由**：验证码是 15 分钟有效的认证密钥；日志泄露扩大了攻击面。dev 打正文是为本地调试方便，
staging/prod 不应沿用。

**备选方案**：
- 三个实现统一打正文 → **拒绝**（安全退化，违反最小暴露原则）
- 完全不打日志 → **拒绝**（失去可观测性，违反 spec §邮件发送失败可观测）

### 决策 4：不新建配置 properties 类，fail-fast 放在 SmtpMailSender 内

**背景**：已有 `MailProperties`（`app.mail` 前缀）管 from/subjectPrefix/retry；
SMTP 连接参数由 `SmtpMailSender` 自己的 `@ConfigurationProperties(prefix="app.mail.smtp")` 管。

**决策**：不新建 `SmtpProperties` 类；fail-fast 校验直接放在 `SmtpMailSender.init()` 内，
用类级 `@Profile("staging")` 已保证该类只在 staging 激活，因此 init 内的校验天然只对 staging 生效。

**理由**：类级 `@Profile` 已是 profile 隔离的单一真相，无需再引入环境变量二次判断。
zero new class，符合最小改动原则。

**备选方案**：
- 新建 `SmtpProperties` + `@Validated` → **拒绝**（多一个 class，与现有绑定方式重复）

### 决策 5：不动 MailService 重试与 best-effort 语义

**背景**：`MailService.sendWithRetry()` 已实现重试 + 最终失败吞异常（spec §R10-S3 要求注册成功不依赖邮件）。

**决策**：本 change 不修改 `MailService`。staging SMTP 失败沿用现有 3 次重试与 `MAIL_FINAL_FAILURE` 日志。

**理由**：重试策略已落地；改动它属于另一个 change（如"邮件发送可观测性增强"），不在本 scope。

**备选方案**：
- 为 SMTP 单独配更激进重试 → **拒绝**（无数据支撑，YAGNI）

## 风险 / 权衡

| 风险 | 影响 | 缓解 |
|---|---|---|
| SMTP 凭据配置错误（host/port/密码） | staging 注册邮件发不出，但注册仍 200 | 启动 fail-fast + `MAIL_FINAL_FAILURE` 日志 + tasks 强制真实投递验证 |
| fail-fast 导致 staging 启动失败 | 部署者若不设 env 会启动不了 | 这是期望行为；错误信息指明缺失字段名，tasks 给出 env 清单 |
| 验证码进 staging 日志 | 安全风险 | 决策 3：成功日志只记 to/subject；spec 固化 |
| SMTP 凭据泄露/需轮换或吊销 | 攻击者可用泄露凭据发信；轮换期间邮件中断 | 凭据只从 env 注入、不入 git（spec 固化）；轮换在部署层替换 env 并重启实例，无需改代码；吊销立即撤销供应商 API key + 重启，失败期注册仍 200 但监控 `MAIL_FINAL_FAILURE` |
| 供应商速率限制/免费额度耗尽 | best-effort 下用户"注册成功但永远收不到码" | tasks 在 `backend/README.md` 补运维提示；监控 `MAIL_FINAL_FAILURE` + 供应商额度告警；这是运维配置问题，非代码缺陷 |
| `spring-boot-starter-mail` 版本兼容 | 低——已在 pom.xml 且 dev 编译通过 | tasks 编译验证 |

## 回滚方案

本 change 不改动数据库 schema，回滚不涉及数据迁移，分两种场景：

1. **代码已合并、staging 尚未部署**：直接 revert 本 change 对 `application.yml` 与
   `SmtpMailSender` 的两处改动即可；dev/prod 行为从未改变，无需额外处理。
2. **staging 已部署且出问题**（fail-fast 导致启动失败，或邮件持续发不出）：
   - 若因缺凭据启动失败 → 补齐 `APP_MAIL_SMTP_USERNAME` / `APP_MAIL_SMTP_PASSWORD` 并重启（首选）；
   - 若需立即恢复注册可用 → 临时把 `SPRING_PROFILES_ACTIVE` 切回 `dev`（走 console，验证码看日志），
     待 SMTP 配置修好再切回 staging；
   - 无需回滚数据库（`flyway_schema_history` 不受影响），也无需回滚前端。

> 注意：切回 dev 仅作应急，dev 会启用演示用户播种器且 cookie `Secure=false`，
> 不宜长时间在准生产环境使用。

## 验证策略（摘要，详见 tasks.md）

1. **编译**：`mvn clean package -DskipTests` 通过
2. **配置校验**：staging + 缺 username/password → 启动失败且报字段名；staging + 完整 env → 启动成功
3. **真投递**：用本地 Mailpit（SMTP :1025 / Web :8025）注册，收件箱拿到 6 位码
4. **闭环**：用收到的码 `POST /api/auth/verify-email` → status 变 active
5. **隔离**：dev 无 SMTP env 仍正常启动、走 console；prod 不受影响

## 与现有 capability 的关系

| real-auth-backend spec 条款 | 本 change 落地方式 |
|---|---|
| §Requirement: Mail Sender Abstraction（三实现按 profile 选择） | 沿用，不改选择逻辑 |
| §Requirement: Email + Password Registration（dev: console; prod: SES） | **MODIFIED**：补齐 staging=SMTP 分支（完整块替换） |
| §R10-S3（注册成功不依赖邮件） | best-effort 语义不变 |
| 6 位验证码 / 15 分钟过期 / 5 次锁定 | 沿用，不改 |

---

**版本**: 1.0.0
**最后更新**: 2026-12-22
**关联**: [proposal.md](proposal.md) / [tasks.md](tasks.md) / [specs/staging-smtp-mail/spec.md](specs/staging-smtp-mail/spec.md)
