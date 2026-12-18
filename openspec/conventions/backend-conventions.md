# Backend Conventions（Spring Boot 3.2 + JPA）

> **状态**：v0.1.0 · 2026-09-01 · 来源：auth 模块（已落地）  
> **适用**：所有新建业务模块（行程、景点、社区等）。agent 写新模块前必读。

---

## 1. 分层与目录

每个业务模块（`com.wanderchina.<module>`）按以下包结构组织，**auth 模块是参考实现**：

| 包 | 职责 | 示例 |
|---|---|---|
| `bootstrap` | 启动时初始化（CommandLineRunner、数据 seed） | `auth/bootstrap/` |
| `config` | `@Configuration` bean（OpenAPI、Async、Jackson、Security） | `auth/config/OpenApiConfig.java` |
| `controller` | **已废弃**——用 `web` 包替代（历史命名） | — |
| `domain` | JPA Entity + Repository + 枚举（`UserStatus`） | `auth/domain/User.java` |
| `dto` | 请求/响应 record（`ApiResult`、`RegisterRequest`、`UserVO`） | `auth/dto/ApiResult.java` |
| `exception` | 自定义异常 + `GlobalExceptionHandler` | `auth/exception/GlobalExceptionHandler.java` |
| `observability` | 日志/指标/追踪相关 | `auth/observability/` |
| `repository` | **备用**——当前与 `domain` 合并（仓库接口与 Entity 同包） | — |
| `security` | Spring Security 配置、JWT Provider、Cookie Filter | `auth/security/` |
| `service` | 业务逻辑（包私有 mutator + 公开业务方法） | `auth/service/` |
| `validation` | 自定义 Bean Validation 注解 | `auth/validation/` |
| `web` | `@RestController`（替代 `controller` 包） | `auth/web/AuthController.java` |

**约定**：
- 新模块**用 `web` 包**放 controller，不要新建 `controller` 包
- Repository 接口**与 Entity 同包**（`domain/`），不单独放 `repository/`

---

## 2. Entity 模式

参考 [`User.java`](../../backend/src/main/java/com/wanderchina/auth/domain/User.java)。

- Java `class`（**非 record**，因为 JPA 需要可变 + 无参构造）
- 主键：`@Id` + `@GeneratedValue(strategy = GenerationType.IDENTITY)` + `Long id`
- 公共字段（`createdAt` / `updatedAt` / `deletedAt` / `@Version`）→ **继承 [`BaseEntity`](../../backend/src/main/java/com/wanderchina/common/domain/BaseEntity.java)**（详见 `database-conventions.md`）
- 敏感字段加 `@JsonIgnore`（防御 — Jackson MixIn 之外的双保险）
- 字段命名用 `snake_case`（`password_hash`、`email_verified_at`），对齐 Flyway SQL

**包私有 mutator 模式**：

```java
// 公开业务方法（状态机）
public void activate() {
    if (this.status != UserStatus.email_unverified && ...) throw new IllegalStateException(...);
    ...
}

// 直接 setter 仅供 JPA / repository 内部使用（业务层不应调）
public void setStatus(UserStatus status) { this.status = status; }
```

业务方法的包私有化让 `Service` 层成为唯一合法的状态转换入口。

---

## 3. DTO 模式

- **Java `record`**（不可变 + 自动 equals/hashCode/toString）
- Bean Validation 注解：`@NotBlank` / `@Email` / `@Size(min, max)` / `@Pattern`
- JavaDoc 写字段语义（springdoc 自动读取作为 OpenAPI description）
- **不加 `@Schema` 注解**（与 JavaDoc 重复，YAGNI）
- 请求 DTO 后缀：`Request`；响应 DTO 后缀：`VO`（不带 `Response`）

---

## 4. 异常处理

所有业务异常继承一个基类（`UnauthorizedException`、`VerificationCodeExpiredException` 等），由 `GlobalExceptionHandler` 统一映射。

| HTTP | 场景 | 业务异常 |
|---|---|---|
| 400 | Bean Validation 失败 | `MethodArgumentNotValidException`（Spring 抛） |
| 401 | 鉴权失败（3 种失败模式 byte-identical）| `UnauthorizedException` |
| 403 | 邮箱未验证 | `EmailNotVerifiedException` |
| 410 | 验证码过期 | `VerificationCodeExpiredException` |
| 423 | 账号锁定 | `AccountLockedException`（带 `Retry-After` header） |
| 429 | 速率限制 | `RateLimitedException`（带 `Retry-After` header） |
| 500 | 兜底 | `Exception`（catch-all，body 仅 `"Internal server error"`） |

**新增业务模块**：照此表添加新异常类 + 在 `GlobalExceptionHandler` 加 `@ExceptionHandler` 方法。

---

## 5. 响应格式

**所有** controller 返回 `ResponseEntity<ApiResult<T>>` —— 见 [`ApiResult.java`](../../backend/src/main/java/com/wanderchina/auth/dto/ApiResult.java)。

- 成功：`ApiResult.ok(data, traceId)` → `code=200, message="OK"`
- 错误：`ApiResult.error(code, message, traceId)` → `data=null`
- 401 防枚举：`ApiResult.unauthorized(traceId)` → 3 种失败模式 byte-identical

`traceId` 从 MDC 读（`TraceIdFilter` 写入），缺失则 fallback 为新 UUID。

---

## 6. 命名

- 包：`com.wanderchina.<module>.<layer>`（小写、单数）
- 类：`PascalCase`，Entity 后缀省略（`User` 而非 `UserEntity`）
- 字段：`camelCase` Java / `snake_case` SQL
- 测试：`<Class>Test.java`（JUnit 5，**单文件**——`build-jar.bat` 用 `-DskipTests` 跳）