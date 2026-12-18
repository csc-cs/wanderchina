# Styling Conventions（Tailwind + Design Tokens）

> **状态**：v0.1.0 · 2026-09-01 · 来源：`tailwind.config.ts` + `config/*.ts` + auth 视觉刷新  
> **适用**：所有新 UI 组件。  
> **重要**：**项目当前未使用 shadcn/ui**（无 `@radix-ui` / `class-variance-authority` / `cn()`）；如需引入须开独立 change。

---

## 1. 设计 Token（Tailwind 主题）

所有颜色 / 字体 / 动画从 [`tailwind.config.ts`](../../tailwind.config.ts) 读，**禁止硬编码 hex 值**。

| Token | 值 | 用途 |
|---|---|---|
| `brand-primary` | `#4F46E5`（indigo-600） | 主色（按钮、链接、强调） |
| `brand-accent` | `#F59E0B`（amber-500） | CTA 强调 |
| `brand-surface` | `#F8FAFC`（slate-50） | 页面背景 |
| `brand-ink` | `#0F172A`（slate-900） | 主文字 |
| `brand-muted` | `#64748B`（slate-500） | 次文字 |
| `font-sans` | Inter + system fallback | 全局字体 |
| `animate-fade-in` | 0.5s ease-out | 入场淡入 |
| `animate-slide-up` | 0.4s ease-out | 上滑入场 |

**用法**：`bg-brand-primary` / `text-brand-ink` / `animate-fade-in`，不要写 `bg-[#4F46E5]` 或 `bg-indigo-600`。

---

## 2. 新增 Token

如需新颜色 / 字体 / 动画：
1. 在 `tailwind.config.ts` 的 `theme.extend` 加条目
2. 在 `config/<module>.ts` 加常量（**仅供 TS 代码用，不重复样式**）
3. PR 评审时附"为什么需要新 token"的 1 行理由

**禁止**：组件里写任意 hex 值（`#fff`、`#000` 也不行——用 `bg-white` / `bg-brand-surface`）。

---

## 3. 视觉模式

参考 auth 视觉刷新（[`components/auth/AuthPageShell.tsx`](../../components/auth/AuthPageShell.tsx)）：

- **背景**：soft gradient（`bg-gradient-to-br from-... via-... to-...`）
- **卡片**：`bg-white rounded-2xl shadow-*`
- **标题**：hero-style with accent gradient（`bg-gradient-to-r from-brand-primary to-brand-accent bg-clip-text text-transparent`）
- **入场**：`motion-safe:animate-fade-in` / `motion-safe:animate-slide-up`（带 `reduce:` 变体避免动画对前庭敏感用户不友好）

---

## 4. 响应式

- **移动优先**：默认 mobile，`sm:` / `md:` / `lg:` 渐进增强
- 断点遵循 Tailwind 默认（`sm: 640`、`md: 768`、`lg: 1024`、`xl: 1280`）
- 不自定义断点（避免与 Tailwind 默认冲突）
- 关键内容区宽度：`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8`

---

## 5. 组件库引入门槛

**当前 0 个 UI 库依赖**。如果 agent 决定引入（如 shadcn/ui、MUI、Ant Design）：

- 必须开独立 OpenSpec change（proposal + design + tasks + specs）
- 必须评估 bundle size 影响（next build 输出会暴露 First Load JS）
- 必须解决与现有 Tailwind token 的样式冲突

---

## 6. 命名

- 自定义 class 不引入（纯 Tailwind 工具类组合）
- 复杂组合抽成组件（不复制粘贴同一组合到多个文件）
- 文件：`PascalCase.tsx`（组件）；`kebab-case.ts`（配置/常量）