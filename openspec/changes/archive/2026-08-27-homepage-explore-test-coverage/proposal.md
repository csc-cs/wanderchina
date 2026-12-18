# Proposal: homepage-explore-test-coverage（Explore 区块测试覆盖与代码质量收口）

> **Change**: homepage-explore-test-coverage  
> **Version**: 1.0.0  
> **Last Updated**: 2026-08-24  
> **Priority**: P0 | **Workload**: ~1.45 人天  
> **Related**: design.md / tasks.md / specs/homepage-explore-test-coverage/spec.md  
> **前置依赖**: `homepage-explore` 已实现（代码层就绪，但测试覆盖 0、mock 不稳定、内联组件未拆分）

---

## Why

`homepage-explore` 的代码功能层已完整（8 单元全部对齐 spec，10 条海外用户产品理念全部落地），但**距离归档还有 7 个阻塞项**（详见 `openspec/explore-report-2026-08-24.md` §5 G1-G7）。如果直接执行 `openspec archive homepage-explore --yes`，将导致：

- 测试覆盖 = 0（任何回归都无法被 CI 捕获）
- Mock 用 `Math.random()` 兜底（单元测试将永远 flaky）
- 内联组件超出 tasks.md 文件结构约定（违反 spec-driven 项目的一致性）
- `formatDuration` 缺失（Trust Stack 时长字段无格式化函数）
- 性能预算未验证（首页 LCP / JS bundle 增量未量化）

**业务动机**：

- `homepage-explore` 是首页的"留客"区块（海外用户从浏览到转化的关键路径），**质量缺陷会直接影响转化率**
- 没有测试 → 任何重构（如后续增加新分类、新卡片字段）都会成为盲改
- 没有 Storybook → 设计/产品评审只能依赖开发环境，无法独立预览

**为何拆分为独立 change 而非合并到 `homepage-explore`**：

- `homepage-explore` 已 archive-ready（功能完成），新工作应独立追溯
- 测试 + 重构属于"质量收口"性质，与"功能实现"动机不同
- 独立 change 允许 opsx archive 时保留单一职责

## What Changes

| 动作 | 路径 |
|---|---|
| 新建 | `openspec/changes/homepage-explore-test-coverage/{proposal,design,tasks}.md` |
| 新建 | `openspec/changes/homepage-explore-test-coverage/specs/homepage-explore-test-coverage/spec.md` |
| 修改 | `hooks/useHotPosts.ts` / `hooks/useHotSpots.ts`（不变，仅添加测试） |
| 修改 | `lib/data/mock.ts`（移除 `Math.random()` 兜底，添加 8 个 Trust Stack 字段固定值） |
| 修改 | `lib/data/explore.ts`（移除 `Math.random()`，依赖 mock 提供完整字段） |
| 拆分 | `hooks/useExploreItems.ts`（从 `components/homepage/Explore.tsx` 抽取） |
| 拆分 | `components/homepage/CategoryTabs.tsx`（从 Explore.tsx 抽取） |
| 拆分 | `components/homepage/ExploreGrid.tsx`（从 Explore.tsx 抽取） |
| 拆分 | `components/homepage/ExploreSkeleton.tsx`（从 Explore.tsx 抽取） |
| 修改 | `components/homepage/Explore.tsx`（引用拆分后的子组件） |
| 新增 | `lib/utils/format.ts` 新增 `formatDuration()` |
| 新增 | `vitest.config.ts` + `vitest.setup.ts` |
| 新增 | `mocks/handlers.ts`（MSW v2 handler 集中管理） |
| 新增 | `__tests__/setup.ts`（Vitest + RTL + MSW 初始化） |
| 新增 | `components/homepage/Explore.test.tsx`（8 个单元测试） |
| 新增 | `components/homepage/ExploreCard.test.tsx`（卡片 Trust Stack 测试） |
| 新增 | `components/homepage/Explore.stories.tsx`（8 个 Storybook stories） |
| 新增 | `tests/e2e/homepage.spec.ts`（tab 切换 + 卡片点击 + Quick View） |
| 修改 | `package.json` 添加 devDependencies：vitest / @testing-library/react / @testing-library/jest-dom / jsdom / msw / @playwright/test（已有） / @storybook/react-vite / @storybook/addon-essentials |
| 修改 | `package.json` 添加 scripts：`test` / `test:watch` / `test:coverage` / `storybook` / `build-storybook` |
| 验证 | 执行 `npm run lint` + `npm run build` + `vitest run` + `playwright test` + Lighthouse 报告 |

## Capabilities

### New Capabilities

- `homepage-explore-test-coverage`：为 `homepage-explore` 提供完整的质量门禁能力，包含：
  - **Vitest + RTL 单元测试覆盖**（8 个 test case）
  - **Storybook 8 stories**（5 分类 × 1 + 加载/空/错误 × 1 = 8）
  - **Playwright E2E**（首页 tab 切换 + 卡片点击 + Quick View）
  - **Mock 数据稳定性**（移除 `Math.random()`，固定 12 条 explore 数据）
  - **代码拆分**（4 个文件从 Explore.tsx 独立）
  - **formatDuration 工具**（Trust Stack 时长字段格式化）
  - **性能验证**（`npm run build` 增量 + Lighthouse 跑分）

### Modified Capabilities

无（仅修改 `homepage-explore` 的实现代码与 mock 数据，不修改其 spec）

## Impact

**新增**：

| 路径 | 用途 |
|---|---|
| `openspec/changes/homepage-explore-test-coverage/*`（4 文件） | OpenSpec 四件套 |
| `vitest.config.ts` + `vitest.setup.ts` | Vitest 配置 |
| `__tests__/setup.ts` + `mocks/handlers.ts` | 测试基础设施 |
| `hooks/useExploreItems.ts` | 数据合并 hook（从 Explore.tsx 抽取） |
| `components/homepage/{CategoryTabs,ExploreGrid,ExploreSkeleton}.tsx` | 子组件 |
| `components/homepage/Explore.test.tsx` + `ExploreCard.test.tsx` | 单元测试 |
| `components/homepage/Explore.stories.tsx` + `.storybook/` | Storybook 配置 |
| `tests/e2e/homepage.spec.ts` | E2E 测试 |
| `lighthouse-report.html` | Lighthouse 性能报告 |

**修改**：

| 路径 | 修改 |
|---|---|
| `package.json` | 添加 devDependencies + scripts |
| `lib/data/mock.ts` | 移除 `Math.random()`，固定 8 字段 |
| `lib/data/explore.ts` | 移除 `Math.random()`，依赖 mock 字段完整 |
| `components/homepage/Explore.tsx` | 引用拆分后的子组件 |
| `lib/utils/format.ts` | 新增 `formatDuration()` |

**不影响**：

- 已实现的 7 个首页单元的逻辑
- 后端 API（mock 与生产都走 `/api/homepage/hot-{posts,spots}`）
- 现有 E2E `homepage-hero.spec.ts`

---

## Acceptance Criteria

- [ ] `npm run lint` 通过（exit 0）
- [ ] `npm run build` 通过，JS bundle 增量 < 30KB gzip（对比 base 分支）
- [ ] `vitest run` 通过，8 个测试全绿，**无 `Math.random()` 引起的 flaky**
- [ ] `playwright test` 通过（新增 `homepage.spec.ts` + 已有 `homepage-hero.spec.ts`）
- [ ] `npm run storybook` 可启动，`npm run build-storybook` 静态构建通过
- [ ] Lighthouse 首页 Performance ≥ 85 / Accessibility ≥ 95 / Best Practices ≥ 90
- [ ] 4 个子组件已从 Explore.tsx 独立成文件
- [ ] `formatDuration('2-3 hours' | 'Half day' | 'Full day')` 函数可调用
- [ ] `openspec validate homepage-explore-test-coverage --strict` 通过
- [ ] `openspec archive homepage-explore-test-coverage --yes` 成功执行

---

## 团队评审清单

- [ ] Vitest 1.x（vs Jest）选型已确认
- [ ] Storybook 8.x（vs Chromatic / Histoire）选型已确认
- [ ] Mock 数据范围（仅 homepage 子集 vs 全局）已确认
- [ ] Lighthouse 跑分基线（≥85 Performance）已对齐团队标准
- [ ] 单元测试 8 个用例覆盖与 `homepage-explore/spec.md` 12 个 Scenario 对齐

---

**版本**: 1.0.0  
**最后更新**: 2026-08-24  
**关联能力**: `homepage-explore`（测试覆盖与重构）  
**阻塞**: 解决 G1-G7 → 为 `homepage-explore` 归档扫清障碍