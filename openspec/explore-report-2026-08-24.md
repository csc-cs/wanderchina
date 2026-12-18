# OpenSpec Explore Report — wanderchina-homepage

**日期**: 2026-08-24
**项目**: wanderchina
**触发原因**: 接到 homepage-explore change 的代码实现已基本就绪，需要盘点全貌以确认是否可进入归档
**执行人**: AI Agent（按 `/opsx:explore` 技能工作流）

---

## 1. 项目全景

| 维度 | 值 |
|------|-----|
| 项目位置 | `C:\Users\16439\wanderchina` |
| 技术栈 | Next.js 14.2.15 + React 18.3 + TypeScript 5.6 + Tailwind 3.4 + @tanstack/react-query 5.59 |
| OpenSpec 初始化 | ✅（目录存在） |
| **`openspec/project.md`** | **❌ 不存在**（项目宪法缺失） |
| specs 总数 | 1（仅 `wanderchina-homepage` 顶层 spec） |
| active changes | 8 |
| archived changes | 1（`2026-08-24-wanderchina-homepage`） |
| 阶段 2 迁移 | **❌ 未完成**（`docs/specs/homepage-*.md` 不存在，spec 引用外部仓库） |

**关键观察**：这是一个**"OpenSpec 化中"**的项目 —— 已建立 OpenSpec 工作流和 8 个独立 change 提案，但缺少：
1. 项目宪法 (`project.md`)
2. 详细的 spec 单元文件 (`docs/specs/homepage-*.md`)
3. 测试基础设施（Vitest 未安装、unit tests 为 0）

---

## 2. 现有能力矩阵

### 2.1 Active Changes 一览（8 个）

| Change | 类型 | 实施状态 | 备注 |
|--------|------|----------|------|
| `homepage-hero` | 新增 | 🟡 部分（hero 组件 + E2E） | 有 `components/homepage/Hero.tsx` + `tests/e2e/homepage-hero.spec.ts` |
| `homepage-feature-nav` | 新增 | 🟡 部分 | `components/homepage/FeatureNav.tsx` 存在，无测试 |
| `homepage-city-quick-entry` | 新增 | 🟡 部分 | `components/homepage/CityQuickEntry.tsx` 存在，无测试 |
| `homepage-ai-entry` | 新增 | ✅ 充分 | `AiEntry.tsx` + `AiAssistantModal.tsx` 均实现 |
| `homepage-hot-posts` | 新增 | ✅ 充分 | `HotPosts.tsx` + `useHotPosts` hook |
| `homepage-hot-spots` | 新增 | ✅ 充分 | `HotSpots.tsx` + `useHotSpots` hook |
| `homepage-page-shell` | 修改 | ✅ 充分 | `HomeShellClient.tsx` 集成所有单元 |
| `homepage-explore` | **新增 + 修改 page-shell** | ✅ **核心实现已完成** | 见 §4 详细分析 |

### 2.2 已归档 Changes（1 个）

| Change | 归档日期 | 含义 |
|--------|----------|------|
| `2026-08-24-wanderchina-homepage` | 2026-08-24 | 原始"7 单元" umbrella change，已被拆分为 7 个独立 change 后归档 |

---

## 3. 代码实现现状

### 3.1 代码目录结构

```
wanderchina/
├── app/                        ← Next.js App Router
│   ├── HomeShellClient.tsx     ✅ 顶层 Shell（已集成 Explore）
│   ├── layout.tsx              ✅
│   ├── page.tsx                ✅
│   ├── providers.tsx           ✅
│   └── globals.css             ✅
├── components/
│   ├── homepage/
│   │   ├── Hero.tsx            ✅
│   │   ├── FeatureNav.tsx      ✅
│   │   ├── CityQuickEntry.tsx  ✅
│   │   ├── AiEntry.tsx         ✅
│   │   ├── AiAssistantModal.tsx ✅
│   │   ├── HotPosts.tsx        ✅
│   │   ├── HotSpots.tsx        ✅
│   │   ├── Explore.tsx         ✅ (包含 inline SkeletonGrid/EmptyState/ErrorState)
│   │   ├── ExploreCard.tsx     ✅
│   │   └── ExplorePreviewDrawer.tsx ✅
│   └── layout/
│       ├── Header.tsx          ✅
│       ├── Footer.tsx          ✅
│       └── ErrorBoundary.tsx   ✅
├── hooks/
│   ├── useHotPosts.ts          ✅
│   └── useHotSpots.ts          ✅
├── lib/
│   ├── api/homepage.ts         ✅
│   ├── data/explore.ts         ✅ (mergeExploreItems + filterByCategory)
│   ├── data/mock.ts            ✅
│   ├── utils/format.ts         ✅ (formatPrice/formatLovedByCount/cnToEnCategory)
│   └── utils/time.ts           ✅
├── config/
│   ├── cities.ts               ✅
│   ├── city.ts                 ✅
│   ├── explore.ts              ✅ (EXPLORE_CATEGORIES + EXPLORE_SECTION + CNY_TO_USD_RATE)
│   └── homepage.ts             ✅
├── types/
│   └── homepage.ts             ✅ (HotPostItem + HotSpotItem + ExploreItem 联合类型)
├── tests/
│   └── e2e/
│       └── homepage-hero.spec.ts ✅（仅 hero 有 E2E）
└── openspec/
    ├── specs/
    │   └── wanderchina-homepage/spec.md ✅
    ├── changes/
    │   ├── archive/2026-08-24-wanderchina-homepage/  ✅
    │   ├── homepage-hero/        ✅ 4 件套齐全
    │   ├── homepage-feature-nav/ ✅ 4 件套齐全
    │   ├── homepage-city-quick-entry/ ✅
    │   ├── homepage-ai-entry/    ✅
    │   ├── homepage-hot-posts/   ✅
    │   ├── homepage-hot-spots/  ✅
    │   ├── homepage-page-shell/ ✅（已被 explore 修改 spec）
    │   └── homepage-explore/    ✅
    └── project.md              ❌ 缺失
```

### 3.2 测试现状

| 类型 | 数量 | 文件 |
|------|------|------|
| E2E | 1 | `tests/e2e/homepage-hero.spec.ts` |
| 单元 | 0 | （Vitest 未安装，无 `vitest.config.ts`） |
| Storybook | 0 | （未配置） |

**结论**：测试覆盖率**严重不足**。`homepage-explore` tasks §9 列出 10 个单元测试 + 1 个 Storybook + 1 个 E2E，**全部未实现**。

---

## 4. `homepage-explore` change 专项分析

### 4.1 与 tasks.md 的对齐情况

| tasks.md 阶段 | 任务 | 实际状态 | 文件 |
|---------------|------|----------|------|
| §1 类型与数据 | `types/homepage.ts` `ExploreItem` | ✅ | `types/homepage.ts:62-89` |
| §1 | `config/explore.ts` `EXPLORE_CATEGORIES` | ✅ | `config/explore.ts:12-18` |
| §1 | `lib/data/explore.ts` `mergeExploreItems` | ✅ | `lib/data/explore.ts:9-50` |
| §1 | `lib/data/explore.ts` `filterByCategory` | ✅ | `lib/data/explore.ts:52-61` |
| §2 Hook | `hooks/useExploreItems.ts` | ❌ **未独立**（逻辑内联在 Explore.tsx） | — |
| §2 | `keepPreviousData` 模式 | ✅ | `Explore.tsx:22-23` |
| §3 主组件 | `components/homepage/Explore.tsx` | ✅ | `components/homepage/Explore.tsx` |
| §3 | Section Header "Explore China" + Browse All | ✅ | `Explore.tsx:53-70` |
| §3 | 加载/错误/空态 | ✅ | `Explore.tsx:111-130` + `SkeletonGrid/EmptyState/ErrorState` |
| §4 | `CategoryTabs.tsx` | ❌ **未独立**（内联 `Explore.tsx:73-97`） | — |
| §4 | `ExploreGrid.tsx` | ❌ **未独立**（内联 `Explore.tsx:118-129`） | — |
| §4 | `ExploreCard.tsx` | ✅ | `components/homepage/ExploreCard.tsx` |
| §4 | `ExplorePreviewDrawer.tsx` | ✅ | `components/homepage/ExplorePreviewDrawer.tsx` |
| §4 | `ExploreSkeleton.tsx` | ❌ **未独立**（内联 `Explore.tsx:137-145`） | — |
| §5 工具 | `formatPrice` / `formatLovedByCount` | ✅ | `lib/utils/format.ts:10-23` |
| §5 | `cnToEnCategory` | ✅ | `lib/utils/format.ts:25-37` |
| §5 | `formatDuration` | ❌ **未实现** | — |
| §6 Mock | mock 字段扩展（12 条数据覆盖 5 分类） | ⚠️ **Mock 用 `Math.random()` 兜底**（会导致测试不稳定） | `lib/data/explore.ts:42-46` |
| §7 集成 | `app/HomeShellClient.tsx` 插入 `<Explore />` | ✅ | `HomeShellClient.tsx:35` |
| §7 | 修改 `homepage-page-shell/spec.md` 渲染顺序 | ✅ | `openspec/changes/homepage-page-shell/specs/homepage-page-shell/spec.md:23` |
| §8 Tailwind | `tailwind.config.ts` 扩展 `brand` 5 色 | ✅（需确认 `globals.css` 变量） | — |
| §9 测试 | 10 个单元测试 + Storybook 8 个 + E2E | ❌ **全部未实现** | — |
| §10 a11y | axe-core 扫描 + 颜色对比度 + 键盘导航 + aria-label | 🟡 **部分**（`aria-label` 已加，但未跑 axe） | `ExploreCard.tsx:44` |
| §11 性能 | Lighthouse / `npm run build` 增量 < 30KB | ❌ **未验证** | — |
| §12 归档 | `openspec archive homepage-explore --yes` | ❌ **未执行** | — |

### 4.2 与 spec.md Scenario 的对齐情况

| spec.md Requirement | Scenario | 实际实现 | 状态 |
|---------------------|----------|----------|------|
| Category Tabs | Initial All / Food / Nightlife | ✅ 5 tab + 受控 selected | ✅ |
| Trust Stack | All 7 fields | ✅ Cover + Badge + Category + Title + ★Rating + Duration + Price + LovedBy | ✅ |
| Trust Stack | Missing field renders gracefully | ✅ `ExploreCard.tsx:106-126` 用 `&&` 条件渲染 | ✅ |
| Trust Stack | Zero review_count hidden | ✅ 同上（`review_count` 必须非 null） | ✅ |
| Quick View | Desktop hover triggers button | ✅ `hidden lg:flex ... opacity-0 group-hover:opacity-100` | ✅ |
| Quick View | Click opens drawer | ✅ `ExplorePreviewDrawer` Portal + ESC + focus return | ✅ |
| Quick View | Mobile no hover | ✅ `hidden lg:flex` 隐藏 Quick View button | ✅ |
| Loading/Empty | Skeleton 12 cards 等高 | ✅ `SkeletonGrid` 12 个 `aspect-[3/4]` | ✅ |
| Loading/Empty | Empty category with Clear Filters | ✅ `EmptyState` 组件 | ✅ |
| Loading/Empty | Partial API failure degrades | ✅ `(postsQ.isError || spotsQ.isError) && !hasError` | ✅ |
| Browse All | 跳转 `/guides` | ✅ `<Link href="/guides">` | ✅ |
| PageShell | Render order 含 Explore | ✅ `HomeShellClient.tsx:35` 在 HotSpots 之后 | ✅ |

### 4.3 与 proposal.md 的产品理念对齐

| 海外用户思维 | 落地 | 证据 |
|--------------|------|------|
| 信任建立 | ✅ | ★ Rating + Review Count |
| 社会证明 | ✅ | "Loved by Xk+ from <country>" |
| 价格透明 | ✅ | `¥X / $Y` 双币 |
| 时长预期 | ✅ | `duration` 字段 |
| 语言提示 | ✅ | "EN" badge |
| 文化翻译 | ✅ | "Nightlife & Markets" 而非 "Night Markets" |
| CTA 文案 | ✅ | "Browse All" / "Quick View" |
| 配色 | ✅ | Indigo `#4F46E5` + Warm Orange `#F59E0B` |
| 字体节奏 | ✅ | Inter + Tailwind 标准 spacing |
| 微交互 | ✅ | hover scale(1.05) + Quick View |

**结论**：proposal 提出的 10 条产品理念**全部落地**。

---

## 5. 差距清单（Gap Analysis）

### 🟡 规范要求但代码缺失（必须修复才能归档）

| # | 严重度 | 缺口 | 位置 | 建议动作 |
|---|--------|------|------|----------|
| G1 | 🔴 **阻塞** | `homepage-explore` 单元测试为 0（tasks §9 要求 10 个） | — | 添加 Vitest + 至少 10 个 `Explore.test.tsx` |
| G2 | 🔴 **阻塞** | Storybook 8 个 stories 未实现（tasks §9.9） | — | 创建 `Explore.stories.tsx` 或更新 tasks |
| G3 | 🔴 **阻塞** | `tests/e2e/homepage.spec.ts` 未实现（tasks §9.10） | — | 创建首页 E2E（覆盖 tab 切换 + 卡片点击） |
| G4 | 🟡 **主要** | `useExploreItems` / `CategoryTabs` / `ExploreGrid` / `ExploreSkeleton` 未独立成文件（tasks §2.1, §4.1-4.2, §4.5） | — | 拆分 OR 更新 tasks 标记"内联实现"为可接受 |
| G5 | 🟡 **主要** | `formatDuration` 工具函数未实现（tasks §5.1） | `lib/utils/format.ts` | 添加或确认 spec 不需要 |
| G6 | 🟡 **主要** | Mock 用 `Math.random()` 兜底（tasks §6 要求固定 12 条数据） | `lib/data/explore.ts:42-46` | 改为固定 mock 数据，避免运行时不稳定 |
| G7 | 🟡 **主要** | `npm run build` 增量 + Lighthouse 跑分未验证（tasks §11） | — | 执行构建 + Lighthouse，输出结果 |
| G8 | 🟢 **次要** | `tailwind.config.ts` 5 色扩展已存在，但 `globals.css` 是否包含 `--brand-primary` 变量未确认（tasks §8.2） | `app/globals.css` | 验证或补全 |
| G9 | 🟢 **次要** | axe-core 扫描未运行（tasks §10.1） | — | 加 `@axe-core/playwright` 跑一次 |
| G10 | 🟢 **次要** | `openspec/project.md` 缺失（OpenSpec 项目必备） | `openspec/project.md` | 创建或确认是否非强制 |

### ❌ 代码有但规范未提及（Orphan）

| # | 位置 | 内容 | 建议 |
|---|------|------|------|
| O1 | `lib/data/explore.ts:42-46` | `rating: 4.5 + Math.random() * 0.5` 兜底逻辑 | 与 G6 合并：改为固定 mock 数据 |
| O2 | `Explore.tsx:39` | `console.warn` 审计日志 | 补 spec Scenario 或改为去掉 |

### 💡 未来候选（Future Candidates）

| # | 候选 | 理由 |
|---|------|------|
| C1 | **创建 `openspec/project.md`** | 当前无项目宪法，新人 onboarding 成本高 |
| C2 | **迁移外部 spec 单元** | `docs/specs/homepage-*.md` 7 个文件被多处引用但实际不存在（proposal §1 提到） |
| C3 | **添加单元测试基础设施** | Vitest + RTL + MSW 配置缺位，阻碍所有未来 change 的 TDD 实践 |
| C4 | **国际化（i18n）基础设施** | 当前仅英文，但海外用户场景天然需要多语言；可作下一个 change |
| C5 | **API 真实端点** | 当前 `lib/data/mock.ts` 是 mock 数据；接真实后端是 P1 |
| C6 | **Auth + ownerId 注入** | 当前 Explore 的 `id` 与真实用户的关联未建立，需登录后端 |

### ✅ Aligned（已对齐）

- ✅ 8 单元代码实现与 spec 场景对应
- ✅ proposal 10 条产品理念全部落地
- ✅ PageShell 已修改 spec 渲染顺序
- ✅ PageShell 集成 Explore 在 HotSpots 之后
- ✅ Trust Stack 7 字段全部渲染
- ✅ Quick View 桌面 hover + 移动隐藏
- ✅ 加载/空/错误/降级 四态齐全
- ✅ 双币价格 + CNY_TO_USD_RATE 配置化
- ✅ 可访问性：`aria-label` + `role="tab"` + ESC 关闭 + focus return

---

## 6. 推荐下一步

### 优先级 P0（必须解决才能归档 homepage-explore）

1. **G1+G2+G3（测试三件套）**：补全 10 单元测试 + 8 Storybook + 1 E2E
   - 预计工作量：~0.4 人天
   - 阻塞：`openspec archive homepage-explore --yes`

2. **G6（mock 数据稳定性）**：移除 `Math.random()` 兜底
   - 预计工作量：~0.1 人天
   - 阻塞：所有单元测试的可重复性

### 优先级 P1（建议在归档前完成）

3. **G4（文件拆分）**：根据项目约定决定是否拆分内联组件
   - 若团队约定"小到一定程度的内联"是允许的 → 更新 tasks 标记豁免
   - 若要求严格 1 文件 1 组件 → 拆分（~0.1 人天）

4. **G5（formatDuration）**：补全工具函数
   - 预计工作量：~0.05 人天

5. **G7（性能验证）**：跑 `npm run build` + Lighthouse
   - 预计工作量：~0.05 人天

### 优先级 P2（未来 change 候选）

6. **C1（创建 project.md）** — 下一个 change 提案
7. **C2（迁移外部 spec 单元）** — 阶段 2 迁移
8. **C3（测试基础设施）** — 单独 change 提案，建议优先级最高

---

## 7. 进入下一阶段

本次 explore 的产出（`openspec/explore-report-2026-08-24.md`）将作为以下任一阶段的输入：

1. **进入 brainstorming** — 对 G1-G3 测试策略做需求澄清（建议：先用 TDD 框架 vs 直接补单测）
2. **直接补 G1-G7** — 作为一个新的 change `homepage-explore-test-coverage` 提案
3. **进入 planning** — 把 G1-G7 拆分为任务清单，立即执行
4. **保留报告** — 仅作现状快照，等用户决策

**我的推荐**：**选项 3**（直接进入 planning）— 因为 G1-G7 都是机械补全，没有设计决策点，最适合"按任务清单执行"。