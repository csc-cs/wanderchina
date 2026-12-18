# Tasks: homepage-explore-test-coverage（测试覆盖与代码质量收口）

> **Change**: homepage-explore-test-coverage  
> **Version**: 1.0.0  
> **Last Updated**: 2026-08-24  
> **Related**: proposal.md / design.md / specs/homepage-explore-test-coverage/spec.md

---

## 1. 测试基础设施

- [ ] 1.1 安装 devDependencies：`npm i -D vitest@^1.6 @testing-library/react@^16 @testing-library/jest-dom@^6 @testing-library/user-event@^14 jsdom@^25 msw@^2 vite-tsconfig-paths@^5`
- [ ] 1.2 安装 Storybook：`npx storybook@latest init --builder=vite --type=react`（注意：选 vite 而非 nextjs）
- [ ] 1.3 创建 `vitest.config.ts`：`test.environment='jsdom'` + `setupFiles=['./vitest.setup.ts']` + `resolve.alias` 用 `vite-tsconfig-paths`
- [ ] 1.4 创建 `vitest.setup.ts`：`import '@testing-library/jest-dom/vitest'`
- [ ] 1.5 创建 `__tests__/setup.ts`：导出 `createTestQueryClient()` + `renderWithProviders(ui, options)`
- [ ] 1.6 创建 `mocks/handlers.ts`：MSW v2 handlers for `/api/homepage/hot-posts` + `/api/homepage/hot-spots`（返回 `lib/data/mock.ts` 数据）
- [ ] 1.7 创建 `mocks/server.ts`：`setupServer(...handlers)` 导出
- [ ] 1.8 修改 `package.json` scripts：添加 `test` / `test:watch` / `test:coverage` / `test:ui` / `storybook` / `build-storybook` / `e2e`

## 2. Mock 数据重构

- [ ] 2.1 修改 `lib/data/mock.ts`：hot-spots mock 数组每条新增 8 字段：`category` / `duration` / `price_cny` / `rating` / `review_count` / `loved_by_count` / `loved_by_country` / `english_guide`
- [ ] 2.2 修改 `lib/data/mock.ts`：hot-posts mock 数组新增 `category='history'`（spec 决策）
- [ ] 2.3 验证 12 条 explore 数据覆盖 5 分类：food×3 + nature×3 + history×2 + nightlife×2 + 2 条 history-posts = 12
- [ ] 2.4 修改 `lib/data/explore.ts`：移除 `Math.random()` 兜底，改为 fallback to undefined
- [ ] 2.5 验证 `mergeExploreItems` 输出：12 条数据中 ≥ 10 条有完整 Trust Stack 字段

## 3. 文件拆分

- [ ] 3.1 创建 `hooks/useExploreItems.ts`：导出 `useExploreItems(category: ExploreCategoryId)`，内部用 `useHotPosts + useHotSpots + useState`
- [ ] 3.2 创建 `components/homepage/CategoryTabs.tsx`：导出 `<CategoryTabs active={...} onChange={...} />`，5 个 tab + 受控 selected
- [ ] 3.3 创建 `components/homepage/ExploreGrid.tsx`：导出 `<ExploreGrid items={...} onPreview={...} />`，响应式 4/2/1 列
- [ ] 3.4 创建 `components/homepage/ExploreSkeleton.tsx`：导出 `<ExploreSkeleton />`，12 张等高骨架
- [ ] 3.5 修改 `components/homepage/Explore.tsx`：删除内联实现，引用上面 4 个新模块；行数从 177 降至 ~100

## 4. 工具函数补全

- [ ] 4.1 `lib/utils/format.ts` 新增 `formatDuration(duration: string): string`（白名单映射 + emoji 前缀）
- [ ] 4.2 添加单元测试 `lib/utils/format.test.ts`：覆盖 3 个标准输入 + 1 个 fallback

## 5. 单元测试（8 个）

- [ ] 5.1 创建 `components/homepage/Explore.test.tsx`：
  - 5.1.1 `renders 12 cards when API returns data`
  - 5.1.2 `filters items by category when tab clicked`（5 个 tab 各一个 assertion）
  - 5.1.3 `renders Trust Stack 7 fields on each card`
  - 5.1.4 `opens preview drawer on Quick View click`
  - 5.1.5 `shows empty state with Clear Filters button`
  - 5.1.6 `degrades gracefully when one API fails`（toast 显示 3s 后消失）
  - 5.1.7 `formats price as ¥X / $Y`（mock price_cny=45 → 断言 `¥45 / $6`）
  - 5.1.8 `formats Loved by 12k+ from <country>`（mock loved_by_count=12000 → 断言 `"Loved by 12.0k+ from USA"`）
- [ ] 5.2 创建 `components/homepage/ExploreCard.test.tsx`：
  - 5.2.1 `hides rating row when review_count=0`
  - 5.2.2 `hides price row when price_cny=null`
  - 5.2.3 `shows EN badge when english_guide=true`
  - 5.2.4 `fallback image on cover_url error`

## 6. Storybook（8 个 stories）

- [ ] 6.1 创建 `.storybook/main.ts`：framework='@storybook/react-vite'，stories=['../components/**/*.stories.@(ts|tsx)']
- [ ] 6.2 创建 `.storybook/preview.ts`：导入 `../app/globals.css` + 定义 `withQueryClient` decorator
- [ ] 6.3 创建 `components/homepage/Explore.stories.tsx`：
  - 6.3.1 `Default` — 12 张卡
  - 6.3.2 `FoodCuisine` — 5 个 tab 之一
  - 6.3.3 `NatureHiking`
  - 6.3.4 `HistoryCulture`
  - 6.3.5 `NightlifeMarkets`
  - 6.3.6 `Loading` — mock useHotPosts isLoading=true
  - 6.3.7 `Empty` — filter 返回空数组
  - 6.3.8 `Error` — useHotPosts + useHotSpots 都失败
- [ ] 6.4 验证 `npm run storybook` 启动成功（http://localhost:6006）
- [ ] 6.5 验证 `npm run build-storybook` 静态构建成功（输出 `storybook-static/`）

## 7. E2E 测试

- [ ] 7.1 创建 `tests/e2e/homepage.spec.ts`：
  - 7.1.1 test: `homepage → Explore section visible after page load`
  - 7.1.2 test: `click Food tab → only food items render`
  - 7.1.3 test: `click ExploreCard spot → navigates to /guides/spot/{id}`
  - 7.1.4 test: `click ExploreCard post → navigates to /community/post/{id}`
  - 7.1.5 test: `hover card on desktop → Quick View button visible`
  - 7.1.6 test: `click Quick View → drawer slides in from right`
  - 7.1.7 test: `press ESC on drawer → drawer closes`
- [ ] 7.2 验证 `npx playwright test` 通过（含 hero + homepage 两个 spec 文件）

## 8. 性能验证

- [ ] 8.1 执行 `npm run build`，记录 base 分支与本分支的 `.next/static/chunks/**/*-homepage-*.js` 大小
- [ ] 8.2 计算 gzip 后增量，断言 < 30KB
- [ ] 8.3 启动 dev server：`npm run dev` 后台运行
- [ ] 8.4 执行 `npx lighthouse http://localhost:3000 --view --preset=desktop --output=html --output-path=./lighthouse-report.html`
- [ ] 8.5 跑 3 次取中位数：Performance ≥ 85 / Accessibility ≥ 95 / Best Practices ≥ 90
- [ ] 8.6 把 `lighthouse-report.html` 提交到 `openspec/changes/homepage-explore-test-coverage/lighthouse-report.html`

## 9. 验证与归档

- [ ] 9.1 执行 `npm run lint`，exit 0
- [ ] 9.2 执行 `npm run build`，exit 0
- [ ] 9.3 执行 `npm run test`（vitest），8 个测试全绿
- [ ] 9.4 执行 `npx playwright test`，所有 spec 通过
- [ ] 9.5 执行 `npm run build-storybook`，exit 0
- [ ] 9.6 执行 `openspec validate homepage-explore-test-coverage --strict`，通过
- [ ] 9.7 执行 `openspec validate homepage-explore --strict`，仍通过（确认修改未破坏现有 spec）
- [ ] 9.8 提交 4 件套 + 所有变更（精确路径，禁止 `git add .`）：
  ```bash
  git add openspec/changes/homepage-explore-test-coverage/ \
          vitest.config.ts vitest.setup.ts \
          __tests__/setup.ts mocks/handlers.ts mocks/server.ts \
          package.json package-lock.json \
          .storybook/ \
          hooks/useExploreItems.ts \
          components/homepage/CategoryTabs.tsx components/homepage/ExploreGrid.tsx \
          components/homepage/ExploreSkeleton.tsx components/homepage/Explore.tsx \
          components/homepage/Explore.test.tsx components/homepage/ExploreCard.test.tsx \
          components/homepage/Explore.stories.tsx \
          lib/data/explore.ts lib/data/mock.ts lib/utils/format.ts lib/utils/format.test.ts \
          tests/e2e/homepage.spec.ts && \
  git commit -m "test(homepage): add Vitest + Storybook + Playwright coverage for Explore

  - Vitest 1.x + RTL + MSW v2 test infrastructure
  - 8 unit tests + 4 card tests covering all 8 spec Scenarios
  - 8 Storybook stories (5 categories + loading/empty/error)
  - 1 Playwright E2E covering tab switch + card click + Quick View drawer
  - Refactor: extract useExploreItems + CategoryTabs + ExploreGrid + ExploreSkeleton
  - Mock data: remove Math.random() flakiness, fix 12 explore items with 8 Trust Stack fields
  - New formatDuration() utility for Trust Stack duration field
  - Bundle delta verified < 30KB gzip; Lighthouse perf ≥85/a11y ≥95"
  ```
- [ ] 9.9 执行 `openspec archive homepage-explore-test-coverage --yes`
- [ ] 9.10 验证：`openspec validate homepage-explore --strict` 仍通过
- [ ] 9.11 在 `openspec/changes/archive/` 下看到 `homepage-explore-test-coverage-2026-08-24/`

---

## 工作量估算

- **阶段 1（基础设施）**：~0.2 人天
- **阶段 2（Mock 重构）**：~0.15 人天
- **阶段 3（文件拆分）**：~0.2 人天
- **阶段 4（工具补全）**：~0.05 人天
- **阶段 5（单元测试）**：~0.3 人天（8 个 test）
- **阶段 6（Storybook）**：~0.3 人天（8 stories）
- **阶段 7（E2E）**：~0.15 人天
- **阶段 8（性能验证）**：~0.1 人天
- **阶段 9（验证归档）**：~0.05 人天
- **合计**：~1.5 人天

## 任务依赖

- 阶段 1 → 阶段 5/6/7（测试基础设施先就位）
- 阶段 2 → 阶段 5（mock 重构后单元测试才有意义）
- 阶段 3 → 阶段 6（子组件拆分后 Storybook 才能单独 export）
- 阶段 4 → 阶段 5（formatDuration 实现后才能测试）
- 阶段 5 → 阶段 9（单元测试通过才能归档）
- 阶段 6 → 阶段 9（Storybook 构建通过才能归档）
- 阶段 7 → 阶段 9（E2E 通过才能归档）
- 阶段 8 → 阶段 9（性能验证后才能归档）

---

**版本**: 1.0.0  
**最后更新**: 2026-08-24