# Posts Backend Specification

## Purpose

The `posts-backend` capability provides the writer-side create / edit path and the public read endpoints for traveler-authored "攻略" posts in the wanderchina community. Posts are Markdown-first — the `content` field is stored as raw Markdown and rendered by the frontend; backend does not convert to HTML. A small `tags` array, an `coverImage` URL, and a `draft` ↔ `published` status round out the data model. Writers authenticate via the same `accessToken` JWT cookie issued by [`real-auth-backend`](../real-auth-backend/spec.md); public reads require no auth and return only `published` posts. `draft` posts are visible only to their author.

### 核心交付

1. **4 REST endpoints** under `/api/posts`:
   - `POST /api/posts` — create
   - `PATCH /api/posts/:id` — edit (including `draft` ↔ `published` transitions)
   - `GET /api/posts` — public list (published only, paginated)
   - `GET /api/posts/:id` — detail (public for `published`; `draft` is author-only)
2. **`Post` data model** with `title`, `content` (raw Markdown), `coverImage` URL, `tags` (string array), `status` (`draft`/`published`), plus author / city / counts to stay compatible with `HotPostItem` (`../../types/homepage.ts:1-20`).
3. **JWT cookie authentication** on `POST` / `PATCH`, reusing the JWT issuer and `JwtProvider` from [`real-auth-backend`](../real-auth-backend/spec.md).
4. **Status state machine**: `draft` ↔ `published`, transitioned via `PATCH`.
5. **`ApiResult<T>` unified envelope** on every response per [`api-conventions.md §1`](../../conventions/api-conventions.md).

### Out of Scope

- **Markdown rendering** — frontend responsibility; backend does not transform `content`.
- **Comments / up-votes / follow** — separate capabilities; spec only carries `upvoteCount` / `commentCount` as read-only numeric fields.
- **Tag management library** — v1 uses a flat `text[]` array; a relational `tags` table is a future change.
- **Image upload** — `coverImage` is a URL only; upload endpoints belong to an independent media capability.
- **Soft delete / trash / restore** — `发布、编辑、列表、详情` does not include a delete surface; add in a future change if required.
- **`POST /api/posts/:id/comments` / `:id/upvote`** — separate capabilities.

---

## Requirements

### Requirement: Post Status State Machine

The system MUST persist `status` as one of exactly two values: `draft` or `published`. The system MUST allow bidirectional transitions via `PATCH /api/posts/:id`. The system MUST reject with `HTTP 400` any request that sets `status` to a value outside `{ draft, published }` or to `null`. The state machine is reversible (`draft → published` and `published → draft` are both legal); every transition MUST be initiated by the post's author.

#### Scenario: Valid Status On Create

- **WHEN** client sends `POST /api/posts` with `status: 'draft'` and a valid JWT
- **THEN** HTTP 200 and `data.status === 'draft'`

#### Scenario: Default Status On Create Is Published

- **WHEN** client sends `POST /api/posts` with no `status` field
- **THEN** HTTP 200 and `data.status === 'published'`

#### Scenario: Invalid Status Value Rejected

- **WHEN** client sends `POST /api/posts` with `status: 'archived'`
- **THEN** HTTP 400 and `data === null`

#### Scenario: Null Status Rejected

- **WHEN** client sends `POST /api/posts` with `status: null`
- **THEN** HTTP 400

---

### Requirement: Create Published Post

The system MUST create a new post via `POST /api/posts`. `title` and `content` are required (`@NotBlank`); `coverImage`, `tags`, and `status` are optional. When `status` is omitted, the post MUST be `published`. The authenticated user's JWT `sub` claim MUST become `post.author_id`.

#### Scenario: Minimum Required Fields Create A Published Post

- **WHEN** client sends `POST /api/posts` with `{ title: "X", content: "Y" }` and a valid JWT
- **THEN** HTTP 200 and `data.status === 'published'`
- **AND** `data.author.userId` equals the JWT `sub` claim
- **AND** `data.id` is assigned by the database
- **AND** `data.createdAt` and `data.updatedAt` are within 1 second of `now`

#### Scenario: Tags Persisted On Create

- **WHEN** client sends `POST /api/posts` with `tags: ['成都', '美食']`
- **THEN** HTTP 200 and `data.tags` deep-equals `['成都', '美食']` (order preserved)

#### Scenario: Cover Image URL Persisted On Create

- **WHEN** client sends `POST /api/posts` with `coverImage: 'https://cdn.example.com/posts/1.jpg'`
- **THEN** HTTP 200 and `data.coverImage === 'https://cdn.example.com/posts/1.jpg'`

#### Scenario: Missing Required Field Rejected

- **WHEN** client sends `POST /api/posts` with `{ title: "" }`
- **THEN** HTTP 400 (Bean Validation `MethodArgumentNotValidException`) and `data === null`

---

### Requirement: Save Post As Draft

The system MUST allow creating a `draft` post via `POST /api/posts` with `status: 'draft'`. Drafts MUST NOT be returned by anonymous `GET /api/posts`; they MUST be retrievable only by the author via `GET /api/posts/:id` with a matching JWT.

#### Scenario: Draft Is Not In Public List

- **WHEN** author creates a `draft` post and an anonymous client calls `GET /api/posts`
- **THEN** HTTP 200 and the draft does not appear in `items`
- **AND** no item in `items` has `status === 'draft'`

---

### Requirement: Edit Post Fields

The system MUST support partial updates via `PATCH /api/posts/:id`. Each of `title`, `content`, `coverImage`, `tags`, `status` is independently optional. Fields omitted from the body MUST remain unchanged. Only the post's author may edit; other authenticated users receive HTTP 403; missing JWT receives HTTP 401 (anti-enumeration envelope).

#### Scenario: Author Updates Title Only

- **WHEN** author sends `PATCH /api/posts/:id` with `{ title: "New" }`
- **THEN** HTTP 200 and `data.title === 'New'`
- **AND** `data.content` is unchanged from its prior value

#### Scenario: Author Updates Markdown Content

- **WHEN** author sends `PATCH /api/posts/:id` with `{ content: "## Day 2\\n..." }`
- **THEN** HTTP 200 and `data.content` equals the raw Markdown submitted (JSON-escape-aware)
- **AND** the backend stores and returns the original Markdown verbatim (no HTML conversion)

#### Scenario: Non-Author Edit Rejected

- **WHEN** a different authenticated user (JWT `sub !== post.author_id`) sends `PATCH /api/posts/:id`
- **THEN** HTTP 403 and `data === null`

#### Scenario: Unauthenticated Edit Rejected

- **WHEN** client sends `PATCH /api/posts/:id` without `accessToken` cookie
- **THEN** HTTP 401 and the body is byte-equal to `ApiResult.unauthorized(traceId)` per [`api-conventions.md §3`](../../conventions/api-conventions.md)

#### Scenario: Edit Non-existent Post

- **WHEN** author sends `PATCH /api/posts/99999999` for a post they do not own
- **THEN** HTTP 404

---

### Requirement: Publish Draft Via PATCH

The system MUST transition a `draft` post to `published` when its author sends `PATCH /api/posts/:id` with `status: 'published'`. After the transition, the post MUST appear in `GET /api/posts` for anonymous clients.

#### Scenario: Draft Becomes Public After Patch

- **WHEN** author sends `PATCH /api/posts/:id` with `{ status: 'published' }` on a `draft` post
- **THEN** HTTP 200 and `data.status === 'published'`
- **AND** `GET /api/posts` (anonymous) returns the post within 1 second

---

### Requirement: Unpublish Via PATCH

The system MUST transition a `published` post back to `draft` when its author sends `PATCH /api/posts/:id` with `status: 'draft'`. The post MUST immediately disappear from anonymous `GET /api/posts` and become visible only to the author.

#### Scenario: Published Post Becomes Author-Only

- **WHEN** author sends `PATCH /api/posts/:id` with `{ status: 'draft' }` on a `published` post
- **THEN** HTTP 200 and `data.status === 'draft'`
- **AND** anonymous `GET /api/posts` does not return the post
- **AND** `GET /api/posts/:id` returns 401 to anonymous clients

---

### Requirement: Public Post List

The system MUST expose `GET /api/posts` as a public endpoint returning only `status='published'` posts, ordered by `createdAt DESC`. The response MUST follow the medium-data-size pagination envelope `{ items: PostVO[], total: number, page: number, pageSize: number }` per [`api-conventions.md §5`](../../conventions/api-conventions.md). Default `page=1`, `pageSize=20`.

#### Scenario: Anonymous Public List

- **WHEN** anonymous client sends `GET /api/posts?page=1&pageSize=20`
- **THEN** HTTP 200
- **AND** every `items[i].status === 'published'`
- **AND** no draft posts appear in `items`

#### Scenario: Pagination Defaults

- **WHEN** client sends `GET /api/posts` with no query parameters
- **THEN** `page === 1` and `pageSize === 20`

#### Scenario: Empty Result

- **WHEN** no posts exist
- **THEN** HTTP 200 and `items` is `[]`, `total === 0`

#### Scenario: Invalid Pagination Rejected

- **WHEN** client sends `GET /api/posts?page=0` or `?pageSize=999`
- **THEN** HTTP 400

---

### Requirement: Public Post Detail

The system MUST expose `GET /api/posts/:id` so any client can read a post when `status === 'published'`.

#### Scenario: Anonymous Reads Published

- **WHEN** anonymous client sends `GET /api/posts/:id` for a `published` post
- **THEN** HTTP 200 and `data` is the full `PostVO`

#### Scenario: Non-existent Post

- **WHEN** client sends `GET /api/posts/:id` for an id that does not exist
- **THEN** HTTP 404

---

### Requirement: Author-Only Draft Visibility

The system MUST restrict `GET /api/posts/:id` for `status='draft'` posts to the post's author. Any other request — anonymous OR JWT-authenticated non-author — MUST receive HTTP 401 with the byte-identical anti-enumeration envelope `{ code: 401, message: "Unauthorized", data: null, traceId: <varies> }` per [`api-conventions.md §3`](../../conventions/api-conventions.md).

#### Scenario: Anonymous Reads Draft Rejected

- **WHEN** anonymous client sends `GET /api/posts/:id` for a `draft` post
- **THEN** HTTP 401 and the body byte-equals the anti-enumeration envelope

#### Scenario: Different User Reads Draft Rejected

- **WHEN** a JWT-authenticated user whose `sub !== post.author_id` sends `GET /api/posts/:id` for a `draft` post
- **THEN** HTTP 401 (same byte-identical envelope)

#### Scenario: Author Reads Own Draft

- **WHEN** the post's author (JWT `sub === post.author_id`) sends `GET /api/posts/:id` for their own `draft`
- **THEN** HTTP 200 and `data.status === 'draft'`

---

### Requirement: Posts Endpoint Security — JWT Cookie

The system MUST require a valid `accessToken` cookie for every `POST` and `PATCH /api/posts/:id` request, reusing the JWT issuer, `JwtProvider`, and `JWT_SECRET` from [`real-auth-backend`](../real-auth-backend/spec.md) (`### Requirement: Security — JWT + Cookie + Password Hashing`):

- HS256, 15-minute TTL (`exp - iat === 900`)
- Claims: `sub` (user id), `email`, `status`, `iat`, `exp`, `traceId`
- Cookie: `accessToken=<jwt>; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=900`
- Clock skew tolerance: ±30 seconds

Reads (`GET /api/posts` and `GET /api/posts/:id` on `status='published'`) MUST be anonymous.

#### Scenario: Create Without JWT Rejected

- **WHEN** client sends `POST /api/posts` without `accessToken` cookie
- **THEN** HTTP 401 and `data === null` (anti-enumeration envelope)

#### Scenario: PATCH Without JWT Rejected

- **WHEN** client sends `PATCH /api/posts/:id` without `accessToken` cookie
- **THEN** HTTP 401 and `data === null` (anti-enumeration envelope)

#### Scenario: Expired JWT Rejected

- **WHEN** client sends `POST /api/posts` with an `accessToken` whose `exp` is more than 30 seconds in the past
- **THEN** HTTP 401 (anti-enumeration envelope)

#### Scenario: Tampered JWT Rejected

- **WHEN** client sends `POST /api/posts` with an `accessToken` signature not produced by `JWT_SECRET`
- **THEN** HTTP 401

#### Scenario: Public Read Anonymous

- **WHEN** client sends `GET /api/posts` without any cookie
- **THEN** HTTP 200 (no auth required)

#### Scenario: Clock Skew Tolerance

- **WHEN** client sends `POST /api/posts` with an `accessToken` whose `exp` is 10 seconds in the past
- **THEN** HTTP 401 (10s > 30s? No — 10s ≤ 30s tolerance; HTTP 200)

> **Note**: per spec definition, the 30-second tolerance means a token whose `exp` is in the past by ≤30 seconds is still valid. The WHEN clause is reframed accordingly.

---

### Requirement: ApiResult Unified Response Envelope

Every posts endpoint MUST respond with [`ApiResult<T>`](../../backend/src/main/java/com/wanderchina/auth/dto/ApiResult.java) `{ code, message, data, traceId }` per [`api-conventions.md §1`](../../conventions/api-conventions.md). Success MUST return `data` containing the relevant `PostVO` (or pagination envelope). Errors MUST return `data: null`.

#### Scenario: Success Envelope

- **WHEN** any posts endpoint succeeds
- **THEN** body is `{ code: 200, message: "OK", data: <payload>, traceId: <uuid> }`
- **AND** `code` equals HTTP status

#### Scenario: Validation Error Envelope

- **WHEN** any posts endpoint fails Bean Validation
- **THEN** body is `{ code: 400, message: "<field-level reason>", data: null, traceId: <uuid> }`

#### Scenario: Unauthorized Anti-Enumeration Envelope

- **WHEN** any posts endpoint returns 401
- **THEN** body byte-equals `{ code: 401, message: "Unauthorized", data: null, traceId: <varies> }` (only `traceId` may vary)

---

### Requirement: Rate Limiting — Posts Write

The system MUST enforce a per-`user_id` rate limit of **10 write requests per minute** combined across `POST /api/posts` and `PATCH /api/posts/:id`. Exceeding the bucket MUST return HTTP 429 with a `Retry-After` header (seconds until window reset) per [`api-conventions.md §2`](../../conventions/api-conventions.md).

#### Scenario: Writes Within Limit

- **WHEN** authenticated user issues 10 write requests (any mix of POST / PATCH) in 60 seconds
- **THEN** all return HTTP 200 / 4xx (validation errors do not count toward the bucket; only well-formed write requests do)

#### Scenario: Exceeding Limit Rejected

- **WHEN** authenticated user issues the 11th write request inside the 60-second window
- **THEN** HTTP 429 with `Retry-After: <seconds-until-window-reset>` header
- **AND** body is `{ code: 429, message: "Too Many Requests", data: null, traceId: <uuid> }`

#### Scenario: Rate Limit Is Per-User

- **WHEN** user A hits the limit and user B issues a write request
- **THEN** user B's request succeeds (separate bucket keyed by JWT `sub`)

---

**版本**: 1.0.0  
**最后更新**: 2026-09-01  
**关联**: [`proposal.md`](../../changes/2026-09-01-posts-backend/proposal.md) / [`design.md`](../../changes/2026-09-01-posts-backend/design.md) / [`tasks.md`](../../changes/2026-09-01-posts-backend/tasks.md) / [`real-auth-backend/spec.md`](../real-auth-backend/spec.md) / [`api-conventions.md`](../../conventions/api-conventions.md)
