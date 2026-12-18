# Tasks: fix-auth-success-envelope

> **Change**: fix-auth-success-envelope
> **Version**: 1.0.0
> **Last Updated**: 2026-08-27
> **Related**: [proposal.md](proposal.md) / [design.md](design.md) / [specs/fix-auth-success-envelope/spec.md](specs/fix-auth-success-envelope/spec.md)
> **前置依赖**: backend 已经在 `localhost:8080` 跑起来（`docker ps | grep wanderchina-backend` 确认 Up）

> **状态标记**: `[x]` = 已完成；`[ ]` = 待办

---

## 1. 后端 controller 修改

- [x] 1.1 读 [`backend/src/main/java/com/wanderchina/auth/web/AuthController.java`](../../backend/src/main/java/com/wanderchina/auth/web/AuthController.java) 确认 3 个 success 方法签名
- [x] 1.2 读 [`backend/src/main/java/com/wanderchina/auth/web/MeController.java`](../../backend/src/main/java/com/wanderchina/auth/web/MeController.java) 确认 1 个 success 方法签名
- [x] 1.3 读 [`backend/src/main/java/com/wanderchina/auth/dto/ApiResult.java`](../../backend/src/main/java/com/wanderchina/auth/dto/ApiResult.java) 确认 `ApiResult.ok(data, traceId)` factory 存在
- [x] 1.4 读 [`backend/src/main/java/com/wanderchina/auth/exception/GlobalExceptionHandler.java`](../../backend/src/main/java/com/wanderchina/auth/exception/GlobalExceptionHandler.java) 拿到 UUID fallback 模板
- [x] 1.5 `AuthController.java` import 加 `com.wanderchina.auth.dto.ApiResult` + `java.util.UUID`
- [x] 1.6 `AuthController.java` `register` 方法 `return data;` → `return ApiResult.ok(data, traceId);`
- [x] 1.7 `AuthController.java` `verifyEmail` 方法同上
- [x] 1.8 `AuthController.java` `login` 方法同上
- [x] 1.9 `AuthController.java` `currentTraceId()` 加 UUID fallback（仿 GlobalExceptionHandler）
- [x] 1.10 `MeController.java` import 加 `com.wanderchina.auth.dto.ApiResult` + `java.util.UUID`
- [x] 1.11 `MeController.java` `me()` 方法 `return data;` → `return ApiResult.ok(data, traceId);`
- [x] 1.12 `MeController.java` `currentTraceId()` 加 UUID fallback

## 2. 重建后端 + 重启容器

- [ ] 2.1 `cd backend && mvn clean package -DskipTests` BUILD SUCCESS（确认编译过、java 改动有效）
- [ ] 2.2 `docker compose --profile backend up -d --build` 重建镜像 + 重启容器
- [ ] 2.3 等待 ~25s backend 启动完成（`docker logs wanderchina-backend --tail 5` 看 `Started ... in X seconds`）

## 3. curl 验证（4 端点 success 全部 envelope）

- [ ] 3.1 拿新注册用户的 verification code：`docker logs wanderchina-backend --since 1m | grep "verification code is"` → 6 位
- [ ] 3.2 `POST /api/auth/register` 用新 email → 期望 `{code:200, message:"OK", data:{user:{...}}, traceId:"..."}`
- [ ] 3.3 用 3.1 拿到的 code 调 `POST /api/auth/verify-email` → 期望 envelope + user.status='active'
- [ ] 3.4 `POST /api/auth/login` 拿 cookie，期望 envelope + `Set-Cookie: accessToken=...` header
- [ ] 3.5 `GET /api/auth/me` 带 3.4 cookie → 期望 envelope
- [ ] 3.6 `X-Trace-Id: round-trip-test-007` round-trip：发 header，响应 body `traceId === "round-trip-test-007"`

## 4. 错误路径回归（确保 fix 没破坏错误路径）

- [ ] 4.1 `POST /api/auth/register` 重复 email → 仍 envelope（200，不是 4xx 但 anti-enumeration 是 200）
- [ ] 4.2 `POST /api/auth/login` 错误密码 → 401 envelope，body 与未知 email / 已删除用户 byte-identical
- [ ] 4.3 `POST /api/auth/register` 无效 email 格式 → 400 envelope，`message` 含 "email:" 前缀
- [ ] 4.4 `GET /api/auth/me` 无 cookie → 401 envelope，body 与 invalid token byte-identical

## 5. OpenAPI spec 自动验证

- [ ] 5.1 `curl http://localhost:8080/v3/api-docs | python -c "import sys,json; d=json.load(sys.stdin); print(json.dumps(d['paths']['/api/auth/register']['post']['responses']['200']['content']['application/json']['schema'], indent=2))"`
- [ ] 5.2 期望 schema 含 `properties: { code, message, data, traceId }`（envelope 而非裸 AuthData）
- [ ] 5.3 4 个 endpoint 都验（register / verify-email / login / me）

## 6. 前端零修改确认

- [x] 6.1 `git diff --stat HEAD -- app lib components types` 输出空（确认前端未改）
- [ ] 6.2 （可选）`npm run dev` 走 register → verify → login → me，AuthProvider.user 应有值；`signIn(res.body.data.user)` 真正生效

## 7. 归档

- [x] 7.1 把 `openspec/changes/fix-auth-success-envelope/specs/fix-auth-success-envelope/spec.md` 复制到 `openspec/specs/fix-auth-success-envelope/spec.md`（项目惯例，spec apply）
- [ ] 7.2 commit（精确路径，禁止 `git add .`）：
  ```bash
  git add openspec/changes/fix-auth-success-envelope/ \
          openspec/specs/fix-auth-success-envelope/ \
          backend/src/main/java/com/wanderchina/auth/web/AuthController.java \
          backend/src/main/java/com/wanderchina/auth/web/MeController.java && \
  git commit -m "fix(auth): wrap 4 endpoint success responses in ApiResult envelope

  - AuthController: register/verifyEmail/login return ApiResult.ok(data, traceId)
  - MeController: me() returns ApiResult.ok(data, traceId)
  - Both controllers: currentTraceId() falls back to UUID when MDC empty
    (matches GlobalExceptionHandler; defensive against missing TraceIdFilter)
  - Spring's default 200 + JSON serialization handles the envelope
  - Frontend unchanged: all 6 consumers already expect envelope shape;
    previously they silently saw data=undefined on success (HTTP 200 but
    no user set). Now signIn() receives the real AuthData.
  - springdoc /v3/api-docs auto-reflects new response schema"
  ```
- [ ] 7.3 不归档 change 目录——保留作为历史（项目惯例，已应用的 change 留在 changes/）

---

## 工作量估算

- **阶段 1（修改）**：~0.05 人天（6 行 controller + 2 行 helper fallback）
- **阶段 2（重建 + 重启）**：~0.05 人天（mvn + docker 重启）
- **阶段 3（curl 验证）**：~0.05 人天（4 端点 + round-trip）
- **阶段 4（错误路径回归）**：~0.05 人天（4 错误码 envelope 不变）
- **阶段 5（OpenAPI 自动验证）**：~0.02 人天（curl 验 schema）
- **阶段 6（前端确认）**：~0.02 人天（git diff --stat 应空）
- **阶段 7（commit + apply）**：~0.02 人天
- **合计**：~0.25 人天（与 proposal.md 工作量估算一致）

## 任务依赖关系

```
阶段1 → 阶段2 → 阶段3 → 阶段4 → 阶段5 → 阶段6 → 阶段7
       ↓
   失败则回到阶段1
```

---

**版本**: 1.0.0
**最后更新**: 2026-08-27
**关联**: [proposal.md](proposal.md) / [design.md](design.md) / [specs/fix-auth-success-envelope/spec.md](specs/fix-auth-success-envelope/spec.md)