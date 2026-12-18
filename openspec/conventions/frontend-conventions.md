# Frontend Conventions（Next.js 14 App Router + TypeScript）

> **状态**：v0.1.0 · 2026-09-01 · 来源：homepage + auth 页面（已落地）  
> **适用**：所有新建前端模块。agent 写新页面/组件前必读。

---

## 1. 目录边界

| 目录 | 内容 | 规则 |
|---|---|---|
| `app/` | Next.js App Router 入口（**仅路由 + page.tsx**） | 每个 page.tsx 通常只 < 30 行，组装组件；复杂逻辑放 `components/` 或 `lib/hooks/` |
| `app/<route>/page.tsx` | 路由页面 | 默认 server component；需交互则文件首行加 `'use client'` |
| `components/auth/` | auth 模块组件 | `AuthPageShell`、`AuthInput`、`AuthSubmitButton`、`AuthStepIndicator`、`SocialProofLine`、`AuthErrorBanner`、`AuthProvider`、`PageSkeleton` |
| `components/common/` | 跨模块通用组件 | — |
| `components/homepage/` | 首页专用组件 | `Hero`、`FeatureNav`、`CityQuickEntry`、`AiEntry`、`HotPosts`、`HotSpots`、`HomeShellClient` |
| `components/layout/` | 布局组件 | `Header`、`Footer` |
| `lib/api/` | 后端调用封装 | `auth.ts`、`homepage.ts`——**所有 fetch 走这里** |
| `lib/data/` | 静态/常量/类型数据 | `mock.ts`、`explore.ts`、`auth.ts`、`cities.ts` 等 |
| `lib/hooks/` | 自定义 React hooks | `useSubmitting.ts` 等 |
| `lib/utils/` | 工具函数 | `format.ts`、`time.ts` |
| `config/` | 跨模块静态配置 | `cities.ts`、`city.ts`、`auth.ts`、`explore.ts`、`homepage.ts` |
| `types/` | 全局类型 | `auth.ts`（手写）+ `api.d.ts`（**openapi-typescript 自动生成，git tracked**） |

---

## 2. 'use client' 边界

- **默认 server component**（不写 `'use client'`）
- 需要 `useState` / `useEffect` / `useContext` / `onClick` 等**才**加 `'use client'`
- 容器组件（如 `HomeShellClient.tsx`）分离：page.tsx（server）+ HomeShellClient.tsx（client）

---

## 3. 状态管理

**当前不用 Redux / Zustand / Jotai**。仅用：

- **`React Context`**：跨组件全局状态（参考 `components/auth/AuthProvider.tsx`）
- **`localStorage`**：轻量缓存（`USER_CACHE_KEY = 'wanderchina.auth.user'`，仅缓存 `UserVO`，**不缓存 JWT**）
- **httpOnly cookie**：由后端 `Set-Cookie` 写入，JS 不可读（防 XSS）
- **React Query**（`@tanstack/react-query`）：**已装但当前未使用**——未来 server-state 需求引入

新模块状态先考虑 Context + localStorage；如需 server-state（自动重取/缓存失效）才引入 React Query。

---

## 4. 后端调用模式

**所有 fetch 走 [`lib/api/`](../../lib/api/)**，组件不直接 fetch。

```typescript
// lib/api/<module>.ts 模式：
export async function <verb><Entity>(payload: <Request>): Promise<<Response>> {
  const res = await fetch('/api/<endpoint>', {
    method: 'POST',
    credentials: 'include',          // 携带 cookie
    headers: {
      'Content-Type': 'application/json',
      'X-Trace-Id': crypto.randomUUID(), // 透传到后端 MDC
    },
    body: JSON.stringify(payload),
  });
  // 解析 ApiResult envelope：{ code, message, data, traceId }
  const envelope = await res.json();
  if (envelope.code !== 200) throw new ApiError(envelope);
  return envelope.data;
}
```

**禁止**组件直接调 `fetch('/api/...')`。

---

## 5. 组件结构约定

- **组件文件**：`PascalCase.tsx`
- **每个组件一个文件**，不堆叠多组件
- 默认 export 组件，命名 export 类型/常量
- props 类型用 `interface <Name>Props`（不用 `type`）
- 长 props 列表用 `interface`，短 props 内联

---

## 6. 类型来源优先级

1. `types/api.d.ts`（自动生成，**类型权威**）
2. `types/auth.ts`（手写，与生成类型并存，逐步迁移）
3. 组件内 `interface`（props 局部类型）

新 DTO 字段加完后跑 `npm run generate:api` 刷新 `types/api.d.ts`，**不**手改该文件。

---

## 7. 命名

- 组件：`PascalCase`
- Hooks：`use<Name>.ts`
- API 调用：`<verb><Entity>`（`meUser`、`register`、`verifyEmail`）
- 常量：`SCREAMING_SNAKE_CASE`
- 类型：`PascalCase`