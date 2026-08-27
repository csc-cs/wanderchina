# auth-pages-visual-refresh Specification

## Purpose

wanderchina 三个 auth page（`app/login`、`app/register`、`app/verify-email`）的视觉样式与产品其他部分（[Hero](../../../../components/homepage/Hero.tsx) / [FeatureNav](../../../../components/homepage/FeatureNav.tsx) / [Header](../../../../components/layout/Header.tsx)）有显著落差。本 spec 不引入新 capability——是把"产品视觉一致性"显式建模，让 design.md 决策有 spec 锚点。

**核心交付**:

1. ✅ 共享 primitives（[AuthPageShell](../../../../components/auth/AuthPageShell.tsx) / [AuthInput](../../../../components/auth/AuthInput.tsx) / [AuthSubmitButton](../../../../components/auth/AuthSubmitButton.tsx) / [AuthStepIndicator](../../../../components/auth/AuthStepIndicator.tsx) / [SocialProofLine](../../../../components/auth/SocialProofLine.tsx)）抽出
2. ✅ `config/auth.ts` 文案集中
3. ✅ 3 个 auth page 用 primitives 重写，零 functional 改动
4. ✅ 6 处 input class 串 + 4 处 submit button class 串收敛（无重复）
5. ✅ register 2-step 有 `<AuthStepIndicator>` 视觉进度
6. ✅ a11y 全保留（aria-label / aria-invalid / aria-describedby / aria-busy / autoComplete / inputMode / pattern / min-h-[44px]）

**Out of Scope**:

- 不加 Header / Footer（保持"专注表单"定位）
- 不加 forgot-password / OAuth / 第三方登录
- 不动 `lib/api/*` / `lib/data/*` / `AuthProvider` / `AuthErrorBanner` / `PageSkeleton`
- 不加 e2e / 单元测试（YAGNI；单独建测试套件）
- 不动后端
- 不动 `tailwind.config.ts` / `app/globals.css`

---

## Requirements

### Requirement: Brand-Aligned Auth Page Visual Language

The system MUST render the 3 auth pages with a visual language consistent with [Hero](../../../../components/homepage/Hero.tsx), [FeatureNav](../../../../components/homepage/FeatureNav.tsx), and [Header](../../../../components/layout/Header.tsx) — using brand tokens, motion patterns, and card styles established elsewhere in the product.

#### Scenario: Auth Page Uses Brand Chip

- **WHEN** any of `/login`, `/register`, `/verify-email` is rendered
- **THEN** the page shows a pill-shaped chip above the form
- **AND** the chip has `bg-brand-primary/10` background, `border-brand-primary/20` border, `text-brand-primary` text
- **AND** the chip copy is "For English-speaking travelers" (matches Hero chip)

#### Scenario: Auth Page Hero-Style Title With Accent Gradient

- **WHEN** any auth page is rendered
- **THEN** the page title is rendered at large scale (`text-[28px] sm:text-4xl md:text-5xl font-bold`)
- **AND** the title contains an inline `<span>` with `bg-gradient-to-r from-brand-accent to-amber-300 bg-clip-text text-transparent` for emphasis (e.g. "China" in "Welcome back to China")
- **AND** the title has `animate-slide-up` + `motion-reduce:animate-none`

#### Scenario: Auth Page Subtitle

- **WHEN** any auth page is rendered
- **THEN** a subtitle appears below the title with `text-base sm:text-lg text-brand-muted max-w-md mx-auto`
- **AND** the subtitle copy matches [config/auth.ts](../../../../config/auth.ts) `PAGE_TITLES[page].subtitle`

#### Scenario: Auth Page Card Wrapper

- **WHEN** any auth page is rendered
- **THEN** the form is wrapped in a card with `w-full max-w-md rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm`
- **AND** the card has `animate-slide-up motion-reduce:animate-none`

#### Scenario: Auth Page Soft Brand Gradient Background

- **WHEN** any auth page is rendered
- **THEN** the page background is `min-h-screen flex items-center justify-center bg-gradient-to-br from-brand-surface via-white to-indigo-50 px-4 py-12`
- **AND** the background is light/bright (NOT Hero's dark gradient) — auth is "focus on form" positioning

### Requirement: Shared Form Primitives Eliminate Class Duplication

The system MUST provide `<AuthInput>` and `<AuthSubmitButton>` primitives that absorb the 6 input class strings and 4 submit button class strings currently duplicated across the 3 auth pages.

#### Scenario: AuthInput Renders Standard Input Styling

- **WHEN** an `<AuthInput>` is rendered
- **THEN** the underlying `<input>` has classes `w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:border-brand-primary disabled:bg-slate-50 disabled:cursor-not-allowed`
- **AND** the input is wrapped in a `<label>` + optional hint/error with `aria-describedby` linkage
- **AND** `aria-invalid={!!error}` reflects error state

#### Scenario: AuthInput IsCode Variant For Verification Code

- **WHEN** an `<AuthInput isCode>` is rendered
- **THEN** the input additionally has classes `tracking-widest text-center font-mono`
- **AND** `autoFocus` is set
- **AND** `inputMode="numeric"` + `pattern="[0-9]{6}"` + `maxLength={6}` are applied

#### Scenario: AuthSubmitButton Shows Submitting State

- **WHEN** `<AuthSubmitButton submitting>` is rendered
- **THEN** the button shows the `submittingText` instead of `children`
- **AND** the button is `disabled`
- **AND** `aria-busy="true"` is set
- **AND** the button has classes `w-full min-h-[44px] rounded-full bg-brand-primary px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 transition-all hover:scale-[1.02] motion-reduce:hover:scale-100`

### Requirement: Register Shows 2-Step Progress Indicator

The system MUST render a 2-step visual progress indicator on the register page and verify-email page, signaling that "Verify email" is a continuation of the "Create account" flow.

#### Scenario: Register Step 1 Shows Indicator At Step 1

- **WHEN** the user is on `/register` and has not submitted the form
- **THEN** `<AuthStepIndicator currentStep={1} labels={['Create account', 'Verify email']} />` is rendered above the form
- **AND** step 1 circle has `bg-brand-accent border-brand-accent text-white` (current)
- **AND** step 2 circle has `bg-white border-slate-300 text-brand-muted` (future)
- **AND** the connecting line between them has `bg-slate-200`

#### Scenario: Register Step 2 Shows Indicator At Step 2

- **WHEN** the user has submitted the register form and the page transitions to the verification sub-step
- **THEN** step 1 circle has `bg-emerald-500 border-emerald-500 text-white` with a checkmark (completed)
- **AND** step 2 circle has `bg-brand-accent border-brand-accent text-white` (current)
- **AND** the connecting line between them has `bg-brand-accent`

#### Scenario: Verify-Email Page Shows Indicator At Step 2

- **WHEN** the user lands on `/verify-email` (direct deep link or post-registration)
- **THEN** `<AuthStepIndicator currentStep={2}>` is rendered
- **AND** step 1 shows as completed (emerald checkmark)
- **AND** step 2 shows as current (brand-accent)

### Requirement: Social Proof Reuses Hero Numbers

The system MUST display the same social proof numbers on the 3 auth pages that the homepage Hero displays, to reinforce brand consistency.

#### Scenario: Social Proof Line Appears On Login

- **WHEN** `/login` is rendered
- **THEN** a `<SocialProofLine>` appears below the form
- **AND** it shows: "Trusted by travelers ★ 4.9 · 12,000+ explorers · 50+ cities"

#### Scenario: Social Proof Line Appears On Register And Verify-Email

- **WHEN** `/register` or `/verify-email` is rendered
- **THEN** the same `<SocialProofLine>` is shown
- **AND** the numbers exactly match Hero's social proof block (4.9 / 12,000+ / 50+)

### Requirement: Functional Behavior Unchanged

The system MUST NOT change any functional behavior of the 3 auth pages — only visual presentation.

#### Scenario: Login Form Submit Still Calls Backend

- **WHEN** the user submits `/login` form
- **THEN** `login({ email, password })` from `lib/api/auth.ts` is invoked
- **AND** `signIn(res.body.data.user)` is called on success
- **AND** `setFormError(res.body.message)` is called on error
- **AND** the redirect to `redirectTo ?? '/'` happens after sign-in

#### Scenario: Register Form Submit Still Calls Backend

- **WHEN** the user submits `/register` step 1
- **THEN** `register({ email, password })` is invoked
- **AND** on success the page transitions to step 2 (verify email sub-form)
- **AND** all 5 status-code error branches (400 / 401 / 410 / 423 / 429) are preserved

#### Scenario: Verify-Email Form Submit Still Calls Backend

- **WHEN** the user submits `/verify-email` form
- **THEN** `verifyEmail({ email, verificationCode })` is invoked
- **AND** on success the page navigates to `/login?verified=1`
- **AND** all 5 status-code error branches are preserved

#### Scenario: Hydration Is Safe

- **WHEN** any auth page is rendered
- **THEN** no hydration mismatch occurs (verified by `npx tsc --noEmit` + manual smoke)
- **AND** the form renders the same on SSR and first client paint
- **AND** `<Suspense fallback={<PageSkeleton/>}>` wraps the form on `/login` and `/verify-email`
- **AND** `/register` does NOT need Suspense (no `useSearchParams`)

### Requirement: Accessibility Preserved And Strengthened

The system MUST preserve all existing accessibility attributes and add new ones where shared primitives make it easier.

#### Scenario: Focus Ring Visible On Tab

- **WHEN** the user tabs through any auth page
- **THEN** every focusable element shows a `focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2` outline
- **AND** no element loses focus visibility due to the redesign

#### Scenario: Touch Targets Are 44px Tall

- **WHEN** any auth page is rendered
- **THEN** all interactive elements (buttons, links, inputs) have `min-h-[44px]`
- **AND** no element becomes smaller than the existing baseline

#### Scenario: Screen Reader Announces Errors

- **WHEN** a form error appears via `<AuthErrorBanner>`
- **THEN** `role="alert"` + `aria-live="assertive"` is set
- **AND** `<AuthInput error>` sets `aria-invalid="true"` + `aria-describedby` linking to the error message

#### Scenario: Motion Respects Reduced Motion Preference

- **WHEN** the user has `prefers-reduced-motion: reduce` set
- **THEN** all `animate-fade-in` / `animate-slide-up` animations are disabled via `motion-reduce:animate-none`
- **AND** all `hover:scale-*` / `hover:translate-y-*` transforms are disabled via `motion-reduce:hover:scale-100` / `motion-reduce:transition-none`

---

**版本**: 1.0.0
**最后更新**: 2026-08-27
**关联**: 已应用 [integrate-openapi spec](../../../../specs/integrate-openapi/spec.md) / [fix-auth-success-envelope spec](../../../../specs/fix-auth-success-envelope/spec.md)
**适用代码**: `config/auth.ts`、`components/auth/{AuthPageShell,AuthInput,AuthSubmitButton,AuthStepIndicator,SocialProofLine}.tsx`、`app/{login,register,verify-email}/page.tsx`