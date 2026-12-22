# WanderChina

> 面向外国游客的中国入境旅游平台
> AI 助手 + 旅行社区 + 结构化景点攻略

前后端实施代码均已落地，规格（OpenSpec）与实现一一对应，后端已完成编译与集成验证。

---

## 架构

| 层 | 技术栈 | 位置 |
|---|---|---|
| 前端 | Next.js 14 (App Router) + TypeScript + Tailwind + TanStack Query | `app/` `components/` `hooks/` `lib/` `types/` |
| 后端 | Spring Boot 3.2 + JPA + PostgreSQL + Redis + Flyway | `backend/` |
| 规格 | OpenSpec（spec-driven） | `openspec/` |

前后端契约由后端 OpenAPI 文档生成：`npm run generate:api` → `types/api.d.ts`（**自动生成，勿手改**）。

- `backend/src/main/java/com/wanderchina/auth/` —— 认证域（注册 / 邮箱验证 / 登录 / me、JWT + httpOnly cookie、限流、traceId）
- `backend/src/main/java/com/wanderchina/posts/` —— 社区域（帖子 CRUD + 状态机、评论/回复、投票、收藏、写限流）
- Flyway 迁移 `V1__create_users.sql` ～ `V6__create_post_favorites.sql`，随应用启动自动执行。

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
docker compose up -d postgres redis   # postgres:15-alpine + redis:7-alpine
# 方式 A：本机有 Maven（JDK 17+）
SPRING_PROFILES_ACTIVE=dev mvn spring-boot:run
# 方式 B：无本机 Maven，用 Docker 构建（build-jar.bat 内为 docker run maven:3.9-eclipse-temurin-17）
./build-jar.bat
```

健康检查：`curl -s http://localhost:8080/actuator/health` → `{"status":"UP"}`

`dev` profile 会自动种子账号 `demo@wanderchina.com` / `Demo1234!`，并关闭 cookie Secure，方便本地联调。
端点的完整列表 / profiles / 配置项 / 迁移说明见 **[backend/README.md](backend/README.md)**。

开发时 `next.config.mjs` 把 `/api/auth/*` 与 `/api/posts/*` 反代到 `localhost:8080`，浏览器侧保持同源，无需 CORS，httpOnly cookie 正常透传。

> **生产环境（prod）必做**：设置 `JWT_SECRET`（≥32 字节）、`COOKIE_SECURE=true`、SES/SMTP 邮件凭据；dev 的种子账号与控制台邮件仅用于本地，严禁带入生产。详见 `backend/README.md` 的 Configuration / Profiles 章节。

---

## 路由

| 路由 | 说明 |
|---|---|
| `/` | 首页（8 个单元） |
| `/community` | 帖子列表（分页） |
| `/community/new` | 发帖（需登录） |
| `/community/post/[id]` | 帖子详情 —— 投票条 / 收藏 / 评论回复 |
| `/community/post/[id]/edit` | 编辑（仅作者） |
| `/login` `/register` `/verify-email` | 认证 |
| `/demo` | 后端联调 demo 页 |

---

## 后端 API

认证（统一 `ApiResult` 信封，含 `code`/`message`/`data`/`traceId`）：

| Method | Path | 说明 |
|---|---|---|
| POST | `/api/auth/register` | 邮箱 + 密码注册 |
| POST | `/api/auth/verify-email` | 邮箱验证码激活 |
| POST | `/api/auth/login` | 登录，下发 httpOnly JWT cookie（15min） |
| GET | `/api/auth/me` | 从 cookie 读取当前用户 |
| GET | `/actuator/health` `/actuator/prometheus` | 健康检查 / 监控抓取 |

社区：

| Method | Path | 说明 |
|---|---|---|
| POST / GET | `/api/posts` | 发帖 / 帖子分页列表 |
| GET / PATCH / DELETE | `/api/posts/{id}` | 详情 / 编辑（作者）/ 软删 |
| GET / POST | `/api/posts/{postId}/comments` | 评论列表 / 发评论 |
| GET | `/api/posts/{postId}/comments/{commentId}/replies` | 评论回复列表 |
| POST / GET | `/api/posts/{postId}/vote` `/votes` | 投票（三态）/ 投票统计 |
| POST | `/api/posts/{postId}/favorite` | 收藏 toggle |
| GET | `/api/users/me/favorites` | 我的收藏分页 |
| DELETE | `/api/comments/{id}` | 删除评论 |

发帖写限流：每用户 10 次 / 60s，超限返回 429；Redis 不可用时回退 DB（fail-open）。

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

### 当前进度

任务数以 `openspec list` 为准：

| Change | 任务进度 | 说明 |
|---|---|---|
| `2026-09-01-posts-backend` | 16/30 | 帖子 CRUD + 状态机 + 写限流已落地 |
| `2026-09-02-posts-interactions` | 33/34 | 评论 / 投票 / 收藏 7 端点 + Flyway V4–V6 已落地；`4/4` artifacts complete |
| `2026-09-16-posts-interactions-frontend` | 25/42 | 详情页集成已落地 |
| `auth-pages-visual-refresh` | 15/19 | 三个 auth 页视觉对齐品牌语言 |
| `fix-auth-success-envelope` | 14/33 | 4 个 auth 端点成功响应已包 `ApiResult` envelope |

每个 change 的 `tasks.md` 末尾有 **「实现偏差」** 章节，逐条列出与清单描述不一致的实现、缺失项及原因 —— 不要只凭勾选框判断进度。

---

## 验证状态

后端 B 阶段验证已于 2026-12-21 完成（详见工作区 `backend-verification-report.md`）：

| 验证项 | 结果 |
|---|---|
| `mvn clean package -DskipTests` | ✅ BUILD SUCCESS（JDK 21 编译 target 17） |
| jar 内 Flyway 迁移脚本 | ✅ V1–V6 齐全 |
| Flyway 落库 | ✅ 6 行 `success=t` |
| 集成测试 | ✅ 19/19 全绿（PostService 14 + Comment/Favorite/Vote/RateLimit 5） |
| 端到端 curl | ✅ 46/46（注册/登录/发帖/投票三态/收藏/评论回复/软删/写限流/OpenAPI） |

> 说明：在本机沙箱内直接跑 PostgreSQL 会因进程 fork 时的 DLL 初始化限制报 `0xC0000142`，这是环境限制而非项目缺陷；用 Docker Compose 的 postgres + redis 容器验证时问题不复现。

---

## 许可证

待定（建议 MIT）。
