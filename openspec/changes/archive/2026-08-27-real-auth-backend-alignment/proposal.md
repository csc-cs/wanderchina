# Proposal: real-auth-backend-alignment（后端实现 ↔ spec 对齐）

> **Change**: real-auth-backend-alignment
> **Version**: 1.0.0
> **Last Updated**: 2026-08-25
> **Priority**: P0（阻塞 `auth-frontend-prod` e2e 验证）
> **Workload**: ~0.3 人天（纯对齐，无新业务逻辑）
> **Related**: design.md / tasks.md / [specs/real-auth-backend-alignment/spec.md](specs/real-auth-backend-alignment/spec.md)
> **上游**: [real-auth-backend (Draft,未归档)](../real-auth-backend/) — proposal/design/tasks 完整,但实现代码与 tasks.md 标注的完成项不一致
> **下游**: 解除 [auth-frontend-prod](../auth-frontend-prod/) e2e 验证阻塞

---

## Why

[real-auth-backend](../real-auth-backend/) 的 `tasks.md` 标注了大量完成项（如 §4 异常体系标 [x]、§3 DTO/Validation 标 [x]、§8 Service 层 [ ] 未开始），但实际 `backend/` 目录下的 Java 源码在执行 `mvn compile` 时报 **19+ 编译错误**,分布在 5 个文件:

```
AuthService.java                  (3 ratelimit 包 import + 5 处 AuthData.of 调用)
RateLimitService.java             (1 多 catch 子类不合法)
AccountLockedException.java       (缺少 traceId+long 构造函数)
RateLimitedException.java         (缺少 scope+retryAfterMs 构造函数)
EmailNotVerifiedException.java    (缺少 traceId 构造函数)
VerificationCodeExpiredException.java (缺少 traceId 构造函数)
AuthData.java                     (缺少 of(user, traceId) 工厂)
```

**根因**:实现作者在产出 `tasks.md` 时,把 §4 的「标 [x]」当作了「代码可用」的承诺,但实际只完成了部分 boilerplate(类壳、`GlobalExceptionHandler` 已就绪),`AuthService` 编排层根本没与已有的 exception / dto 类型对齐。

**为什么这是独立 change(不是 `real-auth-backend` 内部修复)**:

- `real-auth-backend` 是 14 阶段 ~3 人天的大型 change,**当前阻塞的不只是 e2e**,还有 ~10 个未完成 task(单元/集成测试、MailSender 实现、JWT 实现、MailProperties 等)。
- 本 change **只做最小对齐**(让 `mvn compile` 通过、`mvn spring-boot:run` 能起服务、`/api/auth/me` 返 401),不动业务规则、不写测试、不接 SES。
- 这样 e2e 验证可独立推进,`real-auth-backend` 后续补齐测试 / MailSender / K8s 部署时,再开新 change(`real-auth-backend-tests`、`real-auth-backend-deploy` 等)。

**业务影响**:

- 前端 `auth-frontend-prod` change 4 件套已完成、`tsc --noEmit` 通过、`npm run build` 通过,**所有代码已就绪**。
- 但前端 `lib/api/auth.ts` 调的是真实后端(`/api/auth/me` → `http://localhost:8080/api/auth/me`),后端跑不起来,前端联通验证只能停在「mock tree-shake + bundle size」层面。
- 本 change 解锁 e2e。

---

## What Changes

| 动作 | 路径 |
|---|---|
| **修改** | `backend/src/main/java/com/wanderchina/auth/exception/AccountLockedException.java` — 新增 2 参构造函数 |
| **修改** | `backend/src/main/java/com/wanderchina/auth/exception/RateLimitedException.java` — 新增 2 参构造函数 |
| **修改** | `backend/src/main/java/com/wanderchina/auth/exception/EmailNotVerifiedException.java` — 新增 1 参构造函数 |
| **修改** | `backend/src/main/java/com/wanderchina/auth/exception/VerificationCodeExpiredException.java` — 新增 1 参构造函数 |
| **修改** | `backend/src/main/java/com/wanderchina/auth/dto/AuthData.java` — 新增 `of(user, traceId)` 静态工厂 |
| **修改** | `backend/src/main/java/com/wanderchina/auth/service/AuthService.java` — 删除 3 个坏 import |
| **修改** | `backend/src/main/java/com/wanderchina/auth/service/RateLimitService.java` — 拆分多 catch 为单 catch |
| **修改** | `backend/Dockerfile` — builder 基础镜像从 `eclipse-temurin:17-jdk` 改为 `maven:3.9-eclipse-temurin-17`(后者含 mvn) |
| **新增** | `backend/build-jar.bat` — Windows 主机调用 docker run maven 的快捷脚本 |

> **本 change 范围**:7 个 Java 文件纯对齐 + Dockerfile 修补。**无业务规则变动、无 API 契约变动、无 schema 变动。**

---

## Capabilities

### Modified Capabilities

| ID | 改动 |
|---|---|
| `real-auth-backend` | **隐式改动**:仅文件层面对齐(`AuthService` 调用栈与现有 exception/dto 类型一致),不引入新 Requirements |

### Out of Scope(本 change 不包含)

- `real-auth-backend` §6 (JWT 实现)、§7 (MailSender 实现)、§10 (单元/集成测试)、§11 (Prometheus)、§12 (K8s 部署)
- API 契约变更(端点 URL / 请求 schema / 响应 schema / 状态码 / headers 不变)
- 数据库 schema 变更
- 前端任何文件(`auth-frontend-prod` change 已自洽)

---

## Impact

**修改文件清单**(7 个 .java + 2 个构建脚本):

```
backend/src/main/java/com/wanderchina/auth/
├── exception/
│   ├── AccountLockedException.java          (+9 行构造函数)
│   ├── RateLimitedException.java            (+9 行构造函数)
│   ├── EmailNotVerifiedException.java       (+6 行构造函数)
│   └── VerificationCodeExpiredException.java (+6 行构造函数)
├── dto/
│   └── AuthData.java                        (+7 行静态工厂)
└── service/
    ├── AuthService.java                     (-3 行坏 import)
    └── RateLimitService.java                (-1 行 import + 改 catch 写法)

backend/
├── Dockerfile                               (builder 基础镜像切换)
└── build-jar.bat                            (新增,本地构建用)
```

**无新增依赖**。

**无 API 契约变动**(`GlobalExceptionHandler` 仍读 MDC 的 traceId,新构造函数只是接受并丢弃 traceId 参数)。

**无数据库 schema 变动**。

---

## 团队评审清单(Acceptance Criteria)

### 编译 ✅

- [ ] `mvn -B -e -ntp compile` 在空环境下成功,0 错误
- [ ] 警告仅来自第三方库,非业务代码

### 启动 ✅

- [ ] `mvn -B spring-boot:run -Dspring-boot.run.profiles=dev` 成功启动
- [ ] `GET /actuator/health` 返 200
- [ ] `GET /api/auth/me` 返 401(未带 cookie)
- [ ] `POST /api/auth/register` 接受合法请求(200),返回 user,console 打印验证码
- [ ] Database Flyway V1 + V2 迁移成功,`users` / `rate_limit_events` 两表创建

### e2e 解锁 ✅

- [ ] 前端 `http://localhost:3000/register` 提交,后端 console 出现 `[MAIL] to=...` 日志
- [ ] 前端 `/verify-email` 提交后,后端 `users.status` 由 `email_unverified` → `active`
- [ ] 前端 `/login` 成功后,Response header 含 `Set-Cookie: accessToken=...; HttpOnly; ...`
- [ ] 前端 `Headers` 显示用户头像 + email
- [ ] 刷新页面后仍登录态(`/me` 200)

### OpenSpec ✅

- [ ] `openspec validate real-auth-backend-alignment --strict` 通过
- [ ] e2e 全绿后,本 change 与 `auth-frontend-prod` 一并归档:`openspec archive real-auth-backend-alignment --yes` + `openspec archive auth-frontend-prod --yes`

---

**版本**: 1.0.0
**最后更新**: 2026-08-25
**关联**: [real-auth-backend (上游 Draft)](../real-auth-backend/) → 本 change → 解除 [auth-frontend-prod](../auth-frontend-prod/) e2e 阻塞
