# Change: 旅行攻略页面体系（travel-guides-pages）

## Why

首页已经向用户承诺了一批「攻略」入口，但**目标页面从未实现**，用户点击即 404：

| 入口 | 链接 | 现状 |
|---|---|---|
| `CityQuickEntry` 城市卡片 | `/guides/{code}` 城市详情页 | ❌ 404 —— 用户实测「点进某地区介绍」就是这里 |
| `HotSpots` 景点卡片 | `/guides/spot/{spot_id}` 景点详情页 | ❌ 404 |
| `Explore` / `HotSpots` / `FeatureNav` 的「View all / Browse All / Travel Guides」 | `/guides` 攻略总览页 | ❌ 404 |
| `CityQuickEntry` 的「View all」 | `/guides/cities` 城市列表页 | ❌ 404 |

根因是四点叠加：

1. **页面缺失**：`app/` 目录下只有 `login` / `register` / `verify-email` / `community` / `demo`，
   没有任何 `guides` 路由。首页组件里的 `<Link href="/guides/...">` 全部指向不存在的页面——
   `homepage-hot-spots` / `homepage-city-quick-entry` / `homepage-explore` 等 spec 早已把这些
   `/guides/*` 路由当作「已存在的目标页面」写进契约，但页面本身从未落地。
2. **城市介绍内容缺失**：`config/cities.ts` 只有 15 个城市的 `code` / `name_en` / `name_zh` /
   `tagline` / `cover_url`，没有**详细介绍**（intro / 最佳季节 / 必游景点 / 实用贴士），
   即便页面建出来也没有内容可渲染。
3. **景点详情字段不完整**：`lib/data/mock.ts` 的 47 个景点里，只有后 35 个（spot_id 13–47）
   有 `highlight` / `best_season` / `tip`，前 12 个（spot_id 1–12）没有，景点详情页无法统一渲染。
4. **图片为占位图**：`config/cities.ts` 前 8 城用了 Unsplash 真实照片，但后 7 城与
   `lib/data/mock.ts` 全部 47 个景点（及 10 个帖子）都用 `picsum.photos` 随机占位图——
   图片内容与城市/景点无关，用户看到的是「假图」。

此外 `homepage-city-quick-entry` spec 仍写着「8 个固定城市」，与已经扩到 15 城的 `CITIES` 漂移，
且 `CityQuickEntry` 组件的副标题文案仍硬编码为「Eight cities loved by travelers」。

本 change 只产出 OpenSpec 文档作为后续实现契约，**不在本 change 写任何前端代码**。

## What Changes

新增 capability **travel-guides-pages**，定义在
`openspec/changes/2026-12-23-travel-guides-pages/specs/travel-guides-pages/spec.md`：

- **ADDED** `### Requirement: 城市详情页` — `/guides/[code]` 渲染城市介绍（hero、intro、最佳季节、必游、贴士）+ 该城景点列表；合法 code 命中、非法 code 404
- **ADDED** `### Requirement: 景点详情页` — `/guides/spot/[spotId]` 渲染景点完整详情（含 highlight / best_season / tip）；非法 spotId 404
- **ADDED** `### Requirement: 攻略入口页` — `/guides` 总览页 + `/guides/cities` 城市列表页，让所有既有入口不再 404
- **ADDED** `### Requirement: 城市介绍内容数据完整` — **30 城**（15 现有 + 15 新增热门城市）均有 intro / 最佳季节 / 必游 / 贴士，静态数据且 SSR 安全
- **ADDED** `### Requirement: 景点详情字段完整` — 全部景点（含新增城市景点）均补齐 highlight / best_season / tip
- **ADDED** `### Requirement: 城市与景点图片真实` — 所有城市封面与景点封面使用真实照片，替换 `picsum.photos` 占位图
- **MODIFIED**（完整块替换）[`homepage-city-quick-entry/spec.md §Requirement: Eight MVP City Cards`](../../specs/homepage-city-quick-entry/spec.md) —
  从「8 个固定城市」改为「动态渲染 `CITIES` 全部城市（当前 15 城，随扩充增长）」，并同步修正组件副标题文案。
  delta spec 的 `## MODIFIED Requirements` 段包含该 Requirement 的**完整块**（全部 8 个 Scenario），
  archive 时会整体替换主 spec 同名 Requirement，不会丢失其余 Scenario。

### 城市扩充清单（15 现有 + 15 新增 = 30 城）

现有 15 城：`beijing` `shanghai` `xian` `chengdu` `hangzhou` `guilin` `lijiang` `sanya`
`chongqing` `nanjing` `suzhou` `xiamen` `qingdao` `zhangjiajie` `dali`

新增 15 个热门城市（code / 中文名 / English）：

| code | 中文名 | English | tagline |
|---|---|---|---|
| `guangzhou` | 广州 | Guangzhou | Cantonese food capital |
| `shenzhen` | 深圳 | Shenzhen | Silicon Valley of China |
| `wuhan` | 武汉 | Wuhan | Yangtze river junction |
| `changsha` | 长沙 | Changsha | Spicy Hunan soul |
| `kunming` | 昆明 | Kunming | City of eternal spring |
| `lhasa` | 拉萨 | Lhasa | Rooftop of the world |
| `harbin` | 哈尔滨 | Harbin | Ice festival & Russian flair |
| `dalian` | 大连 | Dalian | Seaside cosmopolitan port |
| `huangshan` | 黄山 | Huangshan | The classic ink mountain |
| `luoyang` | 洛阳 | Luoyang | Peonies & Longmen Grottoes |
| `dunhuang` | 敦煌 | Dunhuang | Silk Road oasis |
| `guiyang` | 贵阳 | Guiyang | Cool plateau capital |
| `xishuangbanna` | 西双版纳 | Xishuangbanna | Tropical rainforest & Dai culture |
| `shangrila` | 香格里拉 | Shangri-La | Tibetan plateau paradise |
| `beihai` | 北海 | Beihai | Silver Beach & old streets |

> 新增城市同样需要：`config/city.ts` 颜色映射、`config/cities.ts` 条目、
> `lib/data/city-guides.ts` 介绍内容、`lib/data/mock.ts` 景点（每城 3–5 个，总量约 90+）。

## Impact

- **页面**：新增 4 个路由 `app/guides/page.tsx`、`app/guides/cities/page.tsx`、
  `app/guides/[code]/page.tsx`、`app/guides/spot/[spotId]/page.tsx`
- **数据**：新增 `lib/data/city-guides.ts`（30 城介绍内容，静态常量）；
  `lib/data/mock.ts` 补前 12 个景点字段 + 新增城市景点 + 导出 `getSpotById` /
  `getSpotsByCityCode` / `getAllSpots` 三个纯函数
- **图片**：`config/cities.ts` 与 `lib/data/mock.ts` 的 `picsum.photos` 占位图全部替换为
  真实照片（Unsplash 稳定 URL，逐城/逐景点核对内容对应）
- **类型**：`types/homepage.ts` 新增城市介绍内容类型（如 `CityGuideContent`）
- **文案**：`CityQuickEntry.tsx` 副标题「Eight cities ...」改为随 `CITIES.length` 动态生成
- **后端**：无改动（纯前端静态数据，复用 `lib/data/mock.ts`，不依赖后端 API）
- **依赖**：无新增运行时依赖
- **数据迁移**：无
- **回滚**：删除新增的 `app/guides` 目录 + 还原 `config/cities.ts` / `config/city.ts` /
  `lib/data` / `types` / `CityQuickEntry.tsx` 改动即可；首页既有链接行为不变（原本就 404）

## 关联

- [`spec.md`](./specs/travel-guides-pages/spec.md) — 本 change 的成品 spec（含 ADDED + MODIFIED 两类 delta）
- [`design.md`](./design.md) — 关键设计决策
- [`tasks.md`](./tasks.md) — 实现任务清单
- [`homepage-city-quick-entry/spec.md`](../../specs/homepage-city-quick-entry/spec.md) —
  §Requirement: Eight MVP City Cards（MODIFIED 的目标）
- [`homepage-hot-spots/spec.md`](../../specs/homepage-hot-spots/spec.md) —
  §Requirement: Click Navigation（引用了本 change 要实现的 `/guides/spot/{spot_id}`）
- [`frontend-conventions.md`](../../conventions/frontend-conventions.md) — 客户端/服务端组件边界与 hydration 安全
- [`styling-conventions.md`](../../conventions/styling-conventions.md) — Tailwind 样式约定
