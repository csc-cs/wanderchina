# Change: staging SMTP 真邮件发送（staging-smtp-mail）

## Why

当前后端 `dev` profile 使用 `ConsoleMailSender`，注册验证码**只打到控制台日志、不发真邮件**——
2026-12-22 实测确认：`POST /api/auth/register` 返回 200，`ConsoleMailSender` 打印
`Your WanderChina verification code is: 005726`，用户无法从邮箱收到验证码，
在页面上无法自助完成邮箱验证。

三个 `MailSender` 实现（Console / Smtp / Ses）与 profile 选择逻辑**已经存在**
（`MailSender`、`MailService` 的异步派发 + 重试 + best-effort 均已落地），
但 staging 的真邮件链路从未打通：`SmtpMailSender` 用
`@ConfigurationProperties(prefix = "app.mail.smtp")` 绑定
host/port/username/password/startTls，而 `application.yml` 的 `staging` profile
**只设置了 `app.mail.sender-type: smtp`，没有任何 `app.mail.smtp.*` 配置**——
username/password 为 null，`init()` 里 `mail.smtp.auth=true` 会导致认证失败。
按现有代码直接切 staging，注册接口虽返回 200（best-effort），但邮件实际发不出去，
只会在日志里留下 `MAIL_FINAL_FAILURE`。

本 change 只产出 OpenSpec 文档作为后续实现契约，**不在本 change 写任何后端代码**。

## What Changes

新增 capability **staging-smtp-mail**，定义在
`openspec/changes/2026-12-22-staging-smtp-mail/specs/staging-smtp-mail/spec.md`：

- **ADDED** `### Requirement: staging SMTP 配置绑定` — `app.mail.smtp.*` 必须由环境变量注入；凭据缺失时启动即失败
- **ADDED** `### Requirement: staging 真邮件投递` — staging 下注册验证码经 SMTP 真实投递到用户邮箱
- **ADDED** `### Requirement: 邮件发送失败可观测` — 失败不改注册 200，但留下可检索的 ERROR 日志
- **ADDED** `### Requirement: profile 隔离` — dev 保持 console、prod 保持 SES，staging 改动不外溢
- **MODIFIED**（完整块替换）[`real-auth-backend/spec.md §Requirement: Email + Password Registration`](../../specs/real-auth-backend/spec.md) —
  把 `Scenario: New Email Registration` 中 `MailSender.send` 的派发说明从
  `(dev: console log; prod: SES)` 补齐为
  `(dev=控制台; staging=SMTP 真投递; prod=SES)`。
  delta spec 的 `## MODIFIED Requirements` 段包含该 Requirement 的**完整块**（全部 7 个 Scenario），
  archive 时会整体替换主 spec 同名 Requirement，不会丢失其余 Scenario。

## Impact

- **配置**：`backend/src/main/resources/application.yml` 的 `staging` profile 增加
  `app.mail.smtp.host/port/username/password/start-tls`，全部走 `${ENV}` 注入，不落明文
- **代码**：`SmtpMailSender` 补 `@PostConstruct` 启动期校验（fail-fast），
  并明确 host/port 用默认值、username/password 必填的边界（详见 design.md）
- **验证工具**：在 `backend/docker-compose.yml` 增加一个可选 `mailpit` service
  （profile=`mail`，SMTP `:1025` / Web `:8025`），仅用于本地真投递验证，不进默认启动栈
- **依赖**：无新增运行时依赖；`spring-boot-starter-mail` 已在 `pom.xml`
- **数据迁移**：无
- **回滚**：见 design §回滚方案。简版：还原 `application.yml` staging 段 +
  `SmtpMailSender` 改动即可；dev/prod 不受影响。若 staging 已部署且 fail-fast 导致启动失败，
  立即补齐缺失的 `APP_MAIL_SMTP_USERNAME/PASSWORD` 或临时回退到 console profile，无需回滚数据库
- **运维**：SMTP 凭据的轮换/吊销属部署配置变更（不落代码）；供应商速率限制下 best-effort
  会表现为"注册成功但收不到码"，需监控 `MAIL_FINAL_FAILURE` 日志（详见 design §风险/权衡）
- **API**：无端点变更；注册/验证端点契约不变（成功仍 200、best-effort 语义不变）

## 关联

- [`spec.md`](./specs/staging-smtp-mail/spec.md) — 本 change 的成品 spec（含 ADDED + MODIFIED 两类 delta）
- [`design.md`](./design.md) — 关键设计决策
- [`tasks.md`](./tasks.md) — 实现任务清单
- [`real-auth-backend/spec.md`](../../specs/real-auth-backend/spec.md) —
  §Requirement: Email + Password Registration（MODIFIED 的目标）
- [`backend-conventions.md`](../../conventions/backend-conventions.md) — §4 异常处理 / §6 命名
