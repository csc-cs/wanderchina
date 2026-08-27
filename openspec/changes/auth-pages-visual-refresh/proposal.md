# Proposal: auth-pages-visual-refresh

## Why

`app/login` / `app/register` / `app/verify-email` 三个 auth page 当前样式与产品其他部分（[Hero](components/homepage/Hero.tsx) / [FeatureNav](components/homepage/FeatureNav.tsx) / [Header](components/layout/Header.tsx) / [Footer](components/layout/Footer.tsx)）有显著落差：

| 维度 | 当前 auth pages | 产品其他部分 |
|---|---|---|
| 背景 | 单色 `bg-brand-surface` | Hero dark gradient + 图片；FeatureNav section 上下 `py-16 sm:py-20` 留白节奏 |
| 顶部 | 小 logo + 一行 subtitle | 大字号 hero title + accent gradient 高亮 + chip 徽章 |
| CTA | 单色 indigo 实色 | 双 CTA 配色（白底 + brand-primary）+ shadow-lg + scale hover |
| Motion | 无 | `animate-fade-in` / `animate-slide-up` + `motion-reduce:animate-none`（Hero / FeatureNav / CityQuickEntry / HotSpots / ExploreCard / AiEntry 一致） |
| Social proof | 无 | Hero "4.9 ★ 12,000+ travelers · 50+ cities" |
| Step 指示 | register 2-step 无视觉 | 无对应——可借鉴 FeatureNav step-by-step 节奏 |
| a11y | 已做得很好 | 一致——必须保留 |

**直接后果**：用户在 homepage（沉浸式品牌体验）走完后点 "Sign in" 跳到 `/login`，视觉风格断崖式下降——破坏产品一致性心智。这是首次接触产品后端的关键转化漏斗。

## What Changes

1. **新建** [`config/auth.ts`](config/auth.ts)——文案常量（page titles、social proof、step labels）
2. **新建** [`components/auth/AuthPageShell.tsx`](components/auth/AuthPageShell.tsx)——3 页复用的 brand-aligned shell（chip + 大字 + 卡片 + social proof footer）
3. **新建** [`components/auth/AuthInput.tsx`](components/auth/AuthInput.tsx)——共享 input primitive（消除 6× class 串重复）
4. **新建** [`components/auth/AuthSubmitButton.tsx`](components/auth/AuthSubmitButton.tsx)——共享 submit button primitive（消除 4× class 串重复）
5. **新建** [`components/auth/AuthStepIndicator.tsx`](components/auth/AuthStepIndicator.tsx)——2-step 进度条（仅 register 用）
6. **修改** [`app/login/page.tsx`](app/login/page.tsx)——用新 primitives 重写视觉，零 functional 改动
7. **修改** [`app/register/page.tsx`](app/register/page.tsx)——同上 + 加 `<AuthStepIndicator>`
8. **修改** [`app/verify-email/page.tsx`](app/verify-email/page.tsx)——同上 + step 2 视觉化

## Capabilities

- (none — 这是 frontend 视觉刷新，不引入新 capability)

## Impact

- **新增文件**：5（4 组件 + 1 config）
- **修改文件**：3（3 个 auth page）
- **后端**：0
- **e2e / 单元测试**：0（项目 auth 0 测试覆盖；YAGNI）
- **现有 dependencies**：0 新增（纯 Tailwind + 已有 brand tokens + lucide-react 已用）
- **a11y**：保留并强化（focus-visible ring / aria-describedby / aria-busy / min-h-[44px]）
- **smoke-auth**：0 影响（测试 mock 逻辑，不依赖视觉 className）
- **断点**：移动端 (≤sm) / 平板 (md) / 桌面 ≥lg，与 Hero / FeatureNav 一致
- **Motion**：尊重 `prefers-reduced-motion`（`motion-reduce:animate-none` 全栈一致）

## Acceptance Criteria

- `app/login`、`app/register`、`app/verify-email` 三个 page 视觉对齐 Hero / FeatureNav 已建立 brand pattern
- 6 处 input class 串、4 处 submit button class 串收敛到新 primitive（无重复）
- register 2-step 有视觉进度指示（`<AuthStepIndicator>`），step 1 → step 2 切换可见
- 表单提交、错误处理、success 跳转、cookie 设置、traceId 行为**零变化**
- a11y 0 退化（aria-label / aria-invalid / aria-describedby / aria-busy / autoComplete / inputMode / pattern / min-h-[44px] 全保留）
- `npx tsc --noEmit` 0 新增 error
- `npm run smoke:auth` 仍通过

---

**版本**: 1.0.0
**最后更新**: 2026-08-27
**关联**: [design.md](design.md) / [tasks.md](tasks.md) / [specs/auth-pages-visual-refresh/spec.md](specs/auth-pages-visual-refresh/spec.md)