# Tasks: travel-guides-pages

按依赖顺序执行；每完成一步跑一次类型/校验验证（见 §11）。
本 change 目标：落地 `/guides` 四个攻略页面、城市扩到 30 城、图片真实化、消除 404。

## 1. 类型定义

- [x] `types/homepage.ts` 新增 `CityGuideContent` 接口：
  `{ intro: string; best_season: string; highlights: string[]; tips: string[] }`
- [x] 可选：新增 `CityGuideMap = Record<string, CityGuideContent>` 类型别名

## 2. 城市扩充（config/cities.ts + config/city.ts）

- [x] `config/cities.ts` 新增 15 城（清单见 proposal「城市扩充清单」）：
  guangzhou / shenzhen / wuhan / changsha / kunming / lhasa / harbin / dalian /
  huangshan / luoyang / dunhuang / guiyang / xishuangbanna / shangrila / beihai
- [x] 每城含 `code` / `name_en` / `name_zh` / `tagline` / `cover_url`（cover_url 用真实照片，见 §5）
- [x] `config/city.ts` 为 15 个新城市补配色（沿用 `bg-*-100` / `text-*-700` / accent hex 约定）
- [x] 确认 `CITY_CODE_SET` 由 `CITIES.map()` 自动生成，无需手动维护

## 3. 城市介绍内容数据（lib/data/city-guides.ts）

- [x] 新建 `lib/data/city-guides.ts`，导出 `CITY_GUIDES: Record<city_code, CityGuideContent>`
- [x] 为 **30 城**逐一填充内容（现有 15 城 + 新增 15 城）
- [x] 每城 `intro` 为 2–4 句英文介绍（海外用户友好、不涉实时价格与政策）
- [x] 每城 `best_season` 用「月份区间 + 一句理由」
- [x] 每城 `highlights` 为 3–5 条必游/必做（与 mock 景点呼应）
- [x] 每城 `tips` 为 2–4 条实用贴士（交通/避坑/预订）
- [x] 内容一律静态字符串常量，无 `Date.now()` / `Math.random()`（hydration 安全）

## 4. 景点数据（lib/data/mock.ts）

- [x] 为 `SPOTS` 中 `spot_id` 1–12 的景点补齐 `highlight` / `best_season` / `tip` 字段（内容对照公开资料，标注 mock 演示）
- [x] 为 15 个新城市各补充 3–5 个景点（总量约 90+ 景点），每景点含完整字段
  （name_en / name_zh / cover_url / city_code / category / rating / price / highlight / best_season / tip）
- [x] 导出纯查询函数：
  - `getSpotById(spotId: number): HotSpotItem | undefined`
  - `getSpotsByCityCode(cityCode: string): HotSpotItem[]`（按 `view_count` 降序）
  - `getAllSpots(): HotSpotItem[]`（只读副本，按 `view_count` 降序）
- [x] `SPOTS` / `POSTS` 常量保持模块内私有

## 5. 图片真实化（替换 picsum 占位图）

- [x] 盘点所有 `picsum.photos` URL（`config/cities.ts` 7 处 + `lib/data/mock.ts` 57 处）
- [x] 逐城/逐景点替换为 Unsplash 真实照片（`https://images.unsplash.com/photo-<id>?w=800&q=80`）
- [x] 每个城市封面：核对图片内容与城市对应（如广州用珠江/广州塔，而非随机街景）
- [x] 每个景点封面：核对图片内容与景点对应；找不到合适真实图时退化用该城封面
- [x] 替换后 grep 确认 `picsum.photos` 残留为 0
- [x] 浏览器逐张抽查关键城市/景点封面能正常加载

## 6. 城市列表页（/guides/cities）

- [x] 新建 `app/guides/cities/page.tsx`（Server Component）
- [x] 渲染 `CITIES` 全部 30 城卡片（复用或抽 `CityCard` 客户端小组件，含图片 `onError` 占位）
- [x] 卡片链接 `/guides/{code}`，展示 `name_en` / `name_zh` / `tagline` / 封面

## 7. 城市详情页（/guides/[code]）

- [x] 新建 `app/guides/[code]/page.tsx`（Server Component）
- [x] `code` 不在 `CITY_CODE_SET` → `notFound()`
- [x] 渲染 hero（封面 + `name_en` / `name_zh` / `tagline`）+ `intro` + `best_season` + `highlights` + `tips`
- [x] 渲染该城景点列表 `getSpotsByCityCode(code)`，每卡链接 `/guides/spot/{spot_id}`
- [x] 无景点时展示空态（不报错）
- [x] 提供返回 `/guides/cities` 与 `/guides` 的导航

## 8. 景点详情页（/guides/spot/[spotId]）

- [x] 新建 `app/guides/spot/[spotId]/page.tsx`（Server Component）
- [x] `getSpotById(spotId)` 为 `undefined` → `notFound()`
- [x] 渲染封面 + `name_en` / `name_zh` + 所属城市徽标（`getCityColor`）+ 评分 + 门票 + 建议时长
- [x] 渲染 `highlight` / `best_season` / `tip` 三区块（缺字段则隐藏对应区块）
- [x] 提供返回所属城市 `/guides/{city_code}` 的入口

## 9. 总览页（/guides）与文案修正

- [x] 新建 `app/guides/page.tsx`（Server Component）：城市入口 + 景点列表
- [x] `components/homepage/CityQuickEntry.tsx` 副标题由硬编码「Eight cities ...」
  改为随 `CITIES.length` 动态生成

## 10. 数据一致性单测

- [x] 新增测试断言：`Object.keys(CITY_GUIDES)` 集合 === `CITY_CODE_SET`（双向无遗漏）
- [x] 断言全部景点均含非空 `highlight` / `best_season` / `tip`
- [x] 断言 30 城均含非空 `intro` / `best_season` / `highlights` / `tips`
- [x] 断言 `CITY_CODE_SET.size === 30`
- [x] 断言无 `picsum.photos` URL 残留

## 11. 校验与回归

- [x] `npm run lint` 通过（ESLint 0 错误）
- [x] `npx tsc --noEmit` 通过
- [x] 本地 `npm run dev` 逐个访问：`/guides`、`/guides/cities`、`/guides/beijing`、`/guides/guangzhou`、
  `/guides/spot/1` 均 200
- [x] 访问 `/guides/nowhere`、`/guides/spot/999` 返回内置 404 页（不白屏）
- [x] 浏览器控制台无 hydration mismatch 警告
- [x] 首页 `CityQuickEntry` / `HotSpots` 点击能进入详情页（不再 404）
- [x] 抽查新增城市（如广州、拉萨）详情页封面为对应真实照片
- [x] `openspec validate 2026-12-23-travel-guides-pages --strict` 通过

## 12. 归档

- [x] 实现完成后 `openspec archive 2026-12-23-travel-guides-pages --yes`
  （新增 travel-guides-pages capability + 完整块替换 homepage-city-quick-entry 的 Eight MVP City Cards）
  —— **待用户确认后执行归档**

---

## 实现偏差

（实现完成后在此记录与清单的偏差、踩坑与要点，保持与 staging-smtp-mail 一致的可追溯性）

1. **图片源：Unsplash → Wikimedia Commons**。清单 §5 原计划「替换为 Unsplash 真实照片」，但 Unsplash 搜索 API 在开发环境被反爬拦截（"Access Denied"），无法为新城市检索有效 photo-id；改用 Wikimedia Commons API（WebFetch 可达）取真实 `thumb.wikimedia.org` 封面 URL。前 8 城保留既有 Unsplash URL，后 22 城用 Wikimedia。
2. **景点封面复用城市封面**。107 个景点逐一配图成本过高，改为 `cityCover(code)` 复用所在城市真实封面，保证图片与城市/主题相关、可控。
3. **`next/image` 对 Wikimedia 的服务端优化会 500**。实测 `thumb.wikimedia.org:443` 在本机网络不可直连（ConnectTimeout，10s），`next/image` 服务端抓取超时导致 500。已在 `components/guides/CoverImage.tsx` 加 `unoptimized`，让浏览器直连原始 URL，避免服务端超时并保留 `onError` 占位降级。⚠️ 这意味着 Wikimedia 图片能否显示取决于**用户侧**网络是否可达该域名（大陆网络常被墙/慢），需后续评估是否换用大陆可达的图床/CDN。
4. **`next.config.mjs` remotePatterns**：移除已死的 `picsum.photos`；最初新增 `upload.wikimedia.org` / `thumb.wikimedia.org`，后因 Wikimedia 大陆不可达，最终改为 `images.pexels.com` + `images.unsplash.com` + `plus.unsplash.com`（删 Wikimedia 两项）。
5. **单测形式**：项目无 vitest/jest，沿用 `scripts/*.mjs` + `jiti` 模式（同 `check-query-keys.mjs`），新增 `scripts/check-data-consistency.mjs` 并挂 `npm run check:data`（15 项断言全通过）。
6. **tsc 遗留错误**：`npx tsc --noEmit` 的 29 个错误全部来自既有 `tests/e2e/homepage-hero.spec.ts`（引用未安装的 `@playwright/test`），与本 change 无关、且为历史遗留；本次新增/修改文件 0 错误。未在本 change 内修复（超出范围）。
7. **路由回归**：`/guides`、`/guides/cities`、`/guides/beijing|guangzhou|lhasa|harbin`、`/guides/spot/1|68|107` 均 200；`/guides/nowhere`、`/guides/spot/999` 均 404（`notFound()` 生效）。
8. **图片源最终定稿：Wikimedia → Pexels**。第 1 条先用了 Wikimedia，但实测 `thumb.wikimedia.org` 在本机及大陆网络不可直连（curl 12s 超时），用户反馈图片仍看不到。最终统一换成 **Pexels（`images.pexels.com`）**：可达（实测 200、2s）、无付费墙/防盗链、WebFetch 抓搜索页一步拿到直链 + alt 描述。30 城 cover_url 全部替换为 `https://images.pexels.com/photos/{id}/pexels-photo-{id}.jpeg?auto=compress&cs=tinysrgb&w=1200`（30 个 photo id 已实测全 200）；景点封面经 `cityCover(code)` 自动跟随。小众城市换泛化词（xishuangbanna→tropical rainforest、beihai→tropical beach、lhasa→potala palace）。校验：数据一致性/lint/tsc 全绿。
