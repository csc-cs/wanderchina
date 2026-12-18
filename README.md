# WanderChina

> 面向外国游客的中国入境旅游平台  
> AI 助手 + 旅行社区 + 结构化景点攻略

---

## 架构

| 层 | 技术栈 | 位置 |
|---|---|---|
| 前端 | Next.js 14 (App Router) + TypeScript + Tailwind + TanStack Query | `app/` `components/` `hooks/` `lib/` `types/` |
| 后端 | Spring Boot 3.2 + JPA + PostgreSQL + Redis + Flyway | `backend/` |
| 规格 | OpenSpec（spec-driven） | `openspec/` |

前后端契约由后端 OpenAPI 文档生成：`npm run generate:api` → `types/api.d.ts`（**自动生成，勿手改**）。

---

## 快速开始

### 前端

```bash
npm install
npm run dev          # http://localhost:3000
```

### 后端

```bash
cd backend
docker compose up -d      # postgres + redis
./build-jar.bat           # docker run maven:3.9-eclipse-temurin-17
```

端点列表 / profiles / 配置 / 迁移说明见 **[backend/README.md](backend/README.md)**。

开发时 `next.config.mjs` 把 `/api/auth/*` 与 `/api/posts/*` 反代到 `localhost:8080`，浏览器侧保持同源，无需 CORS，httpOnly cookie 正常透传。

---

## 路由

| 路由 | 说明 |
|---|---|
| `/` | 首页（8 个单元） |
| `/community` | 帖子列表（分页） |
| `/community/new` | 发帖（需登录） |
| `/community/post/[id]` | 帖子详情 —— 投票条 / 收藏 / 评论 |
| `/community/post/[id]/edit` | 编辑（仅作者） |
| `/login` `/register` `/verify-email` | 认证 |
| `/demo` | 后端联调 demo 页 |

---

## npm scripts

| 命令 | 作用 |
|---|---|
| `npm run dev` | 开发服务器 |
| `npm run build` / `npm start` | 生产构建 / 启动 |
| `npm run lint` | ESLint |
| `npm run smoke:auth` | auth mock 后端冒烟（10 场景） |
| `npm run check:keys` | React Query key 前缀回归检查 |
| `npm run generate:api` | 从后端 OpenAPI 生成 `types/api.d.ts`（需后端在跑） |

---

## OpenSpec 工作流

```bash
openspec list                          # 列出活跃 change
openspec status --change <id>          # 四件套完成度
openspec validate <id> --strict        # 严格校验
openspec archive <id> --yes            # 归档
```

**共享约定**：[`openspec/conventions/`](openspec/conventions/) —— api / backend / database / frontend / styling 五份。写新模块前必读。

**项目惯例**：spec 已 apply 的 change **保留**在 `openspec/changes/` 作历史；只有用 `openspec archive` 归档的才移入 `openspec/changes/archive/`。

---

## 当前进度

| Change | 进度 | 说明 |
|---|---|---|
| `2026-09-01-posts-backend` | 11/30 | 帖子 CRUD + 状态机已写；写限流、`@Modifying` 单条 UPDATE、两个专用异常类未实现 |
| `2026-09-02-posts-interactions` | 28/34 | 评论 / 投票 / 收藏 7 端点 + Flyway V4–V6 已写 |
| `2026-09-16-posts-interactions-frontend` | 25/42 | 详情页集成已写；已修复 3 个阻断性缺陷（匿名重定向 / invalidate key 不匹配 / 无回复入口） |
| `auth-pages-visual-refresh` | 14/19 | 三个 auth 页视觉对齐品牌语言 |
| `fix-auth-success-envelope` | 14/33 | 4 个 auth 端点成功响应已包 `ApiResult` envelope |

每个 change 的 `tasks.md` 末尾有 **「实现偏差」** 章节，逐条列出与清单描述不一致的实现、缺失项及原因 —— 不要只凭勾选框判断进度。

### 已知阻塞

- **后端从未编译过**。本机无 maven，项目用 Docker 构建（`backend/build-jar.bat`）。旁证：`backend/target/classes/db/migration/` 仅含 V1、V2，V3–V6 从未参与构建。`mvn verify` / Flyway apply / curl 验证均未执行。
- 浏览器端到端场景（投票 / 收藏 / 评论 / 回复 / 软删）尚未人工验证。

---

## 许可证

待定（建议 MIT）。
