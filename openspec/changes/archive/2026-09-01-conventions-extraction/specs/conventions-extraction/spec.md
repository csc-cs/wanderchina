# Spec: conventions-extraction（编码约定能力规范）

> **Capability**: conventions-extraction  
> **Change**: conventions-extraction  
> **Version**: 1.0.0  
> **Last Updated**: 2026-09-01  
> **Related**: proposal.md / design.md / tasks.md

## Purpose

The WanderChina project maintains a set of project-level coding convention documents (`openspec/conventions/`) and a shared `BaseEntity` JPA abstract class. New business modules (trips / attractions / community) MUST read the relevant convention document before writing code, and new entities MUST extend `BaseEntity` to inherit the common fields (id / createdAt / updatedAt / deletedAt / version).

## ADDED Requirements

### Requirement: Backend Convention Document Exists

The project MUST maintain a `backend-conventions.md` document at `openspec/conventions/backend-conventions.md` describing Spring Boot 3.2 + JPA conventions.

#### Scenario: New Module Author Reads Backend Conventions

- **WHEN** an agent starts writing a new backend module (e.g. trips / attractions)
- **THEN** the agent reads `openspec/conventions/backend-conventions.md` first
- **AND** the document covers: layered package structure, Entity pattern, DTO record pattern, exception handling, response envelope (ApiResult)
- **AND** every convention references the actual code source (file:line) where the pattern was first established

#### Scenario: Convention Document Stays Current

- **WHEN** a backend module changes an established convention (e.g. new HTTP status code)
- **THEN** the corresponding rule in `backend-conventions.md` is updated to reflect the change
- **AND** the document header version is bumped

### Requirement: Frontend Convention Document Exists

The project MUST maintain a `frontend-conventions.md` document at `openspec/conventions/frontend-conventions.md` describing Next.js 14 App Router + TypeScript conventions.

#### Scenario: New Page Author Reads Frontend Conventions

- **WHEN** an agent starts writing a new frontend page or component
- **THEN** the agent reads `openspec/conventions/frontend-conventions.md` first
- **AND** the document covers: directory boundaries, `'use client'` directive, state management (React Context + httpOnly cookie + localStorage), backend API call pattern (`lib/api/*`), type source priority (`types/api.d.ts` → `types/auth.ts` → local interface)
- **AND** it explicitly states the project currently uses NO shadcn/ui / MUI / Ant Design

### Requirement: Styling Convention Document Exists

The project MUST maintain a `styling-conventions.md` document at `openspec/conventions/styling-conventions.md` describing Tailwind + design token conventions.

#### Scenario: New Component Author Reads Styling Conventions

- **WHEN** an agent styles a new component
- **THEN** the agent reads `openspec/conventions/styling-conventions.md` first
- **AND** the document covers: Tailwind brand tokens (`brand-primary` / `brand-accent` / `brand-surface` / `brand-ink` / `brand-muted`), visual patterns (soft gradient + rounded card + motion-safe animations), responsive breakpoints (mobile-first / sm / md / lg)
- **AND** it forbids hardcoded hex colors (e.g. `bg-[#4F46E5]` or `bg-indigo-600` outside tokens)
- **AND** introducing a UI component library requires opening a new OpenSpec change

### Requirement: Database Convention Document Exists

The project MUST maintain a `database-conventions.md` document at `openspec/conventions/database-conventions.md` describing JPA + Flyway conventions.

#### Scenario: New Entity Author Reads Database Conventions

- **WHEN** an agent creates a new JPA Entity
- **THEN** the agent reads `openspec/conventions/database-conventions.md` first
- **AND** the document covers: BaseEntity inheritance pattern, field naming (camelCase Java / snake_case SQL), enum encoding (`@Enumerated(STRING)`), soft delete convention, Flyway migration script naming (`V<version>__<description>.sql`)
- **AND** it mandates `@JsonIgnore` on sensitive fields as defense-in-depth

### Requirement: API Convention Document Exists

The project MUST maintain an `api-conventions.md` document at `openspec/conventions/api-conventions.md` describing response envelope + status code + trace conventions.

#### Scenario: New Endpoint Author Reads API Conventions

- **WHEN** an agent creates a new REST endpoint
- **THEN** the agent reads `openspec/conventions/api-conventions.md` first
- **AND** the document covers: ApiResult envelope (`{ code, message, data, traceId }`), 9 HTTP status code semantics (200/400/401/403/410/423/429/500), 401 byte-identical anti-enumeration invariant, `X-Trace-Id` round-trip, OpenAPI auto-generation via `npm run generate:api`
- **AND** it forbids modifying `types/api.d.ts` by hand (file is auto-generated)

### Requirement: BaseEntity Abstract Class Exists

The project MUST provide a `BaseEntity` JPA abstract class at `backend/src/main/java/com/wanderchina/common/domain/BaseEntity.java`.

#### Scenario: New Entity Extends BaseEntity

- **WHEN** an agent creates a new JPA Entity for a business module
- **THEN** the Entity declares `extends BaseEntity` and does NOT redeclare id / createdAt / updatedAt / deletedAt / version fields
- **AND** the Entity uses `BaseEntity.softDelete()` for soft-delete operations (instead of direct setter)

#### Scenario: BaseEntity Manages Timestamps Automatically

- **WHEN** a subclass entity is persisted for the first time
- **THEN** `BaseEntity.@PrePersist` populates `createdAt` and `updatedAt` with the current `Instant.now()` if null
- **AND** on subsequent updates, `BaseEntity.@PreUpdate` refreshes `updatedAt` to `Instant.now()`

#### Scenario: BaseEntity Provides Optimistic Locking

- **WHEN** two concurrent transactions try to update the same entity
- **THEN** JPA's `@Version` field in `BaseEntity` causes the second transaction to fail with `OptimisticLockException`
- **AND** callers can retry the transaction safely

#### Scenario: BaseEntity Compiles

- **WHEN** `mvn clean package -DskipTests` is run on the backend
- **THEN** the build returns BUILD SUCCESS
- **AND** `BaseEntity.java` is included in the compiled artifact (`wanderchina-backend-0.1.0-SNAPSHOT.jar`)

### Requirement: Backwards Compatibility With Existing User Entity

The conventions extraction MUST NOT modify the existing `User.java` entity.

#### Scenario: User Entity Retains Legacy Inlined Fields

- **WHEN** the conventions-extraction change is applied
- **THEN** `backend/src/main/java/com/wanderchina/auth/domain/User.java` is unchanged (still inlines id / createdAt / updatedAt / deletedAt / version + `@PrePersist`/`@PreUpdate`)
- **AND** migrating `User.java` to extend `BaseEntity` is tracked under a separate future change (`user-base-entity-migration`)

---

**版本**: 1.0.0  
**最后更新**: 2026-09-01  
**关联**: `proposal.md` / `design.md` / `tasks.md`