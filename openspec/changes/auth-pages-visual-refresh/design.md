# Design: auth-pages-visual-refresh

> **Change**: auth-pages-visual-refresh
> **Version**: 1.0.0
> **Last Updated**: 2026-08-27
> **Related**: [proposal.md](proposal.md) / [tasks.md](tasks.md) / [specs/auth-pages-visual-refresh/spec.md](specs/auth-pages-visual-refresh/spec.md)

---

## Context

3 个 auth page 当前样式 vs 产品其他部分的视觉语言有显著落差（见 [proposal.md](proposal.md) 的对照表）。本次 change 在**不动 form logic / API / state / a11y / cookie / traceId** 的前提下，引入共享 primitives + brand-aligned shell，对齐 Hero / FeatureNav 已建立 pattern。

## Goals / Non-Goals

**Goals**:

- 3 个 auth page 视觉与 Hero / FeatureNav / Header 一致（chip + 大字 + 卡片 + motion）
- 共享 primitives 收敛重复 class 串（DRY win，不是 over-engineer）
- 保留并强化 a11y
- 零 functional 改动（form submit / error / cookie / traceId 全不动）

**Non-Goals**:

- 不加 Header / Footer（auth pages 是"专注表单"定位，与 Hero "营销沉浸"区分）
- 不改 `lib/api/*` / `lib/data/*` / `AuthProvider` / `AuthErrorBanner` / `PageSkeleton`
- 不加 e2e / 单元测试（项目 auth 0 测试覆盖；YAGNI；单独 change 建测试套件）
- 不加 forgot-password / OAuth / 第三方登录（spec 不覆盖）
- 不动 `tailwind.config.ts` / `app/globals.css`（brand tokens / 动画已存在）
- 不改后端

## Decisions

### Decision 1: 用 soft gradient 背景，不用 Hero 的 dark gradient

**Context**: Hero 用 `from-brand-primary via-indigo-700 to-indigo-900` 深色 gradient + 图片。auth pages 是**专注表单**定位。

**Decision**: auth pages 用 `bg-gradient-to-br from-brand-surface via-white to-indigo-50` soft gradient——明亮、暗示品牌色，但不抢表单视觉。

**Rationale**:
- 表单内容（白底卡片）需要在**浅色背景**上才能拉出层级
- 深色背景会让白卡变"漂浮"，与"专注填写"心智冲突
- 仍带 indigo-50 暗示品牌色，与 Hero 心智连贯

### Decision 2: 抽 `<AuthInput>` + `<AuthSubmitButton>` primitives

**Context**: 3 个 page 共 6 处 `<input>` + 4 处 submit `<button>`，class 串重复。Explore agent 确认**无 `components/ui/`**——无现有 shared primitive。

**Decision**: 新建 `AuthInput` + `AuthSubmitButton` 两个 primitive，3 页全部复用。

**Rationale**:
- DRY win 是真实的——不是 over-engineer
- a11y 集中管理（`aria-describedby` 联动 hint / error、`aria-invalid`、`autoComplete`）
- 修改视觉（focus ring / hover）只改一处

**Alternatives Considered**:
- 抽 1 个巨型 `<AuthField>` 包 label + input + hint + error——**拒绝**（control over 拆分 primitive；输入 label / error 在不同 page 有差异）
- 不抽 primitive 直接抄——**拒绝**（重复 class 串是真实技术债）

### Decision 3: `<AuthPageShell>` 提供 chip + title + subtitle + 卡片 + footer slots

**Context**: 3 个 page 都有 chip、hero-style title、subtitle、white card wrapper、"已有账号 / 新用户" 链接。

**Decision**: `<AuthPageShell>` 提供固定骨架，page 通过 props 注入 chip 文案、title（含 accent gradient span）、subtitle、表单内容、footer links。

**Rationale**:
- 3 页统一布局 → 复用
- `title` 类型 `ReactNode` 允许 `<span className="bg-gradient-to-r from-brand-accent to-amber-300 bg-clip-text text-transparent">highlight</span>` 复用 Hero.tsx:55 的 text gradient

**Alternatives Considered**:
- 不用 shell，3 页直接复制 header + card wrapper——**拒绝**（header 重复是真实技术债）
- shell 内置 social proof 行——**拒绝**（social proof 应作为单独 `<SocialProofLine>` 由 page 决定是否展示；本期 3 页全展示）

### Decision 4: `<AuthStepIndicator>` 只做 2-step register

**Context**: register 是 step 1（创建账号）→ step 2（验证邮箱）。当前无视觉指示，用户不知道 step 2 是 step 1 的延续。

**Decision**: 新建 `<AuthStepIndicator>`，仅 register 用；verify-email 作为 register step 2 的独立入口也显示 `currentStep={2}`。

**Rationale**:
- 视觉提示强化"这两步是同一流程"心智
- 当前 / 当前 / 已完成 三态视觉（brand-accent / slate / emerald-500 ✓）

**ponytail**：
> ponytail: AuthStepIndicator 只做 2-step register；未来 >2-step 流程（onboarding / KYC）需重写为可配置 steps 数组，本期不做。

### Decision 5: register / verify-email 的 `hydrated` 从 local state 收敛为 `useAuth().hydrated`

**Context**: login 用 `useAuth().hydrated`（global flag from AuthProvider），register/verify-email 用 `useState(false) + useEffect(() => setHydrated(true), [])`——不一致。

**Decision**: register / verify-email 改用 `useAuth().hydrated`，去掉 local state。

**Rationale**:
- 单一来源——避免双重 hydration 触发
- AuthProvider 的 `useEffect` 在 `me()` 完成后置 `true`，更精确反映"用户状态已加载"
- local state 立即置 true，会让用户状态未加载前就显示 auth-UI → 闪烁

**ponytail**：
> ponytail: register/verify-email 的 hydrated 从 local useState 收敛为 useAuth().hydrated —— 顺手统一，不属于本 change 核心范围；如 reviewer 想分 PR 可拆。

### Decision 6: 新增 lucide-react 图标 4 个（Mail / KeyRound / Sparkles / CheckCircle2）

**Context**: 项目已用 lucide-react 3 处（Header / AuthErrorBanner）。

**Decision**: 新增 4 个图标用于 AuthSubmitButton icon + AuthStepIndicator 已完成勾。

**Rationale**: 保持 icon lib 一致；不引入 emoji-only（部分浏览器 emoji 渲染不一致）+ inline SVG（重复 4 次）。

## Risks / Trade-offs

| Risk | Impact | Mitigation |
|---|---|---|
| 视觉偏离品牌 | 评审者否定 | 严格复用 Hero / FeatureNav / Header 已建立的 class pattern |
| 引入 hydration mismatch | white screen / flicker | 复用 useAuth().hydrated；新组件避免用 Date / window |
| `motion-reduce:` 没加全 | 无障碍违规 | 全栈 review；每个 animate-* 都配 motion-reduce:animate-none |
| smoke-auth 破坏 | CI 红 | smoke 只测 mock 逻辑（envelope / cookie / 401 byte-identical），不依赖视觉 className——已确认无影响 |
| TypeScript strict 不通过 | build 失败 | 新 primitive 用 explicit Props interface；onChange 类型用 `(v: string) => void` 避免 any |
| 用户对 soft gradient 反馈负面 | 改 design | design.md Decision 1 标注备用：若用户要"完全白底"或"dark mode"，单文件改 `<AuthPageShell>` 即可 |

## 复用已建立的 pattern

| 复用源 | 用在哪 |
|---|---|
| [tailwind.config.ts](tailwind.config.ts) brand.* tokens | 全局 |
| `animate-fade-in` / `animate-slide-up` + `motion-reduce:animate-none` | chip / title / subtitle / 卡片 wrapper（参考 [Hero.tsx:47](components/homepage/Hero.tsx#L47) / [FeatureNav.tsx:24](components/homepage/FeatureNav.tsx#L24)） |
| `min-h-[44px]` touch target | submit button / step indicator circles |
| `focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2` | 所有 button / link |
| `bg-gradient-to-r from-brand-accent to-amber-300 bg-clip-text text-transparent` text gradient | title highlight（直接复用 [Hero.tsx:55](components/homepage/Hero.tsx#L55)） |
| [Hero.tsx](components/homepage/Hero.tsx) 的 social proof 数字 | `<SocialProofLine>`（4.9 / 12,000+ / 50+） |
| [AuthErrorBanner.tsx](components/auth/AuthErrorBanner.tsx) | error 展示（已在 3 页用，本次继续复用） |
| [PageSkeleton.tsx](components/auth/PageSkeleton.tsx) | Suspense fallback（不动） |
| [lucide-react](https://lucide.dev)（已在用 `LogIn` / `User` / `X`） | 新增：`Mail` / `KeyRound` / `Sparkles` / `CheckCircle2` |
| `useSubmitting` ([lib/hooks/useSubmitting.ts](lib/hooks/useSubmitting.ts)) | 3 页继续用 |
| `useAuth` ([components/auth/AuthProvider.tsx](components/auth/AuthProvider.tsx)) | 3 页统一用 `hydrated` |

---

**版本**: 1.0.0
**最后更新**: 2026-08-27
**关联**: [proposal.md](proposal.md) / [tasks.md](tasks.md) / [specs/auth-pages-visual-refresh/spec.md](specs/auth-pages-visual-refresh/spec.md)