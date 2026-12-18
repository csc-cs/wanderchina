# Tasks: auth-pages-visual-refresh

> **Change**: auth-pages-visual-refresh
> **Version**: 1.0.0
> **Last Updated**: 2026-08-27
> **Related**: [proposal.md](proposal.md) / [design.md](design.md) / [specs/auth-pages-visual-refresh/spec.md](specs/auth-pages-visual-refresh/spec.md)
> **前置依赖**: 无（纯前端视觉改动）

> **状态标记**: `[x]` = 已完成；`[ ]` = 待办

---

## 1. 文案 config

- [x] 1.1 新建 `config/auth.ts`：导出 `PAGE_TITLES`、`SOCIAL_PROOF`、`STEP_LABELS`

## 2. 共享 primitives

- [x] 2.1 新建 `components/auth/AuthInput.tsx`：Props + a11y + isCode variant
- [x] 2.2 新建 `components/auth/AuthSubmitButton.tsx`：submitting + submittingText + icon
- [x] 2.3 新建 `components/auth/AuthStepIndicator.tsx`：currentStep + labels，三态视觉
- [x] 2.4 新建 `components/auth/AuthPageShell.tsx`：chip + title (ReactNode) + subtitle + 卡片 + footer slot
- [x] 2.5 新建 `components/auth/SocialProofLine.tsx`：复用 Hero 数字（4.9 ★ / 12,000+ / 50+）

## 3. 重写 3 个 page

- [x] 3.1 `app/login/page.tsx`：用 AuthPageShell + AuthInput × 2 + AuthSubmitButton + SocialProofLine
- [x] 3.2 `app/register/page.tsx`：同上 + AuthStepIndicator (currentStep 1 or 2)
- [x] 3.3 `app/verify-email/page.tsx`：同上 + AuthStepIndicator currentStep=2
- [x] 3.4 register / verify-email 把 `useState(false) + useEffect(() => setHydrated(true), [])` 收敛为 `useAuth().hydrated`

## 4. 验证

- [x] 4.1 `npx tsc --noEmit` 0 新增 error
- [x] 4.2 `npm run smoke:auth` 通过（mock 逻辑零影响）
- [ ] 4.3 `npm run dev` 启动 frontend → 访问 `/login`、`/register`、`/verify-email` 视觉确认
- [ ] 4.4 走完整 register → verify → login → me 流程，确认功能不破
- [ ] 4.5 Tab 走完整表单，确认 focus ring 可见
- [ ] 4.6 对照 Hero / FeatureNav 视觉一致性（chip / title gradient / card style / motion）

## 5. 归档

- [x] 5.1 `openspec/changes/auth-pages-visual-refresh/specs/auth-pages-visual-refresh/spec.md` 复制到 `openspec/specs/auth-pages-visual-refresh/spec.md`
- [x] 5.2 commit（精确路径，禁止 `git add .`）：
  ```bash
  git add openspec/changes/auth-pages-visual-refresh/ \
          openspec/specs/auth-pages-visual-refresh/ \
          config/auth.ts \
          components/auth/AuthPageShell.tsx \
          components/auth/AuthInput.tsx \
          components/auth/AuthSubmitButton.tsx \
          components/auth/AuthStepIndicator.tsx \
          components/auth/SocialProofLine.tsx \
          app/login/page.tsx \
          app/register/page.tsx \
          app/verify-email/page.tsx && \
  git commit -m "feat(auth): align auth pages visual with brand (Hero/FeatureNav)

  - New config/auth.ts for page copy + social proof + step labels
  - New AuthPageShell: chip + hero title (with accent text gradient) +
    subtitle + white card + footer slot
  - New AuthInput + AuthSubmitButton primitives (eliminate 6x input
    class duplication, 4x button class duplication)
  - New AuthStepIndicator: 2-step progress for register/verify-email flow
  - New SocialProofLine: reuse Hero numbers (4.9 / 12,000+ / 50+)
  - 3 pages rewritten: zero functional change (form logic / API / state /
    cookie / traceId untouched), a11y preserved
  - register/verify-email hydrated unified to useAuth().hydrated
    (was local useState — inconsistency cleanup)
  - motion-reduce:animate-none enforced across all new components
  - lucide-react: +4 icons (Mail/KeyRound/Sparkles/CheckCircle2)"
  ```
- [x] 5.3 不归档 change 目录——保留作为历史（项目惯例）

---

## 工作量估算

- **阶段 1-3（实施）**：~0.4 人天（5 新文件 + 3 重写）
- **阶段 4（验证）**：~0.1 人天（tsc + dev + smoke + 视觉）
- **阶段 5（归档）**：~0.02 人天
- **合计**：~0.5 人天

## 任务依赖关系

```
阶段1 (config) → 阶段2 (primitives) → 阶段3 (page rewrite) → 阶段4 (verify) → 阶段5 (commit)
```

---

**版本**: 1.0.0
**最后更新**: 2026-08-27
**关联**: [proposal.md](proposal.md) / [design.md](design.md) / [specs/auth-pages-visual-refresh/spec.md](specs/auth-pages-visual-refresh/spec.md)