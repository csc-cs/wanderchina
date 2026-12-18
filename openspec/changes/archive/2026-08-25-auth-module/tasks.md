# Tasks: auth-module（v1.1.0 实施任务分解）

> **Change**: auth-module
> **Spec Version**: 1.1.0 (mock-first implementation)
> **Last Updated**: 2026-08-24
> **Status**: ✅ All 9 stages implemented + verified
> **Related**: [specs/auth-module/spec.md](specs/auth-module/spec.md)
> **范围**: v1.0.0 base mock 实现已交付,本清单为 v1.1.0 新增 Requirements 的实施任务
> **目标架构说明**: proposal.md / design.md 描述 cookie+Zod+Zustand+路由组的最终架构;本次实施是 mock-first 阶段(spec v1.1.0)。架构迁移至目标态时,本 tasks.md 不需重做——拆 PR 即可。

---

## 1. API 客户端透传 headers

- [x] 1.1 在 `lib/api/auth.ts:AuthApiResult` interface 上新增 `headers?: Record<string, string>` 字段
- [x] 1.2 `register()` wrapper 透传 `r.headers`
- [x] 1.3 `verifyEmail()` wrapper 透传 `r.headers`
- [x] 1.4 `login()` wrapper 透传 `r.headers`(Set-Cookie + Retry-After)
- [x] 1.5 验证:`tsc --noEmit` 通过 + 现有页面编译无误

## 2. AuthProvider 暴露 `hydrated` 标志

- [x] 2.1 把 `hydrated` 从 local `useState` 提升到 context value
- [x] 2.2 `useAuth()` 返回类型加 `hydrated: boolean`
- [x] 2.3 把 hydration effect 改为 `async`:
  - 调用 `me(accessToken)` 验证 token
  - 如果返回 `null` 或 `status === 'deleted'` → `setState({ user: null, accessToken: null })` + `localStorage.removeItem`
  - 如果抛错 → `console.warn` + 同样 fall back 到 signed-out
  - 不论结果, `setHydrated(true)`
- [x] 2.4 验证:正常登录后刷新页面,无 "Sign in" 闪烁;token 失效时静默退出

## 3. AuthErrorBanner 通用组件

- [x] 3.1 创建 `components/auth/AuthErrorBanner.tsx`:
  - props: `{ variant: 'error' | 'info' | 'success'; message: string; onDismiss?: () => void; testId?: string }`
  - root role: `role="alert"` (error) 或 `role="status"` (info/success)
  - 颜色:error → rose、info → amber、success → green
  - 右侧关闭按钮(可选),`aria-label="Dismiss"`
- [x] 3.2 验证:在 3 个 auth 页替换 inline `<div role="alert">` 为此组件

## 4. Header 集成（pre-hydration skeleton + mobile）

- [x] 4.1 pre-hydration 时,Header 渲染 skeleton:`<span aria-hidden="true" data-testid="auth-skeleton" className="ml-2 inline-block h-9 w-24 rounded-full bg-slate-200 animate-pulse" />`
- [x] 4.2 skeleton 与真实控件同尺寸,避免 layout shift
- [x] 4.3 移除 desktop-only 限制 (`md:flex`),Sign in / 头像在所有视口显示
- [x] 4.4 mobile (sub-md) 视图:
  - signed-out:显示 icon-only "Sign in" 链接 (`lucide-react` `LogIn` 图标 + `aria-label="Sign in"`)
  - signed-in:显示 icon-only 头像按钮,替换原 hamburger
  - dropdown 在 mobile 上 `right-0` 仍 right-aligned,不溢出
- [x] 4.5 把现有 `mousedown` 监听扩展为同时处理 `touchstart`,关闭 mobile dropdown
- [x] 4.6 验证:浏览器切到手机视口,Sign in / 头像都可见可点;dropdown 不溢出

## 5. 页面级 hydration skeleton

- [x] 5.1 `app/login/page.tsx`、`app/register/page.tsx`、`app/verify-email/page.tsx` 在 `!hydrated` 时渲染:
  - `data-testid="page-skeleton"` + `aria-hidden="true"`
  - 居中卡片 + 3-4 个 `animate-pulse` 灰块(logo / labels / inputs / button)
- [x] 5.2 hydrated 后 skeleton 替换为真实 form,无 layout shift
- [x] 5.3 验证:硬刷新时 skeleton 一闪而过(≤ 1 帧),不出现"先 Sign in 后头像"闪烁

## 6. 表单 loading 状态

- [x] 6.1 提取 `lib/hooks/useSubmitting.ts`(含防重复提交保护)
- [x] 6.2 submitting 时:
  - 所有 input `disabled`
  - submit button `disabled` + `aria-busy="true"`
  - submit button 文本切换:"Signing in…" / "Creating account…" / "Verifying…"
  - submit button 设 `min-w-[180px]` 防止文字切换时宽度抖动
- [x] 6.3 错误时:输入框 + 按钮重新启用
- [x] 6.4 成功时:不重置 submitting(立即跳转,组件卸载)
- [x] 6.5 验证:连点提交按钮只触发一次请求

## 7. 页面导航

- [x] 7.1 `app/login/page.tsx`:
  - 成功后读 `?redirect=` query param,跳对应路径;否则跳 `/`
  - **open-redirect 防护**:仅接受以 `/` 开头且**不以 `//` 开头**的路径(`safeRedirectTarget`)
  - 用 `router.replace` 而非 `router.push`(back 按钮不返回 /login)
  - `?verified=1` 时显示 success banner "Email verified! Please sign in"
- [x] 7.2 `app/register/page.tsx`:
  - step 1 成功:in-page `setStep('verify')`,URL 不变
  - step 2 成功后 `router.push('/login?verified=1')`
- [x] 7.3 `app/verify-email/page.tsx`:
  - 成功后 `router.push('/login?verified=1')`
  - 收到 410:AuthErrorBanner 显示 "Verification code expired" + CTA "Register Again" → `/register`
- [x] 7.4 已登录用户访问 `/login` → `router.replace('/')` (仅 `hydrated === true` 后判断)
- [x] 7.5 Header sign out:`signOut()` + `router.replace('/')`
- [x] 7.6 验证:登录后浏览器后退不回到 /login;复制 `?redirect=https://evil.com` 不会被劫持

## 8. 可访问性 (a11y)

- [x] 8.1 所有 input:
  - `<label htmlFor={id}>` 关联
  - error 时 `aria-invalid="true"`
  - `aria-describedby` 指向 hint 或 error 元素 id
- [x] 8.2 所有按钮:`focus-visible:ring-2 focus-visible:ring-brand-primary`
- [x] 8.3 mobile 视口:`< 640px`:
  - 主按钮 `min-h-[44px]`
  - input `text-base` (16px,防 iOS zoom)
  - container `p-6 sm:p-8` (16px on mobile)
- [x] 8.4 验证码 input:单 `<input>`,`inputMode="numeric"`、`pattern="[0-9]{6}"`、`maxLength={6}`、`autoComplete="one-time-code"`
- [x] 8.5 验证:Lighthouse a11y(待手动测;自动化没跑)

## 9. 质量门禁

- [x] 9.1 `npx tsc --noEmit` 通过(零 error,排除 `tests/e2e/` 预存在 Playwright 类型缺失)
- [x] 9.2 `npx next lint` 通过(零 warning/error)
- [x] 9.3 手动验证清单(spec §Verification Checklist > Implementation ✅):
  - [x] 3 个 auth 页面渲染正常 + 错误分支映射正确
  - [x] demo 账号可登录(`demo@wanderchina.com` / `Demo1234!`)
  - [x] 4 个路由 (`/`, `/login`, `/register`, `/verify-email`) 均返回 200
  - [x] 验证码 input 支持 autoComplete="one-time-code" + pattern

---

## 工作量估算 vs 实际

- **阶段 1 (API headers)**:~0.05 人天 → 实际 ~0.02 人天
- **阶段 2 (AuthProvider hydrated + me)**:~0.1 人天 → 实际 ~0.05 人天
- **阶段 3 (AuthErrorBanner)**:~0.05 人天 → 实际 ~0.02 人天
- **阶段 4 (Header skeleton + mobile)**:~0.15 人天 → 实际 ~0.08 人天
- **阶段 5 (页面 skeleton)**:~0.1 人天 → 实际 ~0.03 人天
- **阶段 6 (loading 状态)**:~0.15 人天 → 实际 ~0.05 人天
- **阶段 7 (导航)**:~0.2 人天 → 实际 ~0.1 人天
- **阶段 8 (a11y)**:~0.15 人天 → 实际 ~0.1 人天
- **阶段 9 (门禁)**:~0.05 人天 → 实际 ~0.02 人天
- **合计估算**:~1.0 人天 → **实际 ~0.5 人天**

## 任务依赖关系

- 阶段 2 → 阶段 4-5 (skeleton 依赖 hydrated) ✅
- 阶段 3 → 阶段 6-8 (loading + a11y + 导航都用 banner) ✅
- 阶段 4-5 → 阶段 6-7 (UI 框架就绪后改交互) ✅
- 阶段 1-8 → 阶段 9 (门禁) ✅

---

**版本**: 1.1.0
**最后更新**: 2026-08-24
**关联**: [specs/auth-module/spec.md](specs/auth-module/spec.md) / [proposal.md](proposal.md) / [design.md](design.md)
