# Spec: travel-guides-pages（旅行攻略页面体系）

## Purpose

本 capability 补齐首页早已承诺、但从未实现的攻略页面出口：`/guides`（总览）、`/guides/cities`（城市列表）、`/guides/[code]`（城市详情）、`/guides/spot/[spotId]`（景点详情）。首页组件（`CityQuickEntry` / `HotSpots` / `Explore` / `FeatureNav`）已写死指向这些路由的链接，但 `app/` 目录从未实现对应页面，导致用户点击即 404。本 capability 定义四个页面的渲染契约、城市介绍与景点详情的内容完整性契约，以及非法目标的 404 兜底契约；同时把已漂移的 `homepage-city-quick-entry`（8 城 → 15 城 → 30 城）同步修正，并纳入城市扩充与真实图片的内容契约。

## ADDED Requirements

### Requirement: 城市详情页

系统必须（MUST）为 `config/cities.ts` 中的每个合法城市 code 提供 `/guides/[code]` 详情页，渲染该城市的介绍内容与该城关联景点列表；非法 code 必须（MUST）返回 404。

#### Scenario: 合法 code 渲染完整城市介绍

- **WHEN** 用户访问 `/guides/beijing`（`beijing` 在 `CITY_CODE_SET` 中）
- **THEN** 页面返回 HTTP 200
- **AND** 渲染该城的 hero 封面图、`name_en` / `name_zh`、`tagline`
- **AND** 渲染城市介绍正文（`intro`）、最佳季节（`best_season`）、必游列表（`highlights`）、实用贴士（`tips`）
- **AND** 所有文本内容来自 `lib/data/city-guides.ts` 的静态常量

#### Scenario: 展示该城关联景点列表

- **WHEN** 用户访问任意合法城市详情页
- **THEN** 页面渲染该城全部景点（按 `view_count` 降序），数据来自 `getSpotsByCityCode(code)`
- **AND** 每个景点卡片显示封面、名称、评分、建议时长
- **AND** 若该城没有景点，展示空态提示（不报错）

#### Scenario: 景点卡片点击进入景点详情页

- **WHEN** 用户在城市详情页点击某个景点卡片
- **THEN** 浏览器导航到 `/guides/spot/{spot_id}`（同标签页）
- **AND** Next.js `<Link>` 预取命中

#### Scenario: 非法 code 返回 404

- **WHEN** 用户访问 `/guides/nowhere`（`nowhere` 不在 `CITY_CODE_SET` 中）
- **THEN** 触发 `notFound()`，渲染 Next.js 内置 404 页
- **AND** 页面不白屏、不抛运行时错误

#### Scenario: 返回导航可用

- **WHEN** 用户在城市详情页
- **THEN** 页面提供返回 `/guides/cities`（城市列表）与 `/guides`（总览）的导航入口

### Requirement: 景点详情页

系统必须（MUST）为 `lib/data/mock.ts` 中的每个合法 `spot_id` 提供 `/guides/spot/[spotId]` 详情页，渲染景点完整详情（含 highlight / best_season / tip）；非法 `spot_id` 必须（MUST）返回 404。

#### Scenario: 合法 spot_id 渲染完整详情

- **WHEN** 用户访问 `/guides/spot/1`（`spot_id=1` 存在）
- **THEN** 页面返回 HTTP 200
- **AND** 渲染封面图、`name_en` / `name_zh`、所属城市、评分、门票价格、建议时长
- **AND** 渲染 `highlight`（一句话亮点）、`best_season`（最佳季节）、`tip`（实用贴士）

#### Scenario: 展示所属城市徽标与返回入口

- **WHEN** 用户访问任意合法景点详情页
- **THEN** 页面展示所属城市徽标（`getCityColor` 配色 + `city_name_en`）
- **AND** 提供返回所属城市详情页 `/guides/{city_code}` 的入口

#### Scenario: 非法 spot_id 返回 404

- **WHEN** 用户访问 `/guides/spot/999`（`spot_id=999` 不存在）
- **THEN** 触发 `notFound()`，渲染 Next.js 内置 404 页
- **AND** 页面不白屏、不抛运行时错误

#### Scenario: 详情字段缺失时优雅降级

- **WHEN** 某个景点的 `highlight` / `best_season` / `tip` 任一字段缺失
- **THEN** 对应字段区块隐藏，其余内容正常渲染
- **AND** 不因字段缺失抛运行时错误（在字段完整性补齐前仍可渲染）

### Requirement: 攻略入口页

系统必须（MUST）提供 `/guides` 总览页与 `/guides/cities` 城市列表页，使首页所有「攻略」入口不再 404。

#### Scenario: 总览页渲染城市入口与景点列表

- **WHEN** 用户访问 `/guides`
- **THEN** 页面返回 HTTP 200
- **AND** 渲染城市入口（链接到 `/guides/{code}`）
- **AND** 渲染景点列表（链接到 `/guides/spot/{spot_id}`）

#### Scenario: 城市列表页渲染全部城市

- **WHEN** 用户访问 `/guides/cities`
- **THEN** 页面返回 HTTP 200
- **AND** 渲染 `CITIES` 中的全部城市卡片（当前 15 城，随扩充增长至 30 城）
- **AND** 每个卡片链接到 `/guides/{code}`

#### Scenario: 首页入口全部可达

- **WHEN** 用户从首页点击 `CityQuickEntry`、`HotSpots`、`Explore`、`FeatureNav` 的任意攻略入口
- **THEN** 导航目标页面返回 200（不再 404）

### Requirement: 城市介绍内容数据完整

系统必须（MUST）为 `config/cities.ts` 中的每个城市（当前 15 城、扩充后 30 城）提供完整的介绍内容（`intro` / `best_season` / `highlights` / `tips`），且数据 key 集合与城市清单严格一致。

#### Scenario: 全部城市均有完整内容

- **WHEN** 审查 `lib/data/city-guides.ts`
- **THEN** `CITY_GUIDES` 中每个城市 code 都有非空的 `intro`、`best_season`、`highlights`（非空数组）、`tips`（非空数组）

#### Scenario: 内容 key 集合与城市清单一致

- **WHEN** 运行数据一致性校验
- **THEN** `Object.keys(CITY_GUIDES)` 的集合严格等于 `CITY_CODE_SET`（双向无遗漏、无多余）
- **AND** 单测断言该等式成立，防止「卡片可点但详情无内容」的漂移

#### Scenario: 内容为静态字符串（SSR 安全）

- **WHEN** 服务端渲染城市详情页
- **THEN** 所有渲染值均为静态字符串常量，不含 `Date.now()` / `Math.random()` 等运行期取值
- **AND** SSR 与 CSR 输出一致，无 hydration mismatch

### Requirement: 景点详情字段完整

系统必须（MUST）为 `lib/data/mock.ts` 中的每个景点提供 `highlight` / `best_season` / `tip` 三个详情字段。

#### Scenario: 全部景点均补齐三字段

- **WHEN** 审查 `lib/data/mock.ts` 的 `SPOTS`
- **THEN** 全部景点（spot_id 1–47 及新增城市的景点）均含非空的 `highlight`、`best_season`、`tip`

#### Scenario: 前 12 个景点补齐字段

- **WHEN** 审查 `spot_id` 1–12 的景点
- **THEN** 每个都补齐了 `highlight` / `best_season` / `tip`（此前仅 13–47 有值）
- **AND** 字段内容与景点实际特征相符（如故宫 best_season 应为春秋、避免旺季）

#### Scenario: 详情页统一渲染不因缺字段报错

- **WHEN** 景点详情页遍历渲染任意景点
- **THEN** 所有景点都能完整渲染 `highlight` / `best_season` / `tip` 三个区块
- **AND** 无因字段缺失导致的 `undefined` 渲染

### Requirement: 城市与景点图片真实

系统必须（MUST）为每个城市封面与每个景点封面使用真实照片，不得使用与内容无关的随机占位图。

#### Scenario: 城市封面使用真实照片

- **WHEN** 审查 `config/cities.ts` 的全部城市条目
- **THEN** 每个城市的 `cover_url` 指向该城市的真实照片（如 Unsplash 稳定 URL）
- **AND** 不存在指向随机占位图服务（`picsum.photos`）的 URL

#### Scenario: 景点封面使用真实照片

- **WHEN** 审查 `lib/data/mock.ts` 的全部景点条目
- **THEN** 每个景点的 `cover_url` 指向该景点的真实照片
- **AND** 不存在指向随机占位图服务（`picsum.photos`）的 URL

#### Scenario: 图片内容与目标对应

- **WHEN** 逐个核对城市/景点封面图
- **THEN** 图片内容与对应城市/景点的实际特征相符（如故宫封面应为宫殿而非海滩）
- **AND** 某景点确无合适真实照片时，退化为该城封面图（不返回随机图）

#### Scenario: 图片加载失败优雅降级

- **WHEN** 某张封面图外链失效（404 / 超时）
- **THEN** 该卡片展示灰底占位符（沿用首页 `onError` 模式）
- **AND** 名称/评分等文字信息仍正常显示

## MODIFIED Requirements

### Requirement: Eight MVP City Cards

系统必须（MUST）在首页城市快捷入口区块动态渲染 `config/cities.ts` 中的**全部城市卡片**（当前 15 城、扩充后 30 城，非固定 8 城），每个卡片链接到对应城市的 `/guides/{code}` 详情页（该页面由本 capability 实现）。

#### Scenario: Desktop Renders Grid

- **WHEN** 用户视口 ≥ 1024px
- **THEN** 全部城市卡片以 4 列网格渲染（`grid-cols-4 gap-4`）
- **AND** 每张卡片为正方形（`aspect-square`）

#### Scenario: Tablet Renders Two Column Grid

- **WHEN** 用户视口在 768–1023px
- **THEN** 全部城市卡片以 2 列网格渲染（`grid-cols-2 gap-4`）

#### Scenario: Mobile Renders Horizontal Scroll

- **WHEN** 用户视口 < 768px
- **THEN** 全部城市卡片在横向滚动容器中渲染（`snap-x snap-mandatory`）
- **AND** 单屏约可见 2.5 张卡片
- **AND** 触控目标 ≥ 44×44px

#### Scenario: User Clicks City Card

- **WHEN** 用户点击任意城市卡片（如「北京」卡片）
- **THEN** 浏览器导航到 `/guides/beijing`（同标签页）
- **AND** 目标城市详情页返回 200（不再 404）
- **AND** Next.js `<Link>` 预取命中

#### Scenario: User Hovers City Card

- **WHEN** 用户鼠标悬停任意卡片
- **THEN** 卡片上浮并加深阴影（`hover:-translate-y-1 hover:shadow-2xl`）
- **AND** 封面图缩放（`group-hover:scale-110`）

#### Scenario: City Record Missing Chinese Name

- **WHEN** `config/cities.ts` 中某条记录缺少 `name_zh`
- **THEN** 该卡片仅渲染英文名（不抛错）
- **AND** 浏览器控制台输出一条 `warn`：`[CityQuickEntry] Missing name_zh for city: {code}`
- **AND** 其余卡片正常渲染

#### Scenario: Section Subtitle Reflects City Count

- **WHEN** 城市快捷入口区块渲染
- **THEN** 副标题文案随 `CITIES.length` 动态生成（不再硬编码「Eight cities」）

#### Scenario: Keyboard Navigation

- **WHEN** 用户按 Tab 聚焦卡片
- **THEN** 全部卡片按从左到右、从上到下顺序获得焦点
- **AND** 焦点环可见（`focus-visible:ring-2`）
- **AND** 按 Enter 触发导航

---

**版本**: 1.0.0
**最后更新**: 2026-12-23
**关联**: [proposal.md](../../../proposal.md) /
  [homepage-city-quick-entry spec](../../../../specs/homepage-city-quick-entry/spec.md) §Requirement: Eight MVP City Cards
**适用代码**: `app/guides/**`、`lib/data/city-guides.ts`、`lib/data/mock.ts`、
  `types/homepage.ts`、`components/homepage/CityQuickEntry.tsx`
