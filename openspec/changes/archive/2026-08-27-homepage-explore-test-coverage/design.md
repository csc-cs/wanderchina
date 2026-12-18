# Design: homepage-explore-test-coverage（测试架构与重构决策）

> **Change**: homepage-explore-test-coverage  
> **Version**: 1.0.0  
> **Last Updated**: 2026-08-24  
> **Related**: proposal.md / tasks.md / specs/homepage-explore-test-coverage/spec.md

---

## Context

`homepage-explore` 的 8 个 Scenario 已在 `homepage-explore/spec.md` 中明确，但**所有验收依赖人眼或开发服务器**。本次 change 的目标是用自动化测试覆盖这 8 个 Scenario，并为后续重构（增加新分类 / 新字段 / 新交互）提供安全网。

**核心挑战**：

1. Next.js 14 App Router + `'use client'` 组件如何在 Vitest 中渲染
2. React Query 状态如何在测试中隔离（每个测试一个 fresh QueryClient）
3. MSW v2 handler 怎么组织（路由级 vs endpoint 级）
4. Storybook 8 怎么集成 Next.js（不引入 nextjs 插件，绕开 App Router）

## Goals / Non-Goals

**Goals:**

- 8 个单元测试覆盖 `homepage-explore/spec.md` 的 8 个核心 Scenario
- 8 个 Storybook stories 对应 5 分类 + 加载 / 空 / 错误态
- 1 个 E2E 覆盖 tab 切换 + 卡片点击 + Quick View 抽屉
- 移除 mock 数据中的 `Math.random()` 兜底，固定 12 条 explore 数据
- 拆分 4 个文件从 Explore.tsx 到独立模块
- 补全 `formatDuration()` 工具函数
- 验证 `npm run build` 增量 < 30KB gzip

**Non-Goals:**

- 不引入 Chromatic（visual regression SaaS），用 Playwright 截图代替
- 不引入覆盖率门禁（thresholds），仅做参考
- 不引入 GitHub Actions CI（本项目无 CI 基础设施，proposal 不在此 change 内）
- 不修改后端 API
- 不重写 `homepage-explore` 的核心逻辑（仅拆分 + 补测试）

## Decisions

### Decision 1: 测试框架 = Vitest 1.x + RTL + MSW 2.x

**Context**: Next.js 14 官方推荐 Vitest，Vite 生态、快、与 React Query 配合好。

**Decision**:

- **Vitest 1.6.x**（最新稳定版，与 Next.js 14 兼容）
- **@testing-library/react 16.x**（支持 React 18）
- **@testing-library/jest-dom 6.x**（toHaveClass 等匹配器）
- **jsdom 25.x**（测试 DOM 环境）
- **MSW 2.x**（handler 用新 `http.get()` API）
- **happy-dom** 不选（与 React Query 的 jsdom 兼容性更好）

**Rationale**:

- Vitest 与项目现有 Vite 配置无冲突
- MSW v2 比 v1 体积小 60%，API 更简洁
- RTL 是 React 生态事实标准

### Decision 2: 文件拆分 = 4 个新文件（hook + 3 子组件）

**Context**: tasks.md §2.1 / §4.1 / §4.2 / §4.5 要求独立文件，但当前都内联在 Explore.tsx。

**Decision**:

| 现有（Explore.tsx） | 拆分后 |
|---------------------|--------|
| `useHotPosts + useHotSpots + useState + mergeExploreItems` 逻辑 | `hooks/useExploreItems.ts` 导出 `useExploreItems(category)` |
| 73-97 行 tab 渲染 | `components/homepage/CategoryTabs.tsx` |
| 118-129 行 grid 渲染 | `components/homepage/ExploreGrid.tsx` |
| 137-145 行 SkeletonGrid | `components/homepage/ExploreSkeleton.tsx`（导出 `SkeletonGrid`） |

**Rationale**:

- hook 独立后可单独测试 `useExploreItems` 的状态合并逻辑
- 子组件独立后 Storybook 可单独 `export default` 渲染
- 减少 Explore.tsx 行数（当前 177 行 → 拆分后约 100 行）

### Decision 3: Mock 数据 = 固定 12 条 explore 数据

**Context**: `lib/data/explore.ts:42-46` 在 spot 字段缺失时用 `Math.random()` 兜底，导致测试不可重复。

**Decision**:

- `lib/data/mock.ts` 中 hot-spots 添加完整 8 字段：`category` / `duration` / `price_cny` / `rating` / `review_count` / `loved_by_count` / `loved_by_country` / `english_guide`
- 12 条 explore 数据覆盖 5 分类（food×3 / nature×3 / history×2 / nightlife×2 / 2 条 posts）
- `lib/data/explore.ts` 移除 `Math.random()`，对字段缺失的项做 fallback to undefined（不渲染该字段，不填空字符串）

**Rationale**:

- 固定值保证测试可重复
- fallback to undefined 与 spec §4 "Missing Field Renders Gracefully" 对齐

### Decision 4: Storybook 8 + React Vite builder（绕过 App Router）

**Context**: Storybook 8 默认推荐 `@storybook/nextjs` 框架，但与 Next.js 14 App Router 集成有兼容性问题。

**Decision**:

- 使用 `@storybook/react-vite` 而非 `@storybook/nextjs`
- Story 仅渲染客户端组件（Explore / ExploreCard / ExplorePreviewDrawer），Server Components 不在 Storybook 内
- 不引入 MSW Storybook addon（用 React Query 的 Mock 替代）

**Rationale**:

- `@storybook/react-vite` 对 React 18 + Vite 兼容性最好
- 跳过 Server Components 避免 App Router 复杂性
- React Query Mock 在 story 内联更简洁

### Decision 5: E2E = Playwright（复用现有 setup）

**Context**: 已有 `tests/e2e/homepage-hero.spec.ts` 和 `playwright.config`（推测）。

**Decision**:

- 新增 `tests/e2e/homepage.spec.ts`：覆盖 4 个流程
  1. 访问 `/` 后 Explore section 可见
  2. 切换 5 个 category tab，数据正确筛选
  3. 点击 ExploreCard 跳转 `/guides/spot/{id}` 或 `/community/post/{id}`
  4. Hover Quick View button 打开 drawer
- 复用现有 playwright 配置

**Rationale**:

- 不引入新 E2E 框架
- 覆盖关键交互路径

### Decision 6: formatDuration 实现

**Context**: tasks.md §5.1 要求 `formatDuration('2-3 hours' | 'Half day' | 'Full day')`，但当前未实现。

**Decision**:

```typescript
// lib/utils/format.ts
export function formatDuration(duration: string): string {
  const map: Record<string, string> = {
    '2-3 hours': '⏱ 2-3 hrs',
    'Half day': '⏱ Half day',
    'Full day': '⏱ Full day',
  };
  return map[duration] ?? duration;
}
```

**Rationale**:

- 简单白名单映射，避免 i18n 复杂性
- 加 emoji 前缀与卡片其他字段保持视觉一致

### Decision 7: 性能验证 = `npm run build` + Lighthouse 手动跑

**Context**: tasks.md §11 要求 Lighthouse 跑分 + bundle 增量验证。

**Decision**:

- `npm run build` 后提取 `.next/static/chunks/**/*-homepage-*.js` 的大小（before/after 对比）
- 手动跑 `npx lighthouse http://localhost:3000 --view --output=html --output-path=./lighthouse-report.html`
- 跑 3 次取 Performance / Accessibility / Best Practices 中位数

**Rationale**:

- 不引入 Lighthouse CI（基础设施成本）
- 手动跑满足一次验证需求

## Risks / Trade-offs

| Risk | Impact | Mitigation |
|------|--------|-----------|
| Vitest 与 Next.js 14 webpack 兼容性 | 测试启动失败 | 使用 `vite-tsconfig-paths` 别名 + 单独 vitest.config（不共用 next.config） |
| Storybook 8 + Vite builder 与 Tailwind 集成 | 样式丢失 | 在 `.storybook/preview.ts` 中显式 import `../app/globals.css` |
| MSW v2 在 Vitest 中未拦截 fetch | 测试用例真实请求网络 | 用 `setupServer` 必须在 `beforeAll` / `afterEach` / `afterAll` 生命周期内重置 handlers |
| Lighthouse 跑分受网络环境影响 | 性能数字波动 | 固定 throttle = `desktop`，跑 3 次取中位数 |
| 单元测试 8 个可能不够覆盖边界 | spec Scenario 未完全自动化 | 优先级 P0 已确认 8 个，后续可追加 |

## 与跨单元决策的对接

| 跨单元决策 | 本 change 落地方式 |
|---|---|
| React Query 测试隔离 | 每个测试用 `new QueryClient()` + `<QueryClientProvider>` wrapper |
| Tailwind 主题色 | Storybook preview 引入 globals.css |
| `lib/data/explore.ts` 数据流 | mock → ExploreItem → ExploreCard 不变，仅移除 Math.random |
| MSW handlers 范围 | 仅 mock `/api/homepage/hot-posts` + `/api/homepage/hot-spots`（最小集） |
| TypeScript strict | vitest.config.ts 启用 `tsconfig.json` 继承 |
| 测试运行性能 | Vitest 并行 + `--reporter=verbose` 仅 CI 时启用 |

---

**版本**: 1.0.0  
**最后更新**: 2026-08-24