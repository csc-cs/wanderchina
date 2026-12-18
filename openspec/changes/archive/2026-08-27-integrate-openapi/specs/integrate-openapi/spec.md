# Spec: integrate-openapi（OpenAPI 集成能力规范）

> **Capability**: integrate-openapi  
> **Change**: integrate-openapi  
> **Version**: 1.0.0  
> **Last Updated**: 2026-08-27  
> **Related**: proposal.md / design.md / tasks.md

## Purpose

The WanderChina backend exposes its API contract as a live OpenAPI 3 specification, and the frontend has a generated TypeScript type file (`types/api.d.ts`) that mirrors this specification. The spec is auto-derived from `@RestController` + DTO + Bean Validation annotations, so it cannot drift from the code. The frontend uses the generated types as a reference; existing `lib/api/*` call sites are not migrated in this change.

## ADDED Requirements

### Requirement: OpenAPI Specification Exposed

The backend MUST expose a machine-readable OpenAPI 3 specification for all 4 auth endpoints.

#### Scenario: Developer Fetches OpenAPI JSON

- **WHEN** developer sends `GET /v3/api-docs` (or `/v3/api-docs.yaml` for YAML form)
- **THEN** the response is HTTP 200 with `Content-Type: application/json` (or `application/yaml`)
- **AND** the body is a valid OpenAPI 3.0+ document
- **AND** `info.title` is `"WanderChina Auth API"`
- **AND** `info.version` matches the backend `pom.xml` version (`0.1.0-SNAPSHOT` mapped to `0.1.0`)
- **AND** `paths` contains exactly 4 keys: `/api/auth/register`, `/api/auth/verify-email`, `/api/auth/login`, `/api/auth/me`

#### Scenario: Developer Opens Swagger UI

- **WHEN** developer navigates to `http://localhost:8080/swagger-ui/index.html`
- **THEN** the page renders an interactive Swagger UI (webjars `swagger-ui` 5.x)
- **AND** the 4 endpoints are listed under a single `Auth` tag
- **AND** each endpoint has a `Try it out` button and a `Schema` section for request/response models

#### Scenario: Unauthorized Access Is Permitted

- **WHEN** an unauthenticated client requests `/v3/api-docs` or `/swagger-ui/**`
- **THEN** the response is HTTP 200 (no auth required, matching the existing `permitAll` policy)

### Requirement: DTO Schemas Auto-Derived

The OpenAPI document MUST include schemas for all DTOs used in request/response bodies, auto-derived from Java records and Bean Validation annotations.

#### Scenario: Register Request Schema

- **WHEN** the spec is fetched
- **THEN** the schema for `RegisterRequest` exists under `components.schemas`
- **AND** the `email` field has format `email` and maxLength `255` (from `@Email` + `@Size(max=255)`)
- **AND** the `password` field has minLength `8` and maxLength `64` (from `@Size(min=8, max=64)`)

#### Scenario: Verify Email Request Schema

- **WHEN** the spec is fetched
- **THEN** the schema for `VerifyEmailRequest` exists
- **AND** the `verificationCode` field has minLength `6`, maxLength `6`, and pattern `"\\d{6}"` (from `@Size` + `@Pattern`)

#### Scenario: User VO Schema

- **WHEN** the spec is fetched
- **THEN** the schema for `UserVO` exists
- **AND** it includes 6 fields: `id` (integer), `username` (string, nullable), `email` (string, format email), `status` (enum: active/locked/deleted/email_unverified), `createdAt` (string, format date-time), `updatedAt` (string, format date-time)

#### Scenario: ApiResult Envelope Schema

- **WHEN** the spec is fetched
- **THEN** the schema for `ApiResult` exists with 4 fields: `code` (integer), `message` (string), `data` (object, nullable), `traceId` (string)
- **AND** the `data` field is nullable (from `@JsonInclude(JsonInclude.Include.ALWAYS)`)

### Requirement: Frontend Type Generation

The frontend MUST have a generated TypeScript declaration file at `types/api.d.ts` that mirrors the backend OpenAPI specification.

#### Scenario: Developer Runs Generation Script

- **WHEN** the backend is running and developer runs `npm run generate:api`
- **THEN** `openapi-typescript` fetches `http://localhost:8080/v3/api-docs`
- **AND** writes a `types/api.d.ts` file containing all paths and components
- **AND** the file is committed to git (not gitignored)

#### Scenario: Generated Types Cover All DTOs

- **WHEN** `types/api.d.ts` is inspected
- **THEN** it contains `components.schemas` entries for: `ApiResult`, `AuthData`, `UserVO`, `RegisterRequest`, `VerifyEmailRequest`, `LoginRequest`, `UserStatus`
- **AND** it contains `paths` entries for all 4 endpoints with correct method/path mapping

#### Scenario: Backwards Compatibility With Hand-Written Types

- **WHEN** developer uses existing `types/auth.ts` types (e.g. `UserVO` from `import type { UserVO } from '@/types/auth'`)
- **THEN** the import still works (file unchanged)
- **AND** `lib/api/auth.ts` still uses hand-written types without TypeScript errors
- **AND** the runtime behavior of `register`, `login`, `verifyEmail`, `me` is unchanged (cookie auth, traceId header, 401 byte-identical)

### Requirement: Error Responses Modeled

The OpenAPI document MUST document the 6 status code semantics from `GlobalExceptionHandler`.

#### Scenario: 401 Anti-Enumeration Response

- **WHEN** the spec is fetched
- **THEN** the 401 response schema is identical in shape to the 200 response (envelope with `data: null`)
- **AND** only `code` (401) and `message` (`"Unauthorized"`) differ from the success case

#### Scenario: Rate Limited Response

- **WHEN** the spec is fetched
- **THEN** the 423 and 429 responses include a `Retry-After` header (integer, seconds)
- **AND** the response body uses the standard `ApiResult` envelope

### Requirement: No Prod Profile Exposure (Out of Scope, Documented for Future)

The Swagger UI MUST NOT be exposed in the production profile (deferred to a follow-up change).

#### Scenario: Production Profile Hides Swagger UI

- **WHEN** the backend runs with `SPRING_PROFILES_ACTIVE=prod`
- **THEN** `/swagger-ui/index.html` returns 404 or non-200 (deferred; currently open in all profiles)
- **NOTE**: This scenario is **not yet enforced**. Tracked under a follow-up change `swagger-ui-prod-hardening`.

---

**版本**: 1.0.0  
**最后更新**: 2026-08-27  
**关联**: `proposal.md` / `design.md` / `tasks.md` / 已归档 `real-auth-backend/specs/real-auth-backend/spec.md`（4 端点契约源）