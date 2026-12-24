# Design: travel-guides-pages

> **Change**: 2026-12-23-travel-guides-pages
> **版本**: 1.0.0
> **最后更新**: 2026-12-23
> **关联**: [proposal.md](proposal.md) / [tasks.md](tasks.md) / [specs/travel-guides-pages/spec.md](specs/travel-guides-pages/spec.md)

---

## Context

首页（`wanderchina-homepage`）落地时，`CityQuickEntry` / `HotSpots` / `Explore` / `FeatureNav`
四个组件已经写死了指向 `/guides/*` 的 `<Link>`，并在各自 spec 里把 `/guides/{code}`、
`/guides/spot/{spot_id}`、`/guides` 当作「存在的目标页面」写进契约。但 `app/` 目录从未实现
这些路由——**这是 404 的根因**。

数据现状：

- `config/cities.ts`：15 城（8 原始 + 7 扩展），字段 `code` / `name_en` / `name_zh` /
  `tagline` / `cover_url`，无详细介绍；本 change 扩到 30 城（+15 热门城市）。
- `lib/data/mock.ts`：47 景点（spot_id 1–47），其中后 35 个（13–47）已带
  `highlight` / `best_season` / `tip`，前 12 个（1–12）没有；新增城市的景点一并补齐。
- `config/city.ts`：15 城颜色映射 + `getCityColor()` 兜底；随城市扩充补 15 城配色。
- 图片现状：`config/cities.ts` 前 8 城用 Unsplash 真实照片，后 7 城与 `mock.ts` 全部
  47 景点（及 10 帖子）用 `picsum.photos` 随机占位图，内容与城市/景点无关。

**核心约束**：

- 0 个新依赖（纯 Next.js App Router + Tailwind + 现有数据）
- 不依赖后端 API（`NEXT_PUBLIC_API_BASE_URL` 为空时首页走 mock，详情页同样应纯静态可渲染）
- 遵守 mock.ts 的 hydration-safety 契约：所有渲染值必须是静态字符串，禁止 SSR/CSR 产生差异
- 不破坏首页现有行为（首页链接保持不变，只是目标页面从「404」变为「有内容」）
- 不引入新 capability 的越界（`/ai` 页面、后端 `/api/homepage/*` 端点不在本 scope）

## 目标 / 非目标

**目标：**

- 4 个攻略路由全部落地，消除所有 `/guides/*` 的 404
- 城市详情页有完整介绍内容（intro / 最佳季节 / 必游 / 贴士）+ 该城景点列表
- 景点详情页有完整详情（含 highlight / best_season / tip），47 景点字段统一
- 非法 code / spotId 优雅 404（不白屏、不报错）

**非目标：**

- 不做 `/ai`（AI 旅行规划师，独立 change）
- 不做后端 `/api/homepage/*` 或 `/api/guides/*` 端点（详情页纯前端静态数据）
- 不做搜索、收藏、评论等交互（那些属 community / 后续 change）
- 不改首页组件的链接地址（链接已正确，缺的是目标页面）
- 不引入图片上传 / 本地化框架

## 决策

### 决策 1：路由结构 — 4 个路由，静态段 `cities` / `spot` 优先于动态段 `[code]`

**背景**：`/guides` 下同时需要静态段（`cities`、`spot`）和动态段（`[code]`）。
Next.js App Router 里静态段天然优先于动态段，`/guides/cities` 命中
`app/guides/cities/page.tsx`、`/guides/spot/1` 命中 `app/guides/spot/[spotId]/page.tsx`、
`/guides/beijing` 命中 `app/guides/[code]/page.tsx`，三者不冲突。

**决策**：建立如下目录树，`[code]` 用「黑名单」方式避免吃掉静态段：

```
app/guides/
  page.tsx                 # /guides        攻略总览页
  cities/page.tsx          # /guides/cities 城市列表页
  spot/[spotId]/page.tsx   # /guides/spot/:id 景点详情页
  [code]/page.tsx          # /guides/:code  城市详情页
```

- `spot` 与 `cities` 是静态段，App Router 优先匹配，`[code]` 不会吞掉它们；
- `[code]` 内仍做合法性校验（`CITY_CODE_SET.has(code)`），不合法的 code（如 `spot`、`cities` 之外的任意串）
  走 `notFound()`，双保险。

**理由**：改动最小、符合 App Router 惯例；静态段优先是框架保证，无需额外中间件或 rewrite。

**备选方案**：
- 把城市详情放到 `/guides/city/[code]` 显式命名 → **拒绝**（首页链接已写死 `/guides/{code}`，
  改路由要连带改 4 个首页组件，违背「不改首页链接」的约束）
- 用 `middleware.ts` 做路由分发 → **拒绝**（过度设计，静态段优先已足够）

### 决策 2：城市介绍内容独立数据模块 `lib/data/city-guides.ts`，不塞进 `config/cities.ts`

**背景**：`config/cities.ts` 的 `CityConfig` 是轻量「卡片字段」（code/name/tagline/cover），
被 `CityQuickEntry` 和颜色映射共用。若把每城几百字 intro、必游列表、贴士塞进去，
会让这个被首页频繁 import 的模块膨胀，且「卡片配置」与「详情内容」是两种不同粒度的数据。

**决策**：新建 `lib/data/city-guides.ts`，导出 `CITY_GUIDES: Record<city_code, CityGuideContent>`，
其中 `CityGuideContent = { intro: string; best_season: string; highlights: string[]; tips: string[] }`。
类型定义放 `types/homepage.ts`。城市卡片继续只读 `config/cities.ts`，详情页才读 `city-guides.ts`。

**理由**：关注点分离——卡片字段与详情正文解耦；详情模块独立成文件，未来接后端 API 时只需替换这一个数据源。

**备选方案**：
- 扩展 `CityConfig` 加可选 `intro?` / `highlights?` 字段 → **拒绝**（混入卡片配置，且 `config/cities.ts`
  被多处 import，首屏 bundle 无谓变大）
- 每个城市一个 `lib/data/cities/beijing.ts` 文件 → **拒绝**（15 个文件过度碎片化，一个 Record 更直观）

### 决策 3：`mock.ts` 导出纯查询函数，`SPOTS` / `POSTS` 常量保持私有

**背景**：`SPOTS` 是 `mock.ts` 模块内私有常量，详情页需要按 `spot_id` 查单条、按 `city_code` 查列表。
不能把数组直接 export 出去让调用方乱改。

**决策**：在 `mock.ts` 新增三个纯函数并 export：

```ts
export function getSpotById(spotId: number): HotSpotItem | undefined;      // SPOTS.find
export function getSpotsByCityCode(cityCode: string): HotSpotItem[];       // SPOTS.filter（按 view_count DESC）
export function getAllSpots(): HotSpotItem[];                              // 只读副本（按 view_count DESC）
```

`SPOTS` / `POSTS` 仍保持 `const` 私有。

**理由**：封装数据访问，调用方无法篡改内部数组；三个函数是纯函数、无副作用，SSR 与 CSR 结果一致。

**备选方案**：
- 直接 `export const SPOTS` → **拒绝**（暴露可变引用，破坏封装）
- 详情页内 `getHotSpotsMock().data.items.find(...)` → **拒绝**（每次构造完整响应对象、触发 `delay`，
  且把「mock 响应」语义和「数据查询」语义混在一起）

### 决策 4：详情页用 Server Component（RSC）渲染，不引入客户端数据获取

**背景**：城市/景点详情内容全是静态常量，无任何交互态（无 loading / error / 分页 / 用户输入）。
首页卡片组件 `CityQuickEntry` / `HotSpots` 是 `'use client'`，那是因为它们有 hover、图片 onError 等交互；
详情页不需要。

**决策**：`app/guides/*` 四个页面用 Server Component（默认，不写 `'use client'`），
直接 import 静态数据渲染；图片沿用 `<Image>` 的 `fill` + `sizes`，不接 React Query。
只有「城市详情页里的景点卡片」这类需要 hover/图片 fallback 的局部小组件才标 `'use client'`
（复用或抽一个 `SpotCard` 客户端组件）。

**理由**：静态内容 SSR 直出，首屏快、SEO 友好、无 hydration 风险；符合 frontend-conventions 的组件边界。

**备选方案**：
- 全部 `'use client'` + `useQuery` → **拒绝**（无网络数据源，凭空引入 loading/error 复杂度）
- `generateStaticParams` 预生成所有页面 → **可选优化，不作为首版必需**（15 城 + 47 景点规模小，
  运行时动态渲染足够，避免过早优化）

### 决策 5：非法 code / spotId 用 Next.js `notFound()`，与内置 404 页一致

**背景**：`/guides/xxx`（`xxx` 不在 `CITY_CODE_SET`）、`/guides/spot/999`（`getSpotById` 找不到）
必须优雅 404，不能白屏或抛运行时错误。`homepage-city-quick-entry` spec 原本有
`Target City Guide Returns 404` Scenario 描述了「目标页 404 时渲染内置 404 页」——本 change 实现后，
合法目标不再 404，但非法目标的 404 行为仍应遵循同一条路径。

**决策**：详情页 `page.tsx` 内做「查无此 code/spotId → `notFound()`」；`[code]` 额外用
`CITY_CODE_SET.has(code)` 前置拦截。`notFound()` 触发 Next.js 内置 `not-found` 页，
行为与现有 404 完全一致。

**理由**：`notFound()` 是 App Router 标准 404 语义，零自定义成本；`CITY_CODE_SET` 已存在于
`config/cities.ts`，直接复用。

**备选方案**：
- 自定义 404 页 / 重定向首页 → **拒绝**（`/ai` 等仍未实现的页面也依赖标准 404，自定义会扩大 scope）

### 决策 6：范围边界 — `/ai` 与后端端点不纳入本 change

**背景**：`FeatureNav` 的「AI Travel Planner」链接 `/ai` 同样 404，但它是独立的 AI 功能，
涉及对话界面、后端 LLM 调用，与本 change 的「静态攻略内容」性质不同；详情页数据已有现成 mock，
无需新增后端端点。

**决策**：本 change 只做 `/guides` 四个路由 + 内容补全；`/ai` 页面、后端 `/api/guides/*` /
`/api/homepage/*` 扩展另开 change。

**理由**：单一职责；`/ai` 牵动后端与云服务，混入会拖慢本 change 的验收与归档。

**备选方案**：
- 本 change 顺带做 `/ai` 占位页 → **拒绝**（占位页会让 404 问题「看起来修了」但功能未实现，
  掩盖真实缺口）

### 决策 7：城市从 15 扩到 30，新增 15 个热门旅游城市

**背景**：`config/cities.ts` 现有 15 城，覆盖了多数一线旅游城市，但仍缺广州、深圳、武汉、
长沙、昆明、拉萨、哈尔滨、大连、黄山、洛阳、敦煌、贵阳、西双版纳、香格里拉、北海等
国内外游客高频访问的热门目的地。首页副标题文案「Eight cities ...」与「15 城」早已不一致，
扩城能提升攻略覆盖度与用户价值。

**决策**：在现有 15 城基础上新增 15 个热门城市，目标 **30 城**。新增清单见 proposal.md
「城市扩充清单」。每个新增城市遵循同一套数据结构：`code` / `name_en` / `name_zh` /
`tagline` / `cover_url`（`config/cities.ts`）+ 颜色映射（`config/city.ts`）+
介绍内容（`lib/data/city-guides.ts`）+ 景点（`lib/data/mock.ts`，每城 3–5 个）。

**理由**：城市是攻略内容的骨架；扩到 30 城既覆盖国内主要旅游目的地，又不至于让首版
内容生产量失控（30 城 × 3–5 景点 ≈ 90–120 景点，可一次性补齐）。

**备选方案**：
- 只补原 spec 缺失的广州（+1 城）→ **拒绝**（用户明确要求「多加一些热门城市」，单城补缺不满足）
- 一次性扩到 50+ 城 → **拒绝**（内容生产量过大，首版交付周期失控；30 城是「覆盖主流 + 可控」的平衡点）

### 决策 8：真实照片替换 picsum 占位图，来源统一为 Unsplash

**背景**：`config/cities.ts` 前 8 城用 Unsplash 真实照片（`images.unsplash.com/photo-<id>`），
后 7 城与 `mock.ts` 全部 47 景点用 `picsum.photos/seed/<key>` 随机占位图——每次刷新可能
返回不同图片，且内容与城市/景点完全无关，用户看到的是「假图」。

**决策**：所有城市封面与景点封面统一改用 **Unsplash 真实照片**（沿用项目已在用的
`https://images.unsplash.com/photo-<id>?w=800&q=80` 格式），逐个城市/景点核对图片内容
与目标一致；实现时若某景点找不到合适的真实照片，退化用该城封面图，不做随机占位。

**理由**：Unsplash 是项目已在用的来源（前 8 城），URL 稳定、可商用、支持 `?w=`/`?q=`
裁剪参数，与现有 `<Image>` 用法完全兼容；真实照片显著提升可信度与「像样」的观感。

**备选方案**：
- 继续用 picsum 但加语义 seed → **拒绝**（picsum 无法语义对应，本质仍是随机图）
- 用 Wikimedia Commons 直链 → **备选**（真实且可商用，但 URL 长且需逐图核对 license，
  作为 Unsplash 不可用时的兜底）
- 本地 `/public` 存图 → **拒绝**（30 城 + 90+ 景点图会撑爆仓库体积与构建产物）

## 风险 / 权衡

| 风险 | 影响 | 缓解 |
|---|---|---|
| `[code]` 动态段误吞 `/guides/cities` 或 `/guides/spot` | 城市详情页拿 `cities` / `spot` 当 code 查不到内容 | 静态段优先匹配是框架保证；`[code]` 内 `CITY_CODE_SET.has()` 兜底 `notFound()` |
| 前 12 个景点补字段时内容失真（票价/时长/季节与真实不符） | 用户按错误信息规划行程 | tasks 逐景点对照公开资料核对，字段标注「mock 数据、仅供演示」 |
| 城市介绍内容主观/过时 | 信息误导 | 文案采用「通用、不涉实时价格与政策」口径；最佳季节用「月份区间 + 一句理由」 |
| 详情页图片依赖外链（unsplash）失效 | 详情页封面裂图 | 沿用首页 `onError` → 灰底占位符的既有模式（客户端小组件内处理） |
| Unsplash 图片内容与实际城市/景点不完全对应 | 用户看到「张冠李戴」的图 | 决策 8：逐城/逐景点人工核对；tasks 加图片核对步骤 |
| SSR 与 CSR 渲染不一致（hydration mismatch） | React 报错 | 决策 4：详情页纯静态 Server Component；所有渲染值静态字符串（决策 3 纯函数） |
| `config/cities.ts` 与 `city-guides.ts` 城市清单不同步 | 某些城市卡片能点进但详情无内容 | tasks 加校验：`CITY_GUIDES` 的 key 集合必须等于 `CITY_CODE_SET`（单测断言） |

## 回滚方案

本 change 无后端改动、无数据库、无新依赖，回滚纯前端：

1. **代码已提交但未发布**：revert 本 change 对 `app/guides/*`、`lib/data/city-guides.ts`、
   `lib/data/mock.ts`、`types/homepage.ts`、`components/homepage/CityQuickEntry.tsx` 的改动即可；
   首页链接恢复为「指向不存在的页面」（原状），无其他影响。
2. **已发布且出现问题**（详情页白屏 / 数据异常）：
   - 页面级：`/guides/*` 走 `notFound()` 兜底，最坏情况是显示 404 页而非白屏，不会拖垮首页；
   - 全局：直接 revert 前端 commit 重新部署，无需数据回滚、无需停后端。

> 本 change 的「新增页面」性质决定了它没有「半迁移」状态：要么页面存在（有内容），
> 要么 revert（恢复 404）。回滚成本低、无数据风险。

## 验证策略（摘要，详见 tasks.md）

1. **路由可达**：本地 `npm run dev`，逐个访问 `/guides`、`/guides/cities`、`/guides/beijing`、
   `/guides/spot/1`，均返回 200 且有内容
2. **404 兜底**：`/guides/nowhere`、`/guides/spot/999` 返回内置 404 页，不白屏
3. **内容完整**：15 城详情均有 intro / best_season / highlights / tips；47 景点均有 highlight / best_season / tip
4. **数据一致**：单测断言 `CITY_GUIDES` 的 key 集合 === `CITY_CODE_SET`
5. **无 hydration 错误**：页面在浏览器控制台无 hydration mismatch 警告
6. **回归**：首页 `CityQuickEntry` / `HotSpots` 点击后能进入详情页（不再 404）；`npm run lint` + `tsc --noEmit` 通过

## 与现有 capability 的关系

| 现有 spec 条款 | 本 change 落地方式 |
|---|---|
| `homepage-city-quick-entry` §Requirement: Eight MVP City Cards（8 城 + 链接 `/guides/{code}`） | **MODIFIED**：改为动态渲染 `CITIES` 全部 15 城（完整块替换） |
| `homepage-hot-spots` §Requirement: Click Navigation（`/guides/spot/{spot_id}`） | 目标页面由本 change 实现，契约不变 |
| `homepage-explore` §Browse All（`/guides`） | 目标页面由本 change 实现，契约不变 |
| `homepage-feature-nav` §Travel Guides（`/guides`） | 目标页面由本 change 实现，契约不变 |
| `wanderchina-homepage` §整体（`/guides/*` 作为出口） | 出口页面补齐，无契约变更 |

---

**版本**: 1.0.0
**最后更新**: 2026-12-23
**关联**: [proposal.md](proposal.md) / [tasks.md](tasks.md) / [specs/travel-guides-pages/spec.md](specs/travel-guides-pages/spec.md)
