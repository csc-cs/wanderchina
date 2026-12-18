# Proposal: auth-frontend-prod（前端认证切换到真实后端）

> **Change**: auth-frontend-prod
> **Version**: 1.0.0
> **Last Updated**: 2026-08-25
> **Priority**: P0
> **Workload**: ~1.7 人天(前端 ~1.5 + 后端联调 ~0.2)
> **Related**: design.md / tasks.md / [specs/auth-frontend-prod/spec.md](specs/auth-frontend-prod/spec.md)
> **上游**: [real-auth-backend v1.0.0](../real-auth-backend/) (Spring Boot 后端 4 端点已就绪)
> **下游**:
> - `auth-cookie-path-refinement` — `Path=/` cookie 路径细粒度拆分
> - `auth-refresh-token` — refresh token + rotation
> - `auth-logout-blacklist` — 服务端 token 黑名单 + `/logout` 端点
> - `auth-resend-code` — `/api/auth/resend-code` 端点
> - `auth-profile-sync` — OAuth profile 同步

---

## Why

当前前端 `lib/api/auth.ts` 调用 `lib/data/auth.ts`(531 行 in-memory mock)。**所有认证状态都活在浏览器进程里**——刷新即丢失、换浏览器失效、多设备不同步、无法记录真实失败日志。这无法支撑以下场景:

1. **真实多用户**:任何用户在自己浏览器里打开 demo 账号 `demo@wanderchina.com / Demo1234!` 都能登(因为 mock 是内存共享)
2. **真实邮件投递**:验证码靠 `console.info('[MAIL] to=...')` 模拟,生产环境必须走 SES/SMTP
3. **跨设备会话**:手机登录后 PC 无法同步
4. **安全审计**:失败登录 / IP 异常 / 暴力破解无法记录
5. **6 限流桶**:mock 是 per-tab 计数,真实限流必须是 per-IP + per-email 分布式
6. **JWT 颁发**:mock 的 `mock-jwt-${user.id}-${Date.now()}` 是任何持有者都能伪造的字符串

**为什么这是独立 change 而非合并入 real-auth-backend**:

- `real-auth-backend` 是**后端** spec(Java/Spring Boot,OpenAPI 契约),与前端解耦
- 本 change 是**前端** spec(Next.js 客户端实现),与 UI/UX/状态管理耦合
- 拆分后:后端 PR 可以独立 review / test / deploy,前端 PR 可以独立 review / test / deploy
- 业务逻辑(`register` / `verifyEmail` / `login` 页面)零修改,因为 mock-first 阶段已对齐契约

---

## What Changes

### 新建

| 路径 | 用途 |
|---|---|
| `openspec/changes/auth-frontend-prod/proposal.md` | 本文件 |
| `openspec/changes/auth-frontend-prod/design.md` | 8 个关键决策 |
| `openspec/changes/auth-frontend-prod/tasks.md` | 实施步骤清单 |
| `openspec/changes/auth-frontend-prod/specs/auth-frontend-prod/spec.md` | Requirements + Scenarios |

### 修改(前端)

| 路径 | 修改 |
|---|---|
| `lib/api/auth.ts` | 替换 mock 调用为 `fetch('/api/auth/...')` + `credentials: 'include'` |
| `components/auth/AuthProvider.tsx` | 移除 localStorage 中 JWT,改为 cookie-based 会话;`me()` 无 token 参数 |
| `app/login/page.tsx` | `signIn(user, accessToken)` → `signIn(user)` |
| `app/register/page.tsx` | 同上 |
| `app/verify-email/page.tsx` | 无 `signIn` 调用,无需修改(逻辑层面) |
| `next.config.mjs` | 添加 `rewrites()` 把 `/api/auth/*` 代理到 `http://localhost:8080/api/auth/*` |
| `lib/data/auth.ts` | 顶部加 `@deprecated` 注释,标为 unit-test-only(Next.js production build 自动 tree-shake) |

### 修改(后端 — 仅 dev profile)

| 路径 | 修改 |
|---|---|
| `backend/src/main/resources/application-dev.yml` | `jwt.cookie.secure=false`(dev http 下浏览器拒绝 Secure cookie) |
| `backend/src/main/java/.../security/SecurityConfig.java` | 添加 CORS config(prod profile 才生效,dev 走 Next.js rewrite) |

### Capabilities

#### New Capabilities

- `auth-frontend-fetch-wrapper`:`fetch('/api/auth/{register,verify-email,login,me}')` with `credentials: 'include'`,X-Trace-Id header 透传,Retry-After 解析
- `auth-cookie-session`:浏览器自动管理 `accessToken` httpOnly cookie,前端只持有 user 信息(无 token)
- `auth-error-mapping`:HTTP code → 用户英文文案的映射(继承 mock 已有逻辑,无需新增分支)
- `auth-401-anonymous-hydration`:AuthProvider 首次 mount 时调 `/me`,401 → 静默未登录,200 → 设置 user

#### Modified Capabilities

无(`auth-module` mock-first 阶段的页面契约已对齐 backend spec,前端页面代码零修改)

#### Out of Scope(本 change 不包含)

- `POST /api/auth/refresh` + refresh token rotation(后续 `auth-refresh-token`)
- `POST /api/auth/logout` 服务端 token 黑名单(后续 `auth-logout-blacklist`)
- `POST /api/auth/resend-code`(后续 `auth-resend-verification-code`)
- 找回密码 / 第三方登录 / MFA(后续变更)
- i18n 邮件模板 / SMS 验证码(后续 `auth-i18n` + `auth-sms-2fa`)
- 真实用户头像上传 / OAuth profile sync(后续 `auth-profile-sync`)
- 密码策略动态配置(目前固定 8-64 + 大小写)(后续 `auth-password-policy`)
- Cookie `Path=` 细粒度拆分(后续 `auth-cookie-path-refinement`)

---

## Impact

**前端 bundle 影响**:
- `lib/api/auth.ts`:由 ~72 行 → ~110 行(增加 parseResponse 工具 + 错误分支)
- `lib/data/auth.ts`:531 行不变,顶部加 `@deprecated`(production bundle 不会打包)
- `AuthProvider.tsx`:133 行 → ~115 行(移除 readStorage/persistStorage 的 token 处理)

**前端 bundle 大小**:`lib/data/auth.ts` 在 production build 被 tree-shake 后,bundle 反而**缩小** ~15KB(531 行 mock 代码移除)

**前端依赖**:无新增 npm 包(纯 `fetch()`)

**后端依赖**:无新增

**部署**:
- Dev:启动后端(`mvn spring-boot:run`) + 前端(`npm run dev`),Next.js rewrite 透明代理
- Prod:前端静态部署(vercel/cloudfront),后端独立 API 服务,CORS 配置白名单

---

## 团队评审清单(Acceptance Criteria)

### 前端契约 ✅

- [ ] `lib/api/auth.ts` `register` / `verifyEmail` / `login` / `me` 4 个函数对外签名不变(只 `me()` 去 token 参数)
- [ ] 所有 auth 调用携带 `credentials: 'include'`(cookie 自动透传)
- [ ] 所有 auth 调用携带 `X-Trace-Id` header(贯穿前端 → 后端 → 日志)
- [ ] 401 反枚举响应解析:`{code:401, message:'Unauthorized', data:null, traceId}`
- [ ] `Retry-After` header 在 423/429 场景解析为秒数(整数)
- [ ] 网络失败(`fetch` reject)→ 返回 `{ok:false, status:0, body: null, traceId}`
- [ ] `lib/data/auth.ts` 顶部加 `@deprecated JSDoc`,生产 build 不打包(grep 验证 `import from '@/lib/data/auth'` 在 lib/api/components/app 中为 0 结果)

### 会话模型 ✅

- [ ] `AuthProvider` 首次 mount 调 `/me`,200 → 设置 user,401 → 静默未登录
- [ ] `signIn(user)` 不再接收 accessToken 参数
- [ ] `signOut()` 清掉 localStorage 中的 user 缓存
- [ ] 用户信息缓存(localStorage)仅含 user 字段,**不含任何 token**
- [ ] 刷新页面后 `/me` 自动带 cookie,Header 头像/菜单恢复显示

### 错误文案 ✅

- [ ] 401 → "Invalid email or password."(login 页面)
- [ ] 403 → "Email not verified. Please check your inbox."
- [ ] 410 → "Verification code expired."
- [ ] 423 → "Account locked. Try again in N minutes."(N = ceil(Retry-After / 60))
- [ ] 429 → "Too many attempts. Please slow down."
- [ ] 400 → `body.message`(后端单一字段 validation 错误信息)

### 端到端 ✅

- [ ] 注册新用户 → 验证码打到后端 console(dev profile)
- [ ] 输入验证码 → user.status 从 `email_unverified` 变 `active`(DB 验证)
- [ ] 登录成功 → Network 看 `Set-Cookie: accessToken=...; HttpOnly; SameSite=Lax`
- [ ] 刷新页面 → 仍显示登录态
- [ ] 错误密码 5 次 → 423 + `Retry-After: 1800`
- [ ] 未验证邮箱登录 → 403
- [ ] Header 头像颜色由 `emailAvatarColor(user.email)` 派生(确定性 hash)
- [ ] 退出登录 → Header 显示 "Sign in" 按钮

### 部署 ✅

- [ ] `next.config.mjs` 添加 `/api/auth/*` rewrite 到 `http://localhost:8080`
- [ ] 后端 dev profile `jwt.cookie.secure=false`(http 下 Secure cookie 浏览器拒绝)
- [ ] 后端 prod profile `SecurityConfig` CORS 白名单 `wanderchina.com`
- [ ] `.env.local` 模板新增 `NEXT_PUBLIC_API_BASE_URL=`(留空 → 走 rewrite)

### OpenSpec ✅

- [ ] `openspec validate auth-frontend-prod --strict` 通过
- [ ] 前端 PR 提交后,CI 跑 `grep -r "from '@/lib/data/auth'" lib components app` 应 0 结果
- [ ] 联调 PR 合并后,`openspec archive auth-frontend-prod --yes` 归档

---

**版本**: 1.0.0
**最后更新**: 2026-08-25
**关联**: [real-auth-backend v1.0.0 (上游)](../real-auth-backend/) → 本 change → `auth-cookie-path-refinement` / `auth-refresh-token` / `auth-logout-blacklist` / `auth-resend-code`(后续)
**ADR**: 继承 [real-auth-backend/design.md §ADR-008](../real-auth-backend/design.md) (后端栈选型)
