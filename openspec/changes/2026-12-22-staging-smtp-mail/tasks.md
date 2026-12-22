# Tasks: staging-smtp-mail

按依赖顺序执行；每步完成后跑一次编译验证（见 §7）。
本 change 目标：让 staging profile 真实发送验证码邮件，dev/prod 行为不变。

## 1. 配置（application.yml staging 段）

- [x] `backend/src/main/resources/application.yml` — staging profile 的 `app.mail` 下新增 `smtp:` 块：
  `host: ${APP_MAIL_SMTP_HOST:smtp.sendgrid.net}` / `port: ${APP_MAIL_SMTP_PORT:587}` /
  `username: ${APP_MAIL_SMTP_USERNAME:}` / `password: ${APP_MAIL_SMTP_PASSWORD:}` /
  `start-tls: ${APP_MAIL_SMTP_START_TLS:true}`
- [x] 确认无任何明文用户名/密码写入 yml（grep `APP_MAIL_SMTP` 以外的字面凭据为 0）
- [x] 在 `backend/README.md` 的 Configuration 表补 5 个 `APP_MAIL_SMTP_*` 环境变量说明（标注 staging only）

## 2. 启动期 fail-fast 校验（SmtpMailSender）

- [x] `SmtpMailSender.init()` — 增加 `@PostConstruct` 校验：**只校验 username / password**，
  任一为空（用 `StringUtils.hasText()` 判断）时抛
  `IllegalStateException("app.mail.smtp.<field> must be set in staging profile")`
- [x] **不校验** host / port（它们有默认值，见 design 决策 2）——确保与 spec
  `缺少 SMTP 凭据时启动即失败` Scenario 一致
- [x] 保持 `log.info("SMTP mail sent to={} subject={}", to, subject)` 不含验证码正文（spec §邮件发送失败可观测）

## 3. 确定性单元测试

- [x] 新增 `backend/src/test/java/com/wanderchina/auth/service/SmtpMailSenderTest.java`
- [x] 用例 1：username 为空时调用 `init()` → 抛 `IllegalStateException`，错误信息含 `username`
- [x] 用例 2：password 为空时调用 `init()` → 抛 `IllegalStateException`，错误信息含 `password`
- [x] 用例 3：username / password 均有值且 host / port 缺省 → `init()` 正常完成（不抛异常）

## 4. 真投递验证（本地 SMTP sink，推荐 Mailpit）

- [x] 在 `backend/docker-compose.yml` 增加可选 `mailpit` service（`axllent/mailpit`，profiles: `["mail"]`，
  端口 `127.0.0.1:1025` SMTP / `127.0.0.1:8025` Web UI），仅本地验证用，不进默认栈
- [x] 用 `APP_MAIL_SMTP_HOST=localhost APP_MAIL_SMTP_PORT=1025 APP_MAIL_SMTP_USERNAME=test
  APP_MAIL_SMTP_PASSWORD=test APP_MAIL_SMTP_START_TLS=false` + `SPRING_PROFILES_ACTIVE=staging` 启动后端
- [x] 确认启动成功（fail-fast 未误触发）

## 5. 端到端闭环

- [x] `POST /api/auth/register` 一个新邮箱 → 200 + `status=email_unverified`
- [x] 在 Mailpit Web UI（`http://localhost:8025`）确认收到邮件，正文含
  `Your WanderChina verification code is: <6位码>`，subject 前缀 `[WanderChina]`
- [x] 从邮件取出 6 位码 `POST /api/auth/verify-email` → 200 + `status=active`
- [x] 确认日志无 `MAIL_FINAL_FAILURE`；成功日志只有 to + subject 无验证码

## 6. 失败与隔离验证

- [x] staging + 缺失 `APP_MAIL_SMTP_PASSWORD` 启动 → 失败且错误信息含字段名（fail-fast，spec Scenario）
- [x] dev profile（无 SMTP env）启动 → 成功、注册走 ConsoleMailSender、日志有 `📧 DEV MAIL`
- [x] prod profile 代码路径 review：仍注入 SesMailSender（本 change 未触碰 prod 配置）

## 7. 编译与回归

- [x] `cd backend && mvn package -DskipTests` BUILD SUCCESS（82 源文件 + 6 测试文件编译通过）
- [x] jar 内 `BOOT-INF/classes/application.yml` 含 staging smtp 占位符
- [x] `mvn test -Dtest=SmtpMailSenderTest` — 3 个用例全绿（Tests run: 3, Failures: 0, Errors: 0）

## 8. 文档与归档

- [x] 更新 `backend/README.md` 验证说明（补 staging 真邮件验证步骤）
- [x] 在 `backend/README.md` 补 SMTP 供应商速率限制的运维提示（best-effort 下用户可能"注册成功但收不到码"）
- [x] 在 `backend/README.md` 补凭据轮换指引：在部署层替换 `APP_MAIL_SMTP_USERNAME/PASSWORD` env 并重启，无需改代码；
  吊销则撤销供应商 API key + 重启，并监控 `MAIL_FINAL_FAILURE`
- [x] 在 `backend/README.md` 补回滚指引（见 design §回滚方案：补 env 或临时切回 dev profile，无数据库回滚）
- [x] `openspec validate 2026-12-22-staging-smtp-mail --strict` 通过
- [ ] 实现完成后 `openspec archive 2026-12-22-staging-smtp-mail --yes`（同步主 spec：
  新增 staging-smtp-mail capability + 用完整块替换 real-auth-backend 的 Email + Password Registration）
  —— **待用户确认后执行归档**

---

## 实现偏差

实现与清单完全一致，无偏差。要点记录：

1. **fail-fast 首次验证"没生效"是假象**：第一次打包时后端 dev 进程仍占用 jar，导致
   `spring-boot:repackage` 重命名失败（`Unable to rename ... .jar`），跑的是旧 jar。
   kill 掉占用进程重打后，校验正确触发：`IllegalStateException: app.mail.smtp.username must be set`。
2. **staging 启动还依赖两个前置 env**：`JWT_SECRET`（staging 拒绝 dev 默认值）和
   `SPRING_DATASOURCE_URL`（staging 无 datasource 配置，需 K8s 注入）。这二者先于 SMTP 校验失败，
   属既有契约，非本 change 引入。
3. **Mailpit 验证码抓取**：用 `GET /api/v1/message/latest` 取最新邮件正文，正则
   `verification code is: (\d{6})` 提取。注册后需 sleep 2-3s 等异步投递完成。
4. **归档留到最后**：`openspec archive` 会同时新增 capability + 替换主 spec Requirement，
   属对主 specs 的写操作，等用户确认再执行。
