# homepage-city-quick-entry Specification

## Purpose
The City Quick Entry section renders eight MVP city cards that link to each city's guide page, providing visual entry points to the platform's city guides. This spec defines the high-level Requirements; detailed design lives in the source spec file.

## Requirements

### Requirement: Eight MVP City Cards

系统必须（MUST）在首页城市快捷入口区块动态渲染 `config/cities.ts` 中的**全部城市卡片**（当前 15 城、扩充后 30 城，非固定 8 城），每个卡片链接到对应城市的 `/guides/{code}` 详情页（该页面由 `travel-guides-pages` capability 实现）。

#### Scenario: Desktop Renders Four By Two Grid

- **WHEN** 用户视口 ≥ 1024px
- **THEN** 全部城市卡片以 4 列网格渲染（`grid-cols-4 gap-4`，行数随城市数量增长，不再固定 2 行）
- **AND** 每张卡片为正方形（`aspect-square`）

#### Scenario: Tablet Renders Two By Four Grid

- **WHEN** 用户视口在 768–1023px
- **THEN** 全部城市卡片以 2 列网格渲染（`grid-cols-2 gap-4`，行数随城市数量增长，不再固定 4 行）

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

#### Scenario: Target City Guide Returns 404

- **WHEN** 用户点击某张卡片，且其 `/guides/{code}` 路由因目标城市 code 非法而返回 404
- **THEN** Next.js 渲染内置 404 页
- **AND** 卡片本身不报错
- **AND** 浏览器返回键可回到首页

#### Scenario: Section Subtitle Reflects City Count

- **WHEN** 城市快捷入口区块渲染
- **THEN** 副标题文案随 `CITIES.length` 动态生成（不再硬编码「Eight cities」）

#### Scenario: Keyboard Navigation

- **WHEN** 用户按 Tab 聚焦卡片
- **THEN** 全部城市卡片按从左到右、从上到下顺序获得焦点
- **AND** 焦点环可见（`focus-visible:ring-2`）
- **AND** 按 Enter 触发导航
