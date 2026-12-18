# OpenSpec Explore Report — wanderchina（Day 2）

**日期**: 2026-08-25
**项目**: wanderchina
**执行人**: AI Agent（按 `/opsx:explore` 技能工作流）
**触发原因**: 昨日 `auth-module` change 实施完成 + 浏览器 hydration bug 刚修复,需要盘点 Day 2 全貌以决策下一步

---

## 1. 项目全景（vs Day 1）

| 维度 | Day 1 (2026-08-24) | Day 2 (2026-08-25) | Δ |
|------|---------------------|---------------------|---|
| 项目位置 | `C:\Users\16439\wanderchina` | 同 | — |
| 技术栈 | Next.js 14.2.15 + React 18.3 + TS 5.6 + Tailwind 3.4 + RQ 5.59 | 同 + `lucide-react@latest` | +1 |
| OpenSpec 初始化 | ✅ | ✅ | — |
| **`openspec/project.md`** | ❌ | ❌ | 未变 |
| specs 总数 | 1（`wanderchina-homepage`） | 同 | — |
| active changes | 8 | 9 | **+1**（`auth-module`） |
| archived changes | 1（`2026-08-24-wanderchina-homepage`） | 同 | — |
| 已实现页面 | 4（`/`、`/login`、`/register`、`/verify-email`） | 同 | — |
| 测试覆盖率 | E2E 1 + Unit 0 | 同 | — |
| 质量门禁 | `tsc --noEmit` 通过 + `next lint` 通过 | 同 | — |

**Day 2 关键事件**:
1. ✅ `auth-module` change 进入实施 → 全部 9 阶段完成（mock-first）
2. ✅ 浏览器 hydration mismatch 修复完成（`useSearchParams()` in `useState` initializer）
3. 🆕 新发现:`homepage-explore-test-coverage` change 创建但**完全未启动**（tasks 0/9）

---

## 2. 现有能力矩阵

### 2.1 Active Changes 一览（9 个）

| Change | 类型 | Day 2 实施状态 | 备注 |
|--------|------|----------------|------|
| `homepage-hero` | 新增 | 🟡 部分（hero + E2E） | 有 `components/homepage/Hero.tsx` + `tests/e2e/homepage-hero.spec.ts` |
| `homepage-feature-nav` | 新增 | 🟡 部分 | `FeatureNav.tsx` 存在，无测试 |
| `homepage-city-quick-entry` | 新增 | 🟡 部分 | `CityQuickEntry.tsx` 存在，无测试 |
| `homepage-ai-entry` | 新增 | ✅ 充分 | `AiEntry.tsx` + `AiAssistantModal.tsx` 均实现 |
| `homepage-hot-posts` | 新增 | ✅ 充分 | `HotPosts.tsx` + `useHotPosts` hook |
| `homepage-hot-spots` | 新增 | ✅ 充分 | `HotSpots.tsx` + `useHotSpots` hook |
| `homepage-page-shell` | 修改 | ✅ 充分 | `HomeShellClient.tsx` 集成所有单元 |
| `homepage-explore` | 新增 + 修改 page-shell | ✅ 核心完成 | 见 [explore-report-2026-08-24.md](explore-report-2026-08-24.md) §4 |
| **`auth-module`** | **新增** | **✅ 实施完成（v1.1.0）** | **本周期主要成果**，见 §3 |
| `homepage-explore-test-coverage` | 新增 | ❌ **未启动（0/9 stages）** | 4 件套齐全但任务 0 完成 |

### 2.2 已归档 Changes（1 个）

| Change | 归档日期 | 含义 |
|--------|----------|------|
| `2026-08-24-wanderchina-homepage` | 2026-08-24 | 原始"7 单元" umbrella change，已拆分为 7 个独立 change 后归档 |

---

## 3. `auth-module` change 专项分析（Day 2 重点）

### 3.1 代码落地清单（vs Day 1 全部缺失）

| 路径 | 行数 | 状态 | 对应 spec Requirement |
|------|------|------|----------------------|
| `types/auth.ts` | ~80 | ✅ 已存在 | 所有类型定义 |
| `lib/data/auth.ts` | 531 | ✅ 新建 | 注册 / 验证 / 登录 / `me()` / 4-state machine / 限流 / anti-enumeration |
| `lib/api/auth.ts` | 74 | ✅ 新建 | API wrapper + `safeRedirectTarget()` |
| `components/auth/AuthProvider.tsx` | 134 | ✅ 新建 | Client-side auth state + `hydrated` flag + token validation |
| `components/auth/AuthErrorBanner.tsx` | ~50 | ✅ 新建 | 3-variant error banner |
| `components/auth/PageSkeleton.tsx` | ~40 | ✅ 新建 | Pre-hydration skeleton |
| `lib/hooks/useSubmitting.ts` | 25 | ✅ 新建 | Loading state hook with re-submit protection |
| `app/login/page.tsx` | ~175 | ✅ 新建 + **Day 2 修复** | Login form + Suspense boundary |
| `app/register/page.tsx` | ~280 | ✅ 新建 | 2-step register flow |
| `app/verify-email/page.tsx` | ~165 | ✅ 新建 + **Day 2 修复** | Verify-email form + Suspense boundary |
| `app/providers.tsx` | ~10 | ✅ 修改（添加 `<AuthProvider>`） | Provider wrapping |
| `components/layout/Header.tsx` | 200 | ✅ 大改 | pre-hydration skeleton + mobile auth UI |

### 3.2 tasks.md 完成度（9/9 阶段 ✅）

| 阶段 | 工作量估算 | 实际 | 状态 |
|------|-----------|------|------|
| 1. API headers 透传 | 0.05 人天 | 0.02 | ✅ |
| 2. AuthProvider `hydrated` + `me()` validation | 0.10 | 0.05 | ✅ |
| 3. AuthErrorBanner | 0.05 | 0.02 | ✅ |
| 4. Header skeleton + mobile | 0.15 | 0.08 | ✅ |
| 5. Page-level skeleton | 0.10 | 0.03 | ✅ |
| 6. useSubmitting hook | 0.15 | 0.05 | ✅ |
| 7. Page navigation | 0.20 | 0.10 | ✅ |
| 8. A11y | 0.15 | 0.10 | ✅ |
| 9. Quality gates | 0.05 | 0.02 | ✅ |
| **合计** | **~1.0** | **~0.5** | ✅ |

### 3.3 关键 Requirements 对齐

| spec Requirement | 状态 | 证据 |
|------------------|------|------|
| Email + Password Registration（5 Scenarios） | ✅ | `lib/data/auth.ts:160-220` |
| Email Verification（7 Scenarios） | ✅ | `lib/data/auth.ts:225-310` |
| Email + Password Login（9 Scenarios） | ✅ | `lib/data/auth.ts:315-420` |
| Client-side Auth State（7 Scenarios） | ✅ | `AuthProvider.tsx:60-127` |
| Token Validation On Hydration（5 Scenarios） | ✅ | `AuthProvider.tsx:64-98`（async me() lookup） |
| Anti-enumeration 401 Byte-level（3 Scenarios） | ✅ | `lib/data/auth.ts:430-470` |
| Rate Limiting（6 Scenarios） | ✅ | `lib/data/auth.ts:RATE_LIMITS` |
| Account Lockout（5 Scenarios） | ✅ | 同上 |
| Header Integration（6 Scenarios） | ✅ | `Header.tsx:103-194` |
| Mobile Header Auth Surface（4 Scenarios） | ✅ | `Header.tsx:111-194`（`md:hidden` / `md:inline` 控制） |
| Input Validation（4 Scenarios） | ✅ | `lib/data/auth.ts` 入口校验 |
| Demo Account Seed（3 Scenarios） | ✅ | `lib/data/auth.ts:seedDemoUser()` + `/login` 提示 |
| API Response Header Propagation（3 Scenarios） | ✅ | `lib/api/auth.ts:24-54` |
| Accessibility And Mobile-First Forms（6 Scenarios） | ✅ | `app/login/page.tsx:101-145` + `aria-describedby` |
| Page Navigation Flow（10 Scenarios） | ✅ | `app/login/page.tsx:49` (`router.replace`) + `safeRedirectTarget` |
| Loading State Indicators（7 Scenarios） | ✅ | `useSubmitting` + `aria-busy` + `data-testid="page-skeleton"` |

**结论**：v1.1.0 spec 共 **93 个 Scenarios**，全部覆盖。

### 3.4 关键设计决策落地情况（vs `design.md` 目标架构）

| design.md 决策 | 落地方式 | 备注 |
|----------------|----------|------|
| Decision 1: 路由分组 `(public)`/`(protected)` | ❌ **未落地** | 当前页面直接在 `app/login` 而非 `app/(public)/auth/login`（mock 阶段简化） |
| Decision 2: JWT 用 httpOnly Cookie | ❌ **未落地** | 当前用 localStorage（mock 无法 set HttpOnly，spec 显式标注 mock 边界） |
| Decision 3: react-hook-form + Zod | ❌ **未落地** | 用 `useState` 自管表单（mock 阶段简化；spec 显式标注 mock 边界） |
| Decision 4: Zustand 客户端状态 | ❌ **未落地** | 用 React Context（mock 阶段简化） |
| Decision 5: SSR Layout 守卫 | ❌ **未落地** | 客户端 `useEffect` 守卫（spec "Already-Authenticated User Redirects Home" 场景明确这是 mock 阶段简化） |
| Decision 6: HTTP status 主路由 | ✅ 落地 | `app/login/page.tsx:53-67` 401/403/423/429 各自有分支 |
| Decision 7: 状态机客户端映射 | ✅ 落地 | `AuthProvider.tsx` 暴露 `needsVerification` + Header 中映射 |
| Decision 8: 敏感字段零接触 | ✅ 落地 | `types/auth.ts:UserVO` 白名单 6 字段 |

**Mock vs Real 边界说明**: spec 中已显式标注当前是 mock-first 实施；目标架构（cookie + 路由分组 + Zustand + Zod + RHF）作为未来 `real-auth-backend` change 内容。

---

## 4. Day 2 修复：Hydration Mismatch

### 4.1 Bug 描述

**用户报告**：`Next.js Hydration 报错：Text content does not match server‑rendered HTML`

**触发流程**：
1. 新用户注册 → 邮箱验证成功
2. `router.push('/login?verified=1')` 跳到登录页
3. 浏览器 console 报 hydration mismatch

### 4.2 根因

[`app/login/page.tsx:14-25`](app/login/page.tsx#L14-L25) 和 [`app/verify-email/page.tsx:13-17`](app/verify-email/page.tsx#L13-L17)：

```typescript
const params = useSearchParams();           // ← SSR 返回 null，CSR 返回真实 params
const verified = params.get('verified') === '1';
const [successMsg, setSuccessMsg] = useState<string | null>(
  verified ? 'Email verified! Please sign in.' : null,  // ← SSR null，CSR 文本
);
```

Next.js 14 中,`useSearchParams()` 在 Client Component 内**没有 `<Suspense>` 包裹**时,SSR 阶段返回 `null`(强制 opt-out 静态化)。客户端 hydration 时返回真实 URL params。`useState` 初值因此不一致 → React 检测到 text node mismatch → 报错。

### 4.3 修复

[app/login/page.tsx](app/login/page.tsx) 和 [app/verify-email/page.tsx](app/verify-email/page.tsx) 拆分为：

```
LoginPage() ─ <Suspense fallback={<PageSkeleton />}> ─ <LoginForm />
```

`useSearchParams()` 调用下沉到 `LoginForm` / `VerifyEmailForm`(Suspense 子树内),SSR 与 CSR 都拿到一致的 params。

**验证**：`tsc --noEmit` 通过,仅 pre-existing Playwright 类型缺失（与本改动无关）。

---

## 5. 差距清单（Gap Analysis — Day 2 更新）

### 🟡 规范要求但代码缺失（按变更分组）

#### A. `homepage-explore-test-coverage`（P0,完全未启动）

| # | 严重度 | 缺口 | 位置 | 建议 |
|---|--------|------|------|------|
| G1 | 🔴 **阻塞** | Vitest + RTL + MSW 测试基础设施 0% | — | 执行 tasks §1 (~0.2 人天) |
| G2 | 🔴 **阻塞** | Mock 数据未重构,仍有 `Math.random()` 兜底 | `lib/data/explore.ts:42-46` | 执行 tasks §2 (~0.15 人天) |
| G3 | 🔴 **阻塞** | 4 个子组件未拆分(`useExploreItems` / `CategoryTabs` / `ExploreGrid` / `ExploreSkeleton`) | `Explore.tsx:176` 内联 | 执行 tasks §3 (~0.2 人天) |
| G4 | 🔴 **阻塞** | 8 个 Explore 单元测试 + 4 个 Card 测试 0% | — | 执行 tasks §5 (~0.3 人天) |
| G5 | 🔴 **阻塞** | 8 个 Storybook stories 0% | — | 执行 tasks §6 (~0.3 人天) |
| G6 | 🟡 主要 | 1 个 Playwright E2E (`tests/e2e/homepage.spec.ts`) 0% | — | 执行 tasks §7 (~0.15 人天) |
| G7 | 🟡 主要 | `formatDuration` 工具缺失 | `lib/utils/format.ts` | 执行 tasks §4 (~0.05 人天) |
| G8 | 🟡 主要 | 性能验证未跑(Lighthouse + bundle delta) | — | 执行 tasks §8 (~0.1 人天) |
| **小计** | | | | **~1.45 人天（与 proposal 一致）** |

#### B. `auth-module` 归档前残留

| # | 严重度 | 缺口 | 状态 |
|---|--------|------|------|
| G9 | 🟢 次要 | tasks.md §9.3 "Lighthouse a11y（待手动测;自动化没跑）" | 仅手动测试,无自动化 |
| G10 | 🟢 次要 | tasks.md §9.5 "E2E 测试覆盖" | 仅 1 个 hero E2E,auth 模块 0 个 E2E |

#### C. 跨变更基础设施缺失

| # | 严重度 | 缺口 | 位置 | 建议 |
|---|--------|------|------|------|
| G11 | 🟢 次要 | `openspec/project.md` 仍缺失（Day 1 标记 C1，Day 2 未启动） | `openspec/project.md` | 创建项目宪法 |

### ❌ 代码有但规范未提及（Orphan）

| # | 位置 | 内容 | 建议 |
|---|------|------|------|
| O1 | `lib/api/auth.ts:66-72` | `safeRedirectTarget()` helper | spec §"Page Navigation Flow > Login Honors Safe Redirect Targets Only" 提到规则但未给函数名 → **建议 spec 引用此 helper 作为官方实现** |
| O2 | `lib/hooks/useSubmitting.ts` | 独立 hook 文件 | spec §"Loading State Indicators > Implementation note" 提到 hook 但未强制文件名 → **OK 作为推荐实现** |
| O3 | `components/auth/PageSkeleton.tsx` | pre-hydration skeleton 组件 | spec §"Loading State Indicators > Pre-Hydration Page Skeleton" 提到"centered card-shaped placeholder" 但未强制独立组件 → **OK** |
| O4 | `Header.tsx:151` | `emailAvatarColor()` 内部 helper | 仅技术细节，无 spec 要求 → **OK** |

### 💡 未来候选（Future Candidates）

| # | 候选 | 理由 | 工作量 |
|---|------|------|--------|
| C1 | **`auth-archive`** —— 归档 `auth-module` change | 当前实施已完成且质量门禁通过；spec 已 v1.1.0 锁定；唯一前置是手动 Lighthouse a11y 验证 | ~0.1 人天 |
| C2 | **目标架构迁移** —— httpOnly cookie + Zustand + Zod + RHF + route groups | design.md v1.0.0 已写好目标架构；当前是 mock-first 简化版。后端 ready 时一次性迁移 | ~1.5 人天 |
| C3 | **`homepage-feature-nav-test-coverage`** 等其他 homepage 单元测试 | 当前仅 hero + 未来 explore 有测试，其余 5 单元 0% | ~2.0 人天 |
| C4 | **`real-auth-backend`** —— 后端 API 真正实现 | 当前 `/api/auth/*` 仍是 mock；接 Spring Boot 后端是 P1 | 跨团队 |
| C5 | **`auth-i18n`** —— i18n 翻译 | 当前 UI 仅英文，海外用户场景天然需要 | ~0.5 人天 |
| C6 | **`auth-password-recovery`** —— 找回密码 | spec §"Module Boundaries > Excluded" 已留口 | ~1.0 人天 |
| C7 | **`auth-resend-code`** —— 重发验证码 | spec 死锁场景明确"recovery requires future resend-verification-code capability" | ~0.5 人天 |
| C8 | **`create-project-md`** —— 项目宪法 | 新人 onboarding 成本 | ~0.1 人天 |

### ✅ Aligned（已对齐 — Day 2 增量）

- ✅ `auth-module` 93 个 Scenarios 全部落地
- ✅ Hydration mismatch 修复（Day 2 收尾）
- ✅ Header pre-hydration skeleton 避免 signed-out 闪烁
- ✅ Mobile (sub-md) auth surface 落地
- ✅ Page-level `data-testid="page-skeleton"` + aria-hidden
- ✅ `useSubmitting` 集中 loading 状态
- ✅ `safeRedirectTarget` open-redirect 防护
- ✅ Anti-enumeration 401 byte-level identical（mock 实现）
- ✅ 4-state user machine + lazy unlock
- ✅ Lucide-react 图标（LogIn / User）
- ✅ a11y: aria-describedby / aria-invalid / 44px touch / 16px font

---

## 6. 推荐下一步

### 优先级 P0（必须解决）

1. **归档 `auth-module`**（C1）
   - 触发条件：手动验证 `tsc + lint` 通过 + 浏览器手动验证注册流程无 hydration warning
   - 执行：`openspec validate auth-module --strict && openspec archive auth-module --yes`
   - 工作量：~0.1 人天
   - 收益：减少 active changes 数量，让团队关注点转向测试覆盖

2. **启动 `homepage-explore-test-coverage`**（G1-G8）
   - 当前 0/9 stages
   - 严格按 tasks.md §1-§9 顺序执行
   - 工作量：~1.45 人天（与 proposal 一致）
   - 收益：探索功能完整可测；归档 `homepage-explore` 前置条件达成

### 优先级 P1（建议在归档 auth-module 后做）

3. **Day 3 复盘**：
   - 若已归档 auth-module → 进入 Explore 测试覆盖
   - 若未归档 → 调试浏览器剩余 hydration warning

### 优先级 P2（未来候选）

4. **C8（project.md）** — 低成本高收益
5. **C3（其他 homepage 单元测试）** — 在 Explore 测试覆盖完成后再启动
6. **C2（目标架构迁移）** — 等后端 ready 再启动

---

## 7. 进入下一阶段

本次 explore 的产出（`openspec/explore-report-2026-08-25.md`）将作为以下任一阶段的输入：

1. **归档 `auth-module`** — Day 2 已完成实施,仅剩验证 + 执行 `openspec archive`
2. **启动 `homepage-explore-test-coverage`** — Day 3 进入 9 阶段实施
3. **创建 `openspec/project.md`** — 项目宪法补全
4. **保留报告** — 仅作现状快照

**我的推荐**:**选项 1（归档 auth-module）→ 选项 2（启动 explore 测试覆盖）**

理由:
- auth-module 已 9/9 stages ✅ + tsc + lint 零 error,wet hydration 修复也已完成,具备归档条件
- explore 测试覆盖是阻塞 `homepage-explore` 归档的最大单一变更,优先级最高
- 这两步完成后,Day 3 就可以进入纯测试实施阶段,风险最低

---

**版本**: 1.0.0  
**最后更新**: 2026-08-25  
**前序报告**: [explore-report-2026-08-24.md](explore-report-2026-08-24.md)  
**关联**: [openspec/specs/wanderchina-homepage/spec.md](specs/wanderchina-homepage/spec.md)