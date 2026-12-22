# Spec: staging-smtp-mail（staging 真邮件发送）

## Purpose

本 capability 补齐 staging 环境的真邮件发送能力：让注册验证码在 staging 下经 SMTP 真实投递到用户邮箱，同时保持 dev 走控制台、prod 走 SES 的既有行为。现有 real-auth-backend spec 已定义 MailSender 抽象（dev=console / staging=SMTP / prod=SES），但 staging 的 `app.mail.smtp.*` 从未配置，邮件实际发不出去；本 capability 定义配置注入、真投递、失败可观测与 profile 隔离的可验证契约。

## ADDED Requirements

### Requirement: staging SMTP 配置绑定

系统在 staging profile 下必须（MUST）把 SMTP 连接参数从环境变量注入到 `app.mail.smtp.*`，且不得在 `application.yml` 中明文存放任何凭据。

#### Scenario: staging profile 持有有效 SMTP 配置

- **WHEN** 后端以 `SPRING_PROFILES_ACTIVE=staging` 启动，且已设置 `APP_MAIL_SMTP_HOST`、`APP_MAIL_SMTP_PORT`、`APP_MAIL_SMTP_USERNAME`、`APP_MAIL_SMTP_PASSWORD` 环境变量
- **THEN** `SmtpMailSender` bean 被激活（`@Profile("staging")`）
- **AND** 其 host / port / username / password 字段由上述环境变量填充
- **AND** `start-tls` 默认为 `true`（可由 `APP_MAIL_SMTP_START_TLS` 覆盖）

#### Scenario: application.yml 中无明文凭据

- **WHEN** 审查 `backend/src/main/resources/application.yml` 的 staging 段
- **THEN** 每个 `app.mail.smtp.*` 值都是环境变量占位符（形如 `${APP_MAIL_SMTP_*:...}`）
- **AND** 仓库中未提交任何用户名或密码字面量

#### Scenario: 缺少 SMTP 凭据时启动即失败

- **WHEN** 后端以 `SPRING_PROFILES_ACTIVE=staging` 启动，且 `APP_MAIL_SMTP_USERNAME` 或 `APP_MAIL_SMTP_PASSWORD` 未设置或为空
- **THEN** 应用必须启动失败（fail-fast），抛出明确的配置错误
- **AND** 错误信息必须指出缺失的配置字段名
- **AND** host / port 有合理默认值（host=`smtp.sendgrid.net`、port=`587`），不强制注入，故缺失时不应触发本失败

### Requirement: staging 真邮件投递

系统在 staging profile 下必须（MUST）通过 SMTP 把验证码邮件真实投递到收件人邮箱，投递行为沿用现有 MailService 的异步 + 重试 + best-effort 语义。

#### Scenario: staging 注册发送真实邮件

- **WHEN** 客户端在 staging 下用一个新的合法邮箱调用 `POST /api/auth/register`
- **THEN** 端点返回 `200`，且 `data.user.status === 'email_unverified'`（保持不变）
- **AND** `MailService.sendVerificationEmail()` 派发到 `SmtpMailSender`
- **AND** 收件人收到邮件，正文含 `Your WanderChina verification code is: <6位数字>`
- **AND** 邮件主题前缀为 `[WanderChina]`
- **AND** 邮件中的 6 位验证码与该用户持久化的 `verification_code` 一致

#### Scenario: staging 沿用现有重试与 best-effort 语义

- **WHEN** staging 下 SMTP 中继首次返回瞬时失败
- **THEN** `MailService` 按现有 `app.mail.retry` 配置重试（max-attempts=3，指数退避）
- **AND** 无论最终投递结果如何，注册 HTTP 响应始终为 `200`

#### Scenario: dev 与 prod 行为不变

- **WHEN** 后端以 dev profile 运行且发生注册
- **THEN** 使用 `ConsoleMailSender`，验证码只打到日志，不发起 SMTP 调用
- **WHEN** 后端以 prod profile 运行且发生注册
- **THEN** 使用 `SesMailSender`，不发起 SMTP 调用

### Requirement: 邮件发送失败可观测

系统必须（MUST）让 SMTP 投递失败可通过结构化日志被发现，且不改变注册 API 契约。

#### Scenario: 最终失败留下可检索错误

- **WHEN** staging 下所有 SMTP 重试均失败
- **THEN** 输出包含 `MAIL_FINAL_FAILURE` 标记的 `ERROR` 日志，含 to / subject / attempts / cause
- **AND** 注册仍返回 `200`（best-effort，遵循 real-auth-backend spec §R10-S3）

#### Scenario: 成功日志不含验证码

- **WHEN** staging 下 `SmtpMailSender.send()` 成功
- **THEN** 只记录收件人与主题的 `INFO` 日志
- **AND** 不把 6 位验证码写入日志（避免一次性密钥泄露）

### Requirement: profile 隔离

系统必须（MUST）保证 SMTP 配置与激活只对 staging profile 生效。

#### Scenario: dev profile 不加载 SMTP 配置

- **WHEN** 后端以 dev profile 启动，且未设置任何 `APP_MAIL_SMTP_*` 环境变量
- **THEN** 应用启动成功
- **AND** 不创建 `SmtpMailSender` bean
- **AND** 注册时不发起 SMTP 连接

#### Scenario: staging profile 不播种演示数据

- **WHEN** 后端以 staging profile 启动
- **THEN** dev 演示用户播种器（`DemoUserSeeder`，`@Profile("dev")`）不激活

## MODIFIED Requirements

### Requirement: Email + Password Registration

系统必须（MUST）允许访客用邮箱和密码注册。端点必须（MUST）校验邮箱格式与密码强度（遵循 [Requirement: Password Rule](#requirement-password-rule)），生成 6 位数字验证码，以 `status='email_unverified'` 持久化用户，并通过 `MailSender` 抽象触发邮件投递。端点必须对新邮箱和已存在邮箱返回字节级一致的 200（反枚举）。

#### Scenario: New Email Registration

- **WHEN** 客户端发送 `POST /api/auth/register`，携带 `{ email: "alice@example.com", password: "ValidPass1" }`（格式合法 + 满足密码规则），且该邮箱不在用户库中
- **THEN** HTTP 状态为 `200`
- **AND** `data.user.status === 'email_unverified'`
- **AND** 使用 `SecureRandom` 生成 6 位数字验证码，并以 `expires_at = now + 15 minutes` 持久化
- **AND** 调用 `MailSender.send(to="alice@example.com", subject="Verify your email", body="Your code is <code> (15 minutes)")`，按 profile 派发：dev=控制台日志；staging=SMTP 真投递；prod=SES
- **AND** 用户行以 `password_hash = bcrypt(password, cost=12)` 插入

#### Scenario: Existing Email Anti-enumeration

- **WHEN** 客户端用一个已存在的邮箱（任意状态：`active` / `locked` / `email_unverified` / `deleted`）发送 `POST /api/auth/register`
- **THEN** HTTP 状态为 `200`（静默成功）
- **AND** `data.user` 反映该用户当前状态（无状态变更）
- **AND** `password_hash` 不更新（保留原密码）
- **AND** 不生成新验证码
- **AND** 不发邮件
- **AND** 响应体形状与全新注册字节级一致（`user.status` 除外）

#### Scenario: Invalid Email Format Returns 400

- **WHEN** 客户端提交的 payload 中 `email` 为空、超过 255 字符，或不满足 `^[^\s@]+@[^\s@]+\.[^\s]+$`
- **THEN** HTTP 状态为 `400`
- **AND** `message` 指明失败字段，例如 `"email: must be a well-formed email address"`
- **AND** 不创建或修改任何用户行
- **AND** 不发邮件

#### Scenario: Weak Password Returns 400

- **WHEN** 客户端提交的 `password` 违反 [Password Rule](#requirement-password-rule)（缺大写、缺小写，或长度超出 [8, 64]）
- **THEN** HTTP 状态为 `400`
- **AND** `message` 指明失败规则，例如 `"password: must contain at least one uppercase letter and one lowercase letter, length must be 8 to 64"`
- **AND** 不创建用户行

#### Scenario: Email Normalization

- **WHEN** 客户端提交混合大小写或带首尾空格的邮箱，例如 `"  Alice@Example.COM  "`
- **THEN** 存储前对 `email` 执行 `trim()` + `toLowerCase()`
- **AND** 重复检测大小写不敏感

#### Scenario: Rate Limited Returns 429

- **WHEN** 1 小时内同一 IP 发起超过 5 次注册请求
- **OR** 1 小时内针对同一邮箱发起超过 3 次注册请求
- **THEN** HTTP 状态为 `429`
- **AND** `Retry-After` 头指示桶重置前的秒数（整数 ≥ 1）
- **AND** 响应体为 `{ code: 429, message: "Too many requests", data: null, traceId: ... }`

#### Scenario: Validation Errors Are Field-Level

- **WHEN** `email` 与 `password` 均无效
- **THEN** 只报告第一个校验错误（每请求单错误，不聚合）
- **AND** 校验顺序为：邮箱格式 → 密码规则 → 限流 → 业务逻辑

---

**版本**: 1.0.0
**最后更新**: 2026-12-22
**关联**: [proposal.md](../../../proposal.md) /
  [real-auth-backend spec](../../../../specs/real-auth-backend/spec.md) §Requirement: Email + Password Registration
**适用代码**: `backend/src/main/resources/application.yml`、
  `backend/src/main/java/com/wanderchina/auth/service/SmtpMailSender.java`、
  `backend/src/main/java/com/wanderchina/auth/service/MailService.java`
