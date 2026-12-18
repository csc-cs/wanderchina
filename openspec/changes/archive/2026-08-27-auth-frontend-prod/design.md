# Design: auth-frontend-prod — 8 个关键决策

> **Change**: auth-frontend-prod
> **Version**: 1.0.0
> **Last Updated**: 2026-08-25
> **上游**: [real-auth-backend/design.md](../real-auth-backend/design.md) 10 个后端决策
> **本文件**: 仅 8 个**前端特有**决策(后端栈选型 / 数据模型 / 限流算法由上游 spec 锁定)

---

## 决策 1:Dev 联调方式 — Next.js `rewrites` 而非 CORS

### 选项

| 选项 | 描述 |
|---|---|
| **A. Next.js `rewrites`** ✅ | `next.config.mjs` 添加 `{ source: '/api/auth/:path*', destination: 'http://localhost:8080/api/auth/:path*' }`,浏览器看到的是同源 `/api/auth/...` |
| B. 直连 + 后端 CORS | `NEXT_PUBLIC_API_BASE_URL=http://localhost:8080`,前端 fetch 跨域,后端 `CorsConfiguration` 配置 |
| C. 单独 nginx 代理 | dev 起 nginx 反向代理,前端 + 后端通过 nginx 接入 |

### 决策

**选 A**(Dev)+ **选 B**(Prod)。

### 理由

- **Dev**:`rewrites` 是 Next.js 内置功能,零额外依赖;浏览器 → Next.js dev server → Spring Boot 三段同链路;`Set-Cookie` / `Cookie` header 在 Node `http` 层自动透传,无需任何额外配置
- **Prod**:Vercel/CloudFront 部署的前端与独立部署的后端必须跨域,只能靠 CORS
- **不要选 C**:本地再起 nginx 增加调试成本(端口冲突 / 配置漂移 / 团队成员不一致)

### 风险

Next.js rewrite 在某些版本有"不能修改 Set-Cookie domain"的限制——但 Spring Boot 后端 `AuthCookieWriter` 写的是不指定 domain 的 cookie,正好兼容。

### 验证

Dev 启动后 `curl -i http://localhost:3000/api/auth/me` 应看到:
- 响应 status: 401(透传到 Next.js 再透传到 Spring Boot)
- 不应看到 `Set-Cookie`(只有 login 才发 cookie)

---

## 决策 2:会话模型 — httpOnly cookie only,不存 localStorage token

### 选项

| 选项 | 描述 |
|---|---|
| **A. httpOnly cookie only** ✅ | 后端 `AuthCookieWriter` 写 `Set-Cookie: accessToken=...; HttpOnly; Secure; SameSite=Lax`,前端零感知,浏览器自动携带 |
| B. localStorage token + cookie 双轨 | 兼容某些老浏览器 / 跨域场景;前端 fetch 加 `Authorization: Bearer ${token}` |
| C. sessionStorage token | tab 关闭即失效,刷新会丢登录态(不可接受) |

### 决策

**选 A**。

### 理由

- **安全性**:`HttpOnly` 标记阻止 JS 读取 cookie,XSS 攻击拿不到 token;`SameSite=Lax` 阻止 CSRF 跨站请求
- **简洁性**:前端零 token 管理逻辑,`credentials: 'include'` 一行解决
- **跨设备**:换设备 → 没 cookie → 自动未登录(预期行为)
- **后端零改动**:`AuthCookieWriter` 已实现,`CookieAuthFilter` 已实现

### 不选 B 的理由

`Authorization: Bearer` 头会被 JS 拿到(XSS 即失窃),与"前端不持有 token"的安全原则冲突。

### 验证

登录成功后 DevTools 看:
- Application → Cookies → `http://localhost:3000` 下应有名为 `accessToken` 的 cookie
- HttpOnly 复选框应勾选
- JS console 跑 `document.cookie` 应**看不到** `accessToken`(因为 HttpOnly)

---

## 决策 3:`me()` API 形参变化 — 去掉 `accessToken`

### 旧签名(mock-first)

```typescript
export async function me(accessToken: string | null): Promise<UserVO | null>
```

调用方 `AuthProvider` 读取 localStorage 中的 token 传入。

### 新签名(cookie-only)

```typescript
export async function me(): Promise<UserApiResult>  // ← 无 token 参数
```

`me()` 内部 `fetch('/api/auth/me', { credentials: 'include' })`,cookie 由浏览器自动带。

### 影响面

| 文件 | 修改 |
|---|---|
| `lib/api/auth.ts` | `me()` 函数签名去掉 `accessToken` 形参 |
| `components/auth/AuthProvider.tsx` | 调用 `meLookup()` 不再传 token |
| `app/login/page.tsx` | `signIn(user, accessToken)` → `signIn(user)`(移除第二个参数) |
| `app/register/page.tsx` | 同上 |

### 理由

- 形参重复 cookie 信息,违反"单一信息源"原则
- 简化调用方心智模型:"token 是 cookie,我不用关心"

---

## 决策 4:Mock auth 去留 — 原地保留 + `@deprecated`

### 选项

| 选项 | 描述 |
|---|---|
| **A. 原地保留 + `@deprecated` 注释** ✅ | `lib/data/auth.ts` 顶部加 `/** @deprecated use lib/api/auth.ts (real backend) — kept only for unit tests */` |
| B. 移至 `tests/fixtures/mock-auth.ts` | 删除原文件,新建副本 |
| C. 完全删除 | 删掉 `lib/data/auth.ts`,单元测试改用 MSW 或 Nock |

### 决策

**选 A**。

### 理由

- **影响面最小**:零文件移动,git diff 只一行注释
- **production bundle 自动 tree-shake**:`lib/api/auth.ts` 不再 import `@/lib/data/auth` 后,Next.js webpack 不会把 531 行 mock 打包进 `/.next/static/chunks/*.js`
- **保留为测试 fixture 入口**:未来需要单元测试时,把 `lib/data/auth.ts` 移走是单文件 mv,不影响其他模块
- **CI 二次保险**:加 grep 检查 `from '@/lib/data/auth'` 在 `lib/` `components/` `app/` 中为 0 结果

### 验证

`npm run build` 后:
- `find .next/static/chunks -name "*.js" | xargs grep -l "validatePasswordRegister"` 应**找不到**任何文件(说明 mock 已 tree-shake 掉)
- `.next/server/app/login/page.js` 文件大小应**不包含** mock 逻辑

---

## 决策 5:错误响应解析 — 复用 `AuthApiResult`,不改 schema

### 当前契约

```typescript
export interface AuthApiResult {
  ok: boolean;        // res.ok
  status: number;     // HTTP status code
  body: ApiResult<AuthData>;  // { code, message, data, traceId }
  accessToken?: string;
  retryAfter?: number;
  headers?: Record<string, string>;
}
```

### 决策

**保持不变**。

### 理由

- **业务代码零修改**:3 个 auth 页面的 `res.status === 401` 分支、`res.body.message` 读取、`res.retryAfter` 倒计时都已经在用这个 schema
- **对齐后端 GlobalExceptionHandler**:`body` 字段直接解析后端的 `ApiResult<T>`,schema 1:1
- **`accessToken` 字段保留但不填**:旧 mock 调用方可能 read 字段,新实现永远不 set,typeof undefined → 调用方自然走 cookie 路径

### 字段填充规则

| 字段 | 填充来源 |
|---|---|
| `ok` | `res.ok` (HTTP 200-299) |
| `status` | `res.status` (HTTP code) |
| `body` | `await res.json()` 解析的 `ApiResult<T>` |
| `accessToken` | 永远 `undefined`(cookie 由浏览器自动管理) |
| `retryAfter` | `parseInt(res.headers.get('Retry-After') ?? '')` or undefined |
| `headers` | 简化后不返回(后端 `Access-Control-Expose-Headers` 控制暴露) |

---

## 决策 6:`X-Trace-Id` header 透传

### 后端约定

- `TraceIdFilter` 在 request 进入时:`X-Trace-Id` header(若存在)→ MDC `traceId`;否则生成 UUID v4
- `GlobalExceptionHandler` 读 MDC traceId → 写入 `ApiResult.traceId` 字段
- 日志格式:`[%X{traceId}] ...`

### 前端职责

- 每次 fetch 调用生成一个 UUID v4(用 `crypto.randomUUID()`)
- 写入 `X-Trace-Id` header
- 解析响应 body 的 `traceId` 字段(后端可能改写或保留前端传入的)
- 把 traceId 写进 `AuthApiResult.body.traceId`,便于前端错误展示时附给客服

### 工具函数

```typescript
function newTraceId(): string {
  return (
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  );
}
```

**注**:`Date.now()` + `Math.random()` 仅在 fallback 分支执行,且仅在 `crypto.randomUUID` 不存在的极老浏览器。SSR 时 `crypto` 在 Node 22+ 全局可用。

### 验证

DevTools Network → 任一 auth 请求 → Request Headers 应有 `X-Trace-Id: <uuid>`,响应 body 的 `traceId` 字段应与之一致。

---

## 决策 7:`Retry-After` header 解析

### 现状

`lib/api/auth.ts` 旧实现:`retryAfter: r.retryAfter`(mock 直接返回 number)。

### 新实现

```typescript
function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}
```

RFC-7231 `Retry-After` 支持两种格式:
- 整数秒:`Retry-After: 1800`
- HTTP-date:`Retry-After: Wed, 21 Oct 2026 07:28:00 GMT`

后端 `AccountLockedException` / `RateLimitedException` 都用整数秒(`String.valueOf(ex.getRetryAfterSec())`),所以前端只需处理整数格式。HTTP-date fallback 用 `undefined`(让调用方走通用错误提示,不展示倒计时)。

### UI 影响

3 个 auth 页面已有 `setTimeout(retryAfter * 1000)` 倒计时逻辑(register / verify-email / login),无需修改,直接复用。

---

## 决策 8:CORS 配置 — Prod 才需要,Dev 走 rewrite

### Dev(`spring.profiles.active=dev`)

- 不需要 CORS:Next.js rewrite 在浏览器看来是同源
- 但需要关 `Secure` cookie flag:`JwtProperties.cookie.secure=false`,否则浏览器在 `http://localhost:8080` 下拒绝 Set-Cookie

### Prod(`spring.profiles.active=prod`)

```java
@Bean
SecurityFilterChain prodCorsConfig(HttpSecurity http) throws Exception {
  http.cors(cors -> cors.configurationSource(req -> {
    var cfg = new CorsConfiguration();
    cfg.setAllowedOrigins(List.of(
      "https://wanderchina.com",
      "https://www.wanderchina.com"
    ));
    cfg.setAllowedMethods(List.of("GET", "POST", "OPTIONS"));
    cfg.setAllowedHeaders(List.of("Content-Type", "X-Trace-Id"));
    cfg.setAllowCredentials(true);  // 关键:允许 cookie
    cfg.setMaxAge(3600L);
    return cfg;
  }));
  // ... 其他 security config
  return http.build();
}
```

**关键点**:
- `setAllowCredentials(true)` 必须设置,否则 cookie 不发送
- `setAllowedOrigins` 不能用 `*`(与 credentials 冲突)
- `setAllowedHeaders` 必须包含 `Content-Type`(JSON body)
- 预检 `OPTIONS` 请求必须放行(默认 Spring Security 6 会处理)

### 风险

如果未来前端部署到 vercel preview URL(`*.vercel.app`),开发 / staging 环境的 CORS 白名单需扩展。**解决方案**:staging profile 用 env var 注入额外 origin,而不是改代码。

---

## 决策 9(隐式):bundle 体积优化 — 副作用

切换到真实后端后:
- `lib/data/auth.ts`(531 行 mock)从 production bundle 移除
- `lib/api/auth.ts` 增加 ~40 行(fetch 包装)
- `AuthProvider.tsx` 减少 ~20 行(token 管理移除)
- **净效果:bundle 缩小约 12KB(未压缩) / 4KB(gzip)**

CI 监控:`@next/bundle-analyzer` 应显示 `lib/data` 在 client bundle 中大小为 0。

---

## 决策 10(隐式):TypeScript strict 模式保持

新代码必须满足 `tsc --noEmit --strict` 通过(项目已开启):
- `lib/api/auth.ts` 函数返回类型显式声明
- `AuthApiResult.body` 用 `ApiResult<AuthData>` 而非 `any`
- `parseResponse<T>` 泛型在调用处指定

### 验证

`npm run type-check` 在 PR 前必须通过。

---

**版本**: 1.0.0
**关联**: [proposal.md](proposal.md) / [tasks.md](tasks.md) / [specs/spec.md](specs/auth-frontend-prod/spec.md)
