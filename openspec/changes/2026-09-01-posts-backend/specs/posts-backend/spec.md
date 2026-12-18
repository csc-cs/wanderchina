# Spec: posts-backend（帖子后端）

> **Capability**: posts-backend  
> **Change**: 2026-09-01-posts-backend  
> **Version**: 1.0.0 (Draft)  
> **Last Updated**: 2026-09-01  
> **Related**: [proposal.md](../../proposal.md) / [design.md](../../design.md) / [tasks.md](../../tasks.md) / [canonical spec](../../../../specs/posts-backend/spec.md)

---

## ADDED Requirements

本次 change 新增以下 Requirements，完整文本与 canonical 一致；本文件为 change 归档视图。

### Requirement: Post Status State Machine

The system MUST persist `status` as one of exactly two values: `draft` or `published`. Bidirectional transitions via `PATCH /api/posts/:id` are allowed; all transitions MUST be initiated by the post's author. Invalid values (`null` / outside `{ draft, published }`) MUST be rejected with HTTP 400.

#### Scenario: Valid Status On Create
- **WHEN** client sends `POST /api/posts` with `status: 'draft'` and a valid JWT
- **THEN** HTTP 200 and `data.status === 'draft'`

#### Scenario: Default Status On Create Is Published
- **WHEN** client sends `POST /api/posts` with no `status` field
- **THEN** HTTP 200 and `data.status === 'published'`

#### Scenario: Invalid Status Value Rejected
- **WHEN** client sends `POST /api/posts` with `status: 'archived'`
- **THEN** HTTP 400 and `data === null`

### Requirement: Create Published Post

`POST /api/posts` MUST create posts with `title` + `content` required; `coverImage` / `tags` / `status` optional. JWT `sub` becomes `author_id`.

#### Scenario: Minimum Required Fields Create A Published Post
- **WHEN** client sends `POST /api/posts` with `{ title, content }` and a valid JWT
- **THEN** HTTP 200; `data.status === 'published'`; `data.author.userId === JWT.sub`; `data.id` assigned; `createdAt` & `updatedAt` near `now`

#### Scenario: Missing Required Field Rejected
- **WHEN** client sends `POST /api/posts` with `{ title: "" }`
- **THEN** HTTP 400 and `data === null`

### Requirement: Save Post As Draft

`POST /api/posts` with `status: 'draft'` MUST create a draft invisible to anonymous list reads; only the author can read it via `GET /api/posts/:id`.

#### Scenario: Draft Is Not In Public List
- **WHEN** author creates a draft and anonymous calls `GET /api/posts`
- **THEN** HTTP 200 and no item in `items` has `status === 'draft'`

### Requirement: Edit Post Fields

`PATCH /api/posts/:id` MUST support partial updates (5 fields independently optional); fields omitted remain unchanged. Only the author may edit.

#### Scenario: Author Updates Title Only
- **WHEN** author sends `PATCH /api/posts/:id` with `{ title: "New" }`
- **THEN** HTTP 200; `data.title === 'New'`; `data.content` unchanged

#### Scenario: Non-Author Edit Rejected
- **WHEN** another JWT user sends `PATCH /api/posts/:id`
- **THEN** HTTP 403 and `data === null`

#### Scenario: Unauthenticated Edit Rejected
- **WHEN** client sends `PATCH /api/posts/:id` without `accessToken` cookie
- **THEN** HTTP 401 (anti-enumeration envelope)

### Requirement: Publish Draft Via PATCH

The system MUST transition a `draft` post to `published` when its author sends `PATCH /api/posts/:id` with `status: 'published'`. After the transition, the post MUST appear in `GET /api/posts` for anonymous clients.

#### Scenario: Draft Becomes Public After Patch
- **WHEN** author sends `PATCH /api/posts/:id` with `{ status: 'published' }` on a draft
- **THEN** HTTP 200; `data.status === 'published'`; anonymous `GET /api/posts` returns it

### Requirement: Unpublish Via PATCH

The system MUST transition a `published` post back to `draft` when its author sends `PATCH /api/posts/:id` with `status: 'draft'`. The post MUST immediately disappear from anonymous `GET /api/posts` and become visible only to the author.

#### Scenario: Published Post Becomes Author-Only
- **WHEN** author sends `PATCH /api/posts/:id` with `{ status: 'draft' }` on a published post
- **THEN** HTTP 200; `data.status === 'draft'`; anonymous list and detail hide the post

### Requirement: Public Post List

`GET /api/posts` MUST be anonymous, returning only `status='published'`, ordered by `createdAt DESC`, with envelope `{ items, total, page, pageSize }`. Defaults: `page=1`, `pageSize=20`.

#### Scenario: Public List Returns Published Only
- **WHEN** anonymous calls `GET /api/posts?page=1&pageSize=20`
- **THEN** HTTP 200; every `items[i].status === 'published'`

#### Scenario: Pagination Defaults
- **WHEN** client calls `GET /api/posts` with no params
- **THEN** `page === 1`; `pageSize === 20`

#### Scenario: Invalid Pagination Rejected
- **WHEN** client calls `GET /api/posts?page=0` or `?pageSize=999`
- **THEN** HTTP 400

### Requirement: Public Post Detail

The system MUST expose `GET /api/posts/:id` as a public endpoint for `status='published'` posts so any client can read them.

#### Scenario: Anonymous Reads Published
- **WHEN** anonymous calls `GET /api/posts/:id` for a published post
- **THEN** HTTP 200 and `data` is the full `PostVO`

### Requirement: Author-Only Draft Visibility

The system MUST restrict `GET /api/posts/:id` for `status='draft'` posts to the post's author. Any other request — anonymous OR JWT-authenticated non-author — MUST receive HTTP 401 with the byte-identical anti-enumeration envelope.

#### Scenario: Anonymous Reads Draft Rejected
- **WHEN** anonymous calls `GET /api/posts/:id` for a draft
- **THEN** HTTP 401 (anti-enumeration envelope)

#### Scenario: Different User Reads Draft Rejected
- **WHEN** a JWT user whose `sub !== post.author_id` calls `GET /api/posts/:id` for a draft
- **THEN** HTTP 401 (same envelope)

#### Scenario: Author Reads Own Draft
- **WHEN** the author (JWT `sub === post.author_id`) calls `GET /api/posts/:id` for their own draft
- **THEN** HTTP 200; `data.status === 'draft'`

### Requirement: Posts Endpoint Security — JWT Cookie

`POST` / `PATCH /:id` MUST require valid `accessToken` cookie (HS256 / 15-min TTL, reused from `real-auth-backend`). Reads are anonymous. ±30s clock skew.

#### Scenario: Create Without JWT Rejected
- **WHEN** client sends `POST /api/posts` without `accessToken` cookie
- **THEN** HTTP 401 (anti-enumeration envelope)

#### Scenario: Expired JWT Rejected
- **WHEN** client sends `POST /api/posts` with `accessToken` whose `exp` is more than 30s in the past
- **THEN** HTTP 401

#### Scenario: Public Read Anonymous
- **WHEN** client sends `GET /api/posts` without any cookie
- **THEN** HTTP 200 (no auth required)

### Requirement: ApiResult Unified Response Envelope

Every posts endpoint MUST respond with `ApiResult<T>` `{ code, message, data, traceId }`. Errors return `data: null`.

#### Scenario: Success Envelope
- **WHEN** any posts endpoint succeeds
- **THEN** body is `{ code: 200, message: "OK", data: <payload>, traceId: <uuid> }`

#### Scenario: Unauthorized Anti-Enumeration Envelope
- **WHEN** any posts endpoint returns 401
- **THEN** body byte-equals `{ code: 401, message: "Unauthorized", data: null, traceId: <varies> }`

### Requirement: Rate Limiting — Posts Write

`POST` + `PATCH /:id` MUST be rate-limited per `user_id`: 10 writes / 60s; excess returns 429 with `Retry-After`.

#### Scenario: Writes Within Limit
- **WHEN** authenticated user issues 10 writes in 60s
- **THEN** all return 200 / 4xx

#### Scenario: Exceeding Limit Rejected
- **WHEN** authenticated user issues the 11th write in 60s
- **THEN** HTTP 429 with `Retry-After: <seconds>` header

---

## MODIFIED Requirements

无（`real-auth-backend` 的 `JwtTokenProvider` 接口零修改，仅在 posts 模块**复用**签发好的 `accessToken` cookie；`api-conventions.md` / `backend-conventions.md` 零修改）
