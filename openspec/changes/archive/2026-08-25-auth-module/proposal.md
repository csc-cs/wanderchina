# Proposal: auth-module（WanderChina 用户认证前端模块）

> **Change**: auth-module
> **Version**: 1.0.0
> **Last Updated**: 2026-08-24
> **Module**: 认证 / 注册 + 邮箱验证 + 登录 + 用户状态机
> **Priority**: P0 | **Workload**: ~2 人天(AI 辅助单人)
> **Related**: [specs/auth-module/spec.md](specs/auth-module/spec.md)
> **架构前提**: 假设后端 API `/api/auth/{register, verify-email, login}` 已存在(由独立后端团队提供);本 change **仅**规范前端
> **产品定位**: WanderChina 是面向外国游客的中国入境旅游平台;auth-module 服务"个性化 / 收藏 / 评论"等需登录能力

---

## Why

WanderChina 当前主页（homepage-* 已归档）只覆盖首屏浏览 + 内容筛选,**完全缺少用户身份**:

1. **新用户无法注册 / 登录**:首页 CTA "Write a Post" / "Save to Favorites" 无入口,只能 mock 身份
2. **`ExploreItem.id` 与真实用户未关联**: `homepage-explore` 的"Quick View" 和后续"Save / Bookmark"功能无 owner 锚点
3. **后续能力依赖用户身份**:`post` / `comment` / `favorite` / `route-planner` 等都需要 `ownerId`
4. **海外用户场景特别需要邮箱验证**:防止 bot 注册 + 找回密码通道预埋

**为何 OpenSpec 化**:

- 涉及 **3 个新页面 + 受保护路由守卫 + 状态机分支处理 + 错误码全量映射**（401/403/410/423）
- 涉及 **Cookie vs localStorage 决策**(用 httpOnly cookie,JWT 不暴露给 JS)
- 涉及 **前端反枚举 UX**（与后端 401 字节级一致响应配合,前端不区分"邮箱不存在 / 密码错"）

---

## What Changes

| 动作 | 路径 |
|------|------|
| 新建 | `openspec/changes/auth-module/proposal.md`(本文件) |
| 新建 | `openspec/changes/auth-module/specs/auth-module/spec.md` |
| 新建(未来实施) | `app/(public)/auth/register/page.tsx` |
| 新建(未来实施) | `app/(public)/auth/verify-email/page.tsx` |
| 新建(未来实施) | `app/(public)/auth/login/page.tsx` |
| 新建(未来实施) | `app/(public)/layout.tsx`(minimal layout,无 Header/Footer) |
| 新建(未来实施) | `app/(protected)/layout.tsx`(auth guard + Header) |
| 新建(未来实施) | `lib/api/auth.ts`(3 端点封装 + Zod schema) |
| 新建(未来实施) | `hooks/useCurrentUser.ts`(React Query 拉 `/api/auth/me`) |
| 新建(未来实施) | `stores/auth.ts`(Zustand 客户端状态:loading / error / status) |
| 新建(未来实施) | `types/auth.ts`(User / Status / AuthError discriminated union) |
| 修改(未来实施) | `app/layout.tsx` 引入 QueryClientProvider + Cookie consent banner |

---

## Capabilities

### New Capabilities

| ID | Capability | 包含 |
|----|-----------|------|
| `auth-register` | 注册页 | email + password 表单 + Zod 校验 + 提交后跳 `/auth/verify-email` |
| `auth-verify-email` | 邮箱验证页 | 6 位数字验证码输入 + 倒计时 + 重发 CTA + 过期提示 |
| `auth-login` | 登录页 | email + password 表单 + 4 态错误分支(401/403/410/423) + 成功跳首页 |
| `auth-state-machine` | 用户状态机 | 客户端映射 `active / locked / deleted / email_unverified` → UI 行为 |
| `auth-cookie` | Token 管理 | 依赖浏览器自动管理 httpOnly `accessToken` cookie(前端不读);`/api/auth/me` 拉当前用户 |
| `auth-protected-routes` | 受保护路由 | `(protected)/layout.tsx` 中 Server Component 检查 `accessToken` cookie;未登录重定向 `/auth/login` |
| `auth-security-boundary` | 安全边界 | 前端**绝不**渲染 `passwordHash / verificationCode / failedLoginAttempts / lockedUntil` 等字段;**依赖后端** Jackson MixIn 兜底 |
| `auth-error-mapping` | 错误码映射 | 401/403/410/423 HTTP code → 不同 toast / 跳转 |

### Modified Capabilities

- 无(wanderchina 当前无任何已登录相关功能)

### Out of Scope(本 change 不包含)

- 后端 API 实现(由独立后端 team 提供 `/api/auth/*`)
- `POST /auth/refresh` / refresh token rotation(后续 `auth-refresh-token` change)
- `POST /auth/logout` / 服务端黑名单(后续 `auth-logout` change)
- `POST /auth/resend-code` 重发验证码(后续 `auth-resend-code` change)
- 找回密码 / 第三方登录(Google / 微信)/ MFA(后续变更)
- 真实邮件模板 / i18n 翻译(后续 `auth-i18n` change)

---

## Impact

**新增前端文件**(未来实施):

| 路径 | 用途 |
|------|------|
| `app/(public)/auth/register/page.tsx` | 注册页(`'use client'`,React Hook Form + Zod) |
| `app/(public)/auth/verify-email/page.tsx` | 邮箱验证页(6 位 OTP 输入 + 倒计时) |
| `app/(public)/auth/login/page.tsx` | 登录页(4 态错误分支) |
| `app/(public)/layout.tsx` | Public layout(minimal,无 Header) |
| `app/(protected)/layout.tsx` | Protected layout(检查 cookie,未登录 redirect) |
| `app/api/auth/me/route.ts` | SSR helper:从 cookie 调 `/api/auth/me` 取当前 user(可选) |
| `lib/api/auth.ts` | `register / verifyEmail / login / me` 4 客户端函数 + Zod schema |
| `hooks/useCurrentUser.ts` | React Query 包装 `/api/auth/me`(5 分钟 cache) |
| `hooks/useAuthStatus.ts` | 客户端状态机:解析 user.status → UI 行为 |
| `stores/auth.ts` | Zustand:loading / error / status(轻量) |
| `types/auth.ts` | `User` / `UserStatus` / `AuthError` discriminated union |
| `components/auth/AuthErrorBanner.tsx` | 通用错误展示(支持 401/403/410/423 分支文案) |
| `components/auth/VerificationCodeInput.tsx` | 6 位数字验证码 input(自动跳格 + 粘贴支持) |

**新增依赖**(未来实施):

- `react-hook-form`(表单状态管理)
- `zod`(运行时校验,与后端 schema 共享)
- `@hookform/resolvers`(RHF + Zod 桥接)
- `zustand`(客户端轻量状态)
- `@tanstack/react-query` 已在依赖

**修改**:

| 路径 | 修改 |
|------|------|
| `app/layout.tsx` | 引入 `<QueryClientProvider>`(若尚未引入)+ 顶层 Toast provider |
| `package.json` | 添加 `react-hook-form` / `zod` / `@hookform/resolvers` / `zustand` |

**不影响**:

- 已归档的 `wanderchina-homepage` 和其他 homepage-* change
- 任何已存在的 API 调用(本 change **新增**认证端点,不修改现有)
- 后端(假设独立实现)

---

## 用户体验流程

### 双阶段注册 + 登录(海外用户视角)

```
1. 用户首次访问
   → 看到 Homepage(已登录可选显示"Hello, {name}")
   → 任意 CTA "Save" / "Post" 触发跳转 /auth/login

2a. 全新用户 → /auth/register
   → 填写 email + password → 提交
   → 后端 POST /api/auth/register → 200
   → 前端跳转 /auth/verify-email(URL 带 ?email=alice@example.com)

2b. /auth/verify-email
   → 6 位 OTP 输入(自动跳格 + 粘贴支持)
   → 提交 → 后端 POST /api/auth/verify-email → 200
   → 跳转 /auth/login(URL 带 ?verified=1,显示绿色 toast "Email verified!")

3. /auth/login
   → 填写 email + password → 提交
   → 后端 POST /api/auth/login → 200 + Set-Cookie accessToken
   → 跳转 /
   → Header 显示"Hello, {name}"

### 异常路径(浏览器跳转)

```
登录 401 → toast "邮箱或密码错误" + 清空 password 字段
登录 403 → 红色 banner "请先验证邮箱"+ CTA 跳 /auth/verify-email?email=...
登录 423 → 红色 banner "账号已锁定,30 分钟后重试"
登录 429 → toast "请求过于频繁,请稍后再试"
verify-email 410 → 提示"验证码已过期,请重新注册"
verify-email 401 → 提示"验证码错误,还可尝试 N 次"
```

---

## 关键决策(ADR-007 摘要)

1. **JWT 用 httpOnly cookie**(非 localStorage):防 XSS;前端不读 token,依赖 `/api/auth/me` 取 user
2. **受保护路由用 Server Component 检查 cookie**:避免 hydration mismatch;未登录 redirect 走 server 端,UX 友好
3. **状态机客户端映射**:服务端 status 字段 → UI 行为(403 → 引导 verify,423 → 显示 locked banner)
4. **错误响应统一格式**:依赖后端 `ApiResult<T> { code, message, data, traceId }`;前端按 HTTP status 路由,body.code 仅作埋点
5. **敏感字段前端零接触**:`types/auth.ts` 的 `User` 接口**只**含白名单字段(`id / username / email / status / createdAt / updatedAt`);**依赖**后端 Jackson MixIn 兜底
6. **双阶段注册**:邮箱验证码(`/auth/verify-email` 独立路由)而非合并到注册页,便于错误恢复 + 重发 + 倒计时 UI
7. **Anti-enumeration UX**:401 提示用通用"邮箱或密码错误",不区分"邮箱不存在 / 密码错"
8. **限流 UX**:429 toast "请求过于频繁" + 不暴露具体阈值
9. **状态保留**:注册失败后 email 字段保留,password 清空;登录失败 password 清空(便于修正)
10. **i18n 暂不实现**:UI 文案中英混排(后续 `auth-i18n` change 用 next-intl)

---

## 团队评审清单(Acceptance Criteria)

- [ ] 3 个 Requirement 覆盖 register / verify-email / login
- [ ] 4 态错误码(401/403/410/423)在前端各自有明确 UX 分支
- [ ] 状态机 4 态(`active / locked / deleted / email_unverified`)在 `useAuthStatus` 中映射为 UI 行为
- [ ] `(protected)/layout.tsx` 服务端检查 cookie,未登录 302 redirect
- [ ] `User` TypeScript interface 字段 ⊆ `{id, username, email, status, createdAt, updatedAt}`(白名单 + 不读取其他字段)
- [ ] `lib/api/auth.ts` 用 Zod schema 校验响应(防止后端字段漂移)
- [ ] 401 错误文案用通用"邮箱或密码错误",不区分"邮箱不存在 / 密码错"
- [ ] 验证码输入支持**自动跳格** + **粘贴 6 位数字自动填入**
- [ ] 验证码 15 分钟过期由后端控制,前端**不**做本地计时;倒计时仅作"重发"按钮启用计时(后续 resend 接入)
- [ ] `openspec validate auth-module --strict` 通过

---

## 版本

**v1.0.0** | 2026-08-24 | 初版——Next.js 14 App Router 前端 auth 模块(注册 + 邮箱验证 + 登录 + 状态机 + 受保护路由 + 安全边界 + 错误码全量映射)