# Tasks: auth-frontend-prod

> **Change**: auth-frontend-prod
> **Version**: 1.0.0
> **Last Updated**: 2026-08-25
> **关联**: [proposal.md](proposal.md) / [design.md](design.md) / [specs/spec.md](specs/auth-frontend-prod/spec.md)

---

## 1. OpenSpec 4 件套 ✅ 已完成(本 change 范围)

- [x] 写 `proposal.md`(Why / What / 影响面 / 评审清单)
- [x] 写 `design.md`(8 个前端特有决策)
- [x] 写 `specs/auth-frontend-prod/spec.md`(Requirements + Scenarios)
- [x] 写 `tasks.md`(本文件)

---

## 2. 前端代码改造

### 2.1 `lib/api/auth.ts` 重写

- [ ] 移除 `import * as mock from '@/lib/data/auth'`
- [ ] 添加 `const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? ''`
- [ ] 实现 `newTraceId()` 工具函数(`crypto.randomUUID()` 优先)
- [ ] 实现 `parseRetryAfter(value: string | null): number | undefined`
- [ ] 实现 `postJson<T>(path, body)` 内部 fetch wrapper
- [ ] 实现 `getJson<T>(path)` 内部 fetch wrapper
- [ ] 实现 `parseResponse<T>(res, sentTraceId)` 统一响应解析
- [ ] `register(req)` 调用 `postJson('/api/auth/register', req)`
- [ ] `verifyEmail(req)` 调用 `postJson('/api/auth/verify-email', req)`
- [ ] `login(req)` 调用 `postJson('/api/auth/login', req)`
- [ ] `me()` 改为调用 `getJson('/api/auth/me')`,**移除 `accessToken` 参数**
- [ ] `safeRedirectTarget(raw)` 保留(导出函数)
- [ ] 验证 `AuthApiResult` 接口保持兼容(`ok` / `status` / `body` / `retryAfter`)

**验证**:
```bash
cd C:\Users\16439\wanderchina
npx tsc --noEmit
```

### 2.2 `components/auth/AuthProvider.tsx` 改造

- [ ] 移除 `STORAGE_KEY.accessToken` 字段(改为只存 user)
- [ ] `readStorage()` 返回 `{user} | null`(无 token)
- [ ] `persistStorage(state)` 只在 `state.user` 有值时存
- [ ] `signIn(user)` 函数签名去掉 `accessToken` 参数
- [ ] `signOut()` 移除 `clearStorage()` 中的 token 清除(已经没有了)
- [ ] `useEffect` 中调 `meLookup()` 不传 token
- [ ] `useEffect` 401 错误 → 静默设置未登录(`{user: null}`)+ setHydrated(true)
- [ ] `AuthState` interface 移除 `accessToken: string | null` 字段
- [ ] `AuthContextValue.isAuthenticated` 改为 `Boolean(state.user)`

**验证**:
```bash
npx tsc --noEmit
```

### 2.3 `app/login/page.tsx` 微调

- [ ] `signIn(res.body.data.user, res.accessToken)` → `signIn(res.body.data.user)`(去掉第二个参数)

### 2.4 `app/register/page.tsx` 检查

- [ ] 该页面调 `register(...)`,**不调** `signIn`,无需修改
- [ ] `setInfo('A 6-digit code was sent to your email...')` 文案已在之前 turn 改过

### 2.5 `app/verify-email/page.tsx` 检查

- [ ] 该页面调 `verifyEmail(...)`,**不调** `signIn`,无需修改

### 2.6 `lib/data/auth.ts` 标注 `@deprecated`

- [ ] 文件顶部 JSDoc 改为:
  ```typescript
  /**
   * @deprecated since 2026-08-25 — use `@/lib/api/auth.ts` (real backend) instead.
   *
   * This file is kept only as a unit-test fixture. The production Next.js
   * build will tree-shake it because `@/lib/api/auth.ts` no longer imports
   * from here.
   *
   * Removal tracked in: https://(internal)/auth-fixture-removal
   */
  ```

---

## 3. 配置文件

### 3.1 `next.config.mjs`

- [ ] 添加 `async rewrites()` 函数
- [ ] Rewrite 规则:`{ source: '/api/auth/:path*', destination: 'http://localhost:8080/api/auth/:path*' }`

**示例**:
```js
const nextConfig = {
  reactStrictMode: true,
  images: { /* 已有配置 */ },
  async rewrites() {
    return [
      { source: '/api/auth/:path*', destination: 'http://localhost:8080/api/auth/:path*' },
    ];
  },
};
```

### 3.2 `.env.local`(新增)

- [ ] 添加 `NEXT_PUBLIC_API_BASE_URL=`(留空,使用 rewrite)

### 3.3 `.env.local.example`(新增,若不存在)

- [ ] 添加注释:
  ```
  # Auth API base URL. Leave empty in dev to use Next.js rewrite proxy.
  # In prod, set to your backend origin (e.g. https://api.wanderchina.com).
  NEXT_PUBLIC_API_BASE_URL=
  ```

---

## 4. 后端联调配置(辅助)

### 4.1 `backend/src/main/resources/application-dev.yml`

- [ ] 设置 `jwt.cookie.secure: false`(dev 是 http,Secure flag 浏览器拒绝)

### 4.2 `backend/src/main/java/.../security/SecurityConfig.java`

- [ ] 添加 `@Profile("prod")` 的 CORS bean
- [ ] 配置 `wanderchina.com` / `www.wanderchina.com` 白名单
- [ ] `setAllowCredentials(true)`
- [ ] 暴露 `Content-Type` / `X-Trace-Id` headers

---

## 5. CI 防御

### 5.1 Bundle 检查

- [ ] CI 加 step:
  ```bash
  grep -r "from '@/lib/data/auth'" lib components app
  # 期望:无结果
  ```

### 5.2 TypeScript 严格模式

- [ ] CI 加 step:`npm run type-check`(已存在则跳过)

---

## 6. 端到端联调验证

### 6.1 后端启动

- [ ] 启动 PostgreSQL / Redis(若用 docker-compose:`docker-compose up postgres redis`)
- [ ] 启动 Spring Boot:`cd backend && mvn spring-boot:run -Dspring-boot.run.profiles=dev`
- [ ] 验证:`curl -i http://localhost:8080/api/auth/me` → 401 + `{"code":401,"message":"Unauthorized","data":null,"traceId":"<uuid>"}`

### 6.2 前端启动

- [ ] `npm run dev` → http://localhost:3000
- [ ] 验证 DevTools Network:`/api/auth/me` 请求实际打到 Next.js 然后被 rewrite 到 8080

### 6.3 场景验证

| 场景 | 操作 | 期望 |
|---|---|---|
| 未登录 | 访问 `/` | Header 显示 "Sign in";Network `/me` 返 401 |
| 注册 | `/register` 输入 `alice@test.com` + `ValidPass1` | 200,跳 verify 步骤;后端 console 打印验证码 |
| 验证 | `/verify-email` 输入 6 位码 | 200,跳 `/login?verified=1`;DB `users.status='active'` |
| 登录 | `/login` 输入 `alice@test.com` + `ValidPass1` | 200,Header 头像+email 显示;`Set-Cookie: accessToken=...` |
| 刷新 | F5 | 仍登录态(`/me` 自动带 cookie) |
| 错密码 | 输错密码 5 次 | 第 5 次 423 + `Retry-After: 1800` + 文案 "Account locked. Try again in 30 minutes." |
| 未验证登录 | 注册新账号不验证就登录 | 403 "Email not verified" |
| 退出 | Header → Sign out | Header 显示 "Sign in" |

### 6.4 Network 验证

- [ ] 所有 auth 请求带 `X-Trace-Id` header
- [ ] 所有 auth 请求带 `Cookie: accessToken=...`(登录后)
- [ ] 401 body 字节级一致(只 traceId 字段变化)
- [ ] 423 / 429 响应有 `Retry-After` header

---

## 7. 归档(部署完成后)

- [ ] `npx openspec validate auth-frontend-prod --strict` 通过
- [ ] PR 合并到 main
- [ ] `npx openspec archive auth-frontend-prod --yes`

---

## 工作量追踪

| 任务 | 估计 | 实际 |
|---|---|---|
| 2.1 lib/api/auth.ts | 2h |  |
| 2.2 AuthProvider | 1.5h |  |
| 2.3-2.5 auth pages | 0.5h |  |
| 2.6 mock @deprecated | 0.1h |  |
| 3.1 next.config | 0.2h |  |
| 3.2 .env.local | 0.1h |  |
| 4.1-4.2 backend dev config | 0.5h |  |
| 5.1-5.2 CI | 0.3h |  |
| 6.1-6.4 联调 | 2h |  |
| 7. 归档 | 0.1h |  |
| **合计** | **~7h** |  |

---

**版本**: 1.0.0
**关联**: [proposal.md](proposal.md) / [design.md](design.md) / [specs/spec.md](specs/auth-frontend-prod/spec.md)
