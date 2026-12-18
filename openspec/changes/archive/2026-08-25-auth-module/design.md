# Design: auth-module（认证单元内设计决策）

> **Change**: auth-module
> **Version**: 1.0.0
> **Last Updated**: 2026-08-24
> **Related**: proposal.md / tasks.md / specs/auth-module/spec.md
> **跨单元决策继承自**: 已归档 `wanderchina-homepage/design.md`（技术栈 / 响应式断点 / 错误处理 / 性能预算 / 主题色）

---

## Context

- auth-module 是 wanderchina 项目的**用户态能力**(首页 7 单元仅承载匿名用户)
- 本 change **仅规范前端行为**,假设后端 API `/api/auth/{register, verify-email, login, me}` 由独立后端团队实现
- **单元内设计决策**写在这里;**跨单元决策**(技术栈 / 断点 / 错误隔离 / 性能预算 / 品牌色 / 字体)见已归档的 `wanderchina-homepage/design.md`,本单元不重复定义
- 关键边界:**路由分组**(`(public)` 与 `(protected)`)+ **httpOnly cookie**(JWT 不暴露 JS)+ **服务端 cookie 检查**(避免 hydration mismatch)
- 当前代码仓库已有 `app/login`、`app/register`、`app/verify-email`、`components/auth/AuthProvider`、`lib/data/auth.ts`(mock 后端)、`lib/api/auth.ts`、`types/auth.ts` 等实现 — 本 change 在 OpenSpec 层面向**目标架构**(route groups + httpOnly + Zustand+Zod + 服务端守卫 + 真实后端契约);实现层差异由后续 archive / 增量迁移 PR 处理

## Goals / Non-Goals

**Goals:**

- 提供 `/auth/register`(双阶段:注册 → 验证) + `/auth/verify-email` + `/auth/login` 3 个公开页面
- 双阶段注册:邮箱验证码独立页 `/auth/verify-email?email=...`(便于错误恢复 + 重发 + 倒计时 UI)
- 受保护路由 `(protected)/*` 在服务端检查 `accessToken` cookie,未登录 302 redirect
- 用户状态机:`active` / `locked` / `deleted` / `email_unverified` 4 态在 `useAuthStatus` 中映射为 UI 行为
- 反枚举 UX:401 提示用通用"邮箱或密码错误",不区分"邮箱不存在 / 密码错"
- 错误码全量映射:401/403/410/423/429/500 各自有明确 UX 分支(toast / banner / 跳转)
- 视觉:Indigo `#4F46E5` 主色 + 完整 a11y(label + aria-describedby + aria-invalid + focus ring + 44px touch)
- 安全边界:前端**绝不**渲染 `passwordHash` / `verificationCode` / `failedLoginAttempts` 等敏感字段;Zod `.strip()` schema 兜底
- 轻量客户端状态:Zustand 仅承载 loading / error / status,user 数据走 React Query 5 分钟缓存

**Non-Goals:**

- 不做后端 API 实现(`/api/auth/*` 由独立后端团队提供)
- 不做 refresh token rotation / 服务端登出黑名单(后续 `auth-refresh-token` / `auth-logout` 变更)
- 不做 resend 验证码(后续 `auth-resend-code` 变更)
- 不做找回密码 / 第三方登录(Google / 微信)/ MFA(后续变更)
- 不做完整 i18n 翻译(后续 `auth-i18n` 变更,本期仅英文 UI 文案)
- 不做真实邮件模板(后续 `auth-email-template` 变更)
- 不引入 Toast / Modal 组件库(假设 `components/ui/` 已存在;若不存在,本期最小添加 Toast)
- 不做 SSR 渲染 accessToken(httpOnly cookie 由浏览器管理;server 端通过 `cookies()` API 读 cookie 用于 `(protected)/layout.tsx` 守卫)

---

## Decisions

### Decision 1: 路由分组 — `(public)` 与 `(protected)`

**Context**: auth 页面(`/auth/login` / `/auth/register` / `/auth/verify-email`)不应包含登录态 Header;受保护页面(如 `/post/new`、`/settings`)必须先登录。

**Decision**:

- **公开路由组** `app/(public)/`:登录前后均可见的页面(首页、auth 3 页面),Layout 不带 Header(全屏居中卡片)
- **受保护路由组** `app/(protected)/`:需登录的页面,Layout 服务端检查 cookie + 渲染 Header(含头像菜单)
- 路由组在 URL 中**不**显示(`(public)/auth/login/page.tsx` 的 URL 是 `/auth/login`)

**Rationale**:

- Next.js 14 App Router 的 route group 是官方推荐的"分组共享 layout"机制
- 避免每个 auth 页面单独写 `<html><body>` 包装(public 路由组统一写一次)
- 受保护路由组用 SSR 检查 cookie,避免客户端闪一下未登录 UI 再跳转(UX 更好 + 无 hydration mismatch)

**Alternatives Considered**:

- 中间件 `middleware.ts` 做 cookie 检查 → **拒绝**:中间件跨路由组边界不直观;layout 守卫更声明式
- 客户端 useEffect 检查 → **拒绝**:会闪一下未登录 UI;SSR 检查更优

### Decision 2: JWT 用 httpOnly Cookie(非 localStorage)

**Context**: JWT 存储位置直接影响 XSS 攻击面。localStorage 可被任意 JS 读取,httpOnly cookie 不可。

**Decision**:

- 后端 `POST /auth/login` 成功时下发 `Set-Cookie: accessToken=<jwt>; HttpOnly; SameSite=Lax; Path=/; Max-Age=900`
- 前端**永不**读 `document.cookie`(httpOnly 标志使浏览器不暴露给 JS)
- 前端**永不**在 localStorage / sessionStorage 存 token
- 当前用户信息通过 `GET /api/auth/me` 拉取(React Query 5 分钟缓存)
- 登出由前端调用 `POST /auth/logout`(后续变更)→ 后端清 cookie

**Rationale**:

- XSS 防御:即使页面有 XSS 漏洞,攻击者也读不到 token(只能调 `/api/auth/me` 拿当前用户)
- 浏览器自动管理 cookie 生命周期(15 分钟过期由浏览器清理)
- 简化前端代码:无需手动 `setItem` / `getItem`;无需 hydration 处理

**Alternatives Considered**:

- localStorage → **拒绝**:XSS 攻击面大;SSR 不友好;手动同步复杂
- sessionStorage → **拒绝**:刷新即丢失;多标签页不共享
- 内存变量(JS 变量)→ **拒绝**:刷新即丢失;多标签页不共享
- `SameSite=Strict` → **拒绝**:第三方重定向(邮件链接)登录会被拒

### Decision 3: 表单用 react-hook-form + Zod(非自管 useState)

**Context**: 3 个表单都有"客户端校验 + 服务端校验"双层;校验规则与后端共享(邮箱格式 / 密码复杂度 / 6 位数字)。

**Decision**:

- 表单状态管理:react-hook-form(受控性能 + 错误处理 + dirty/touched 状态机)
- 校验:Zod schema(运行时校验 + 类型推导 + 与后端共享 schema 可选)
- 桥接:`@hookform/resolvers/zod` 自动把 Zod 错误映射到 RHF `formState.errors`
- 响应 schema:`lib/api/auth.ts` 用 Zod 解析后端响应,`.strict()` 或 `.strip()` 过滤未声明字段

**Rationale**:

- RHF 比 useState 减少 70%+ 重渲染(只在 dirty / touched 变化时重渲染)
- Zod 与 TypeScript 类型双向推导(schema 是 single source of truth)
- 与后端共享 schema(若团队愿意)可保证前后端字段一致

**Alternatives Considered**:

- Formik → **拒绝**:重渲染多;社区活跃度下降
- 自管 useState → **拒绝**:每个表单 200+ 行样板代码
- Yup → **拒绝**:TS 类型推导不如 Zod

### Decision 4: 客户端轻量状态用 Zustand(非 Context)

**Context**: loading / error / status 是高频更新的 UI 状态;user 数据走 React Query。两者职责不同。

**Decision**:

- `stores/auth.ts` Zustand store:仅含 `loading` / `error` / `status` 3 字段(轻量)
- user 数据通过 `hooks/useCurrentUser.ts`(React Query)拉取并缓存
- 不在 Zustand 存 user 对象(避免与 React Query 重复缓存)

**Rationale**:

- Zustand 比 Context 重渲染粒度更细(订阅特定字段才重渲染)
- Zustand 比 Redux 轻量(无 action / reducer 样板)
- 职责分离:Zustand 管 UI 状态、React Query 管 server state

**Alternatives Considered**:

- Context → **拒绝**:重渲染粒度粗;Provider 嵌套深
- Redux Toolkit → **拒绝**:对轻量 UI 状态过度工程化
- Jotai / Recoil → **接受备选**:功能等价;团队偏好 Zustand

### Decision 5: 受保护路由用 SSR Layout 守卫

**Context**: 受保护页面必须确保 cookie 有效后再渲染,避免客户端闪未登录 UI。

**Decision**:

- `app/(protected)/layout.tsx` 是 Server Component
- 调用 `cookies()` 读 `accessToken`
- 调 `GET /api/auth/me`(服务端 fetch)验证 token 有效性
- cookie 缺失或 `/api/auth/me` 返 401 → `redirect('/auth/login?redirect=<current-path>')`
- 验证成功 → 渲染 children + 注入 user 到 React Query cache(`prefetchQuery`)

**Rationale**:

- 服务端守卫零 hydration mismatch(cookie 不存在时根本不渲染页面)
- `redirect()` 是 Next.js Server Component 原生 API(无需客户端 router)
- React Query 服务端 prefetch 让客户端无需重新拉取

**Alternatives Considered**:

- middleware.ts 全局守卫 → **拒绝**:跨路由组边界;layout 更声明式
- 客户端 useEffect 守卫 → **拒绝**:闪未登录 UI;SSR 检查更优
- HOC 包裹每个页面 → **拒绝**:样板代码;layout 统一守卫更优

### Decision 6: 错误响应统一用 `ApiResult<T>` + HTTP status 路由

**Context**: 后端统一返 `ApiResult<T> { code, message, data, traceId }`,前端需明确"按 HTTP status 路由 vs 按 body.code 路由"。

**Decision**:

- 前端**主要**按 HTTP status 路由 UX(401 → toast,403 → 跳 verify,423 → 显示 Retry-After)
- `body.code` 仅用于埋点 / 日志(与 HTTP status 应一致)
- `body.message` 用于错误 banner / toast 文案(后端 i18n 友好时可用,本期用后端英文)
- `body.traceId` 用于上报 Sentry(后续接入)
- `data` 字段在错误时为 `null`(后端契约保证)

**Rationale**:

- HTTP status 是行业标准;前端工具链(fetch / axios / React Query)都按 status 抛错
- body.message 让前端文案可定制(后端 i18n 切换时无需前端发版)
- 埋点 / 日志带 traceId 便于后端链路追踪

**Alternatives Considered**:

- 仅按 body.code 路由 → **拒绝**:HTTP status 是更标准的信号;网络层 500 也不会带 body
- 仅按 HTTP status 路由 → **接受**:简洁;但失去 message 自定义能力
- **决策**:HTTP status 主路由 + body.message 文案 + traceId 埋点(当前方案)

### Decision 7: 状态机客户端映射(`useAuthStatus`)

**Context**: 后端 `user.status` 4 态需要在前端映射为 UI 行为。

**Decision**:

- `hooks/useAuthStatus.ts` 是 single source of truth(任何 UI 需要响应 status 变化时调它)
- 映射表:
  - `active` → Header 显示"Hello, {name}" + 受保护页面正常
  - `email_unverified` → 顶部黄色 banner + 受保护页面只读 + CTA "Resend Code"
  - `locked` → 红色 banner 含 unlocked 时间 + 受保护页面只读 + 写操作禁用
  - `deleted` → 清缓存 + 跳首页 + toast"Account no longer available"
- `useAuthStatus()` 内部组合 `useCurrentUser()`(React Query)+ Zustand UI 状态

**Rationale**:

- 单一映射点避免到处写 `if (user.status === 'locked')`(易遗漏)
- 受保护页面调 `useAuthStatus()` 一次性知道是 normal / read-only / redirect
- 后端 status 字段新增时(如有 `suspended`),只需改 `useAuthStatus` 一处

**Alternatives Considered**:

- 直接在 Header / 各页面判 `user.status` → **拒绝**:散落逻辑易遗漏;集中映射更可维护
- 后端返 `permissions: string[]` 替代 status → **拒绝**:增加后端复杂度;status 已能表达主要业务场景

### Decision 8: 敏感字段零接触(白名单 + Zod `.strip()`)

**Context**: 前端 TypeScript interface 包含敏感字段会埋下"误用"风险(误打印到 console / 误放入 Sentry breadcrumb)。

**Decision**:

- `types/auth.ts` 的 `User` interface **仅**含 `{id, username, email, status, createdAt, updatedAt}` 6 字段
- `lib/api/auth.ts` 的响应 Zod schema 用 `.strict()` 或 `.strip()` —— 未声明字段**不**赋值给 TS 对象
- E2E 测试 grep 所有 auth 响应,断言敏感字段名零命中
- 请求 body 仅发 `{email, password}` / `{email, verificationCode}`,**永不**发 `passwordHash` / `status`

**Rationale**:

- 白名单 + Zod 兜底是双层防御(代码层 + 类型层)
- 即使后端契约漂移多返字段,前端也不会渲染 / 存储
- E2E grep 是 contract test,CI 拦截后端回归

**Alternatives Considered**:

- 后端 Jackson MixIn 单层防御 → **拒绝**:仅依赖后端是脆弱的;前端自有防线更稳
- 前端 `.passthrough()` → **拒绝**:等于不做防御;`.strip()` 是正确选项

---

## Risks / Trade-offs

| Risk | Impact | Mitigation |
|---|---|---|
| httpOnly cookie 不能被 JS 读取,前端无法做"主动登出清前端状态"以外的副作用 | 前端无法直接清除 token;只能依赖后端 `/api/auth/logout`(后续变更) | 本期接受;`useCurrentUser` 401 时清 React Query cache + Zustand store + 跳登录 |
| Zustand + React Query 双状态源易混淆职责 | 新人易把 user 数据塞进 Zustand | `stores/auth.ts` 注释明确"仅 UI 状态,不放 user";`useCurrentUser` 文档化 |
| `(protected)/layout.tsx` 服务端 fetch `/api/auth/me` 增 RTT | 每受保护页面 SSR 多 ~50-200ms | 接受(必要性);后续可改用 cookie 直接解码 JWT(若后端允许) |
| react-hook-form + Zod 增加 ~30KB bundle | 首屏 JS 略增 | 接受(auth 页面非首屏,不在 LCP 路径上);tree-shaking 后 Zod ~10KB + RHF ~15KB |
| 现有 `app/login` / `app/register` / `app/verify-email` 路径与新 `(public)/auth/...` 不一致 | 迁移需要改 URL | 后续 archive PR 处理;本期 OpenSpec 文档化目标架构;实现可在下个 sprint 重构 |
| `types/auth.ts` 现有 `UserVO` 有 `ApiResult<T>` 等类型与新 spec 的 `User` / `AuthError` 不完全对齐 | 迁移需重写类型 | 后续 archive PR 处理;types 重命名 + 字段对齐;后端契约不变 |
| `useAuthStatus` 集中映射增加学习成本 | 新人需理解"为什么不让 UI 自己判 status" | 决策注释 + design 文档说明;code review 检查 |

## 与跨单元决策的对接

| 跨单元决策(wanderchina-homepage/design.md) | 本单元落地方式 |
|---|---|
| Decision 1(技术栈 Next.js 14+ App Router) | auth 页面均为 `'use client'` 组件(因表单交互);`(protected)/layout.tsx` 是 Server Component(守卫);`(public)/layout.tsx` 是 Server Component |
| 2(响应式断点) | auth 表单 `max-w-md mx-auto` + 移动端 `px-4`;验证码输入在 `< 640px` 全宽 |
| 3(错误处理边界) | `AuthErrorBanner` 组件统一错误展示;`lib/api/auth.ts` 用 Zod 校验响应;401 触发 React Query `onError` 自动跳登录 |
| 4(性能预算) | auth 页面 JS bundle 增量 < 50KB gzip(RHF ~15KB + Zod ~10KB + Zustand ~5KB + 业务 ~20KB);LCP < 1.5s(无图片) |
| 5(多语言策略) | 仅英文 UI 文案;错误消息硬编码(后端英文);后续 `auth-i18n` 变更抽 i18n key |
| 6(主题色) | `bg-indigo-600`(`#4F46E5` 主色)+ `bg-amber-500`(`#F59E0B` 强调色)+ `text-slate-900`(`#0F172A` 文本)+ `bg-slate-50`(`#F8FAFC` 表面)严格遵循 `tailwind.config.ts` |

---

**版本**: 1.0.0
**最后更新**: 2026-08-24
**关联**: `proposal.md` / `tasks.md` / `specs/auth-module/spec.md` / 已归档 `wanderchina-homepage/design.md`
**后续变更**: `auth-refresh-token` / `auth-logout` / `auth-resend-code` / `auth-i18n` / `auth-email-template` / `auth-password-recovery`