# Database Conventions（JPA + Flyway）

> **状态**：v0.1.0 · 2026-09-01 · 来源：auth 模块（已落地）  
> **适用**：所有新建业务模块的 Entity + Flyway 迁移脚本。

---

## 1. BaseEntity 抽象类

新 Entity **必须**继承 [`BaseEntity`](../../backend/src/main/java/com/wanderchina/common/domain/BaseEntity.java)：

```java
package com.wanderchina.<module>.domain;

import com.wanderchina.common.domain.BaseEntity;
import jakarta.persistence.*;

@Entity
@Table(name = "<snake_case_table>")
public class <Entity> extends BaseEntity {
    // 业务字段...
    // 不再重复声明 id / createdAt / updatedAt / deletedAt / version
}
```

`BaseEntity` 已包含：
- `Long id`（`@GeneratedValue(IDENTITY)`，与现有 User 一致）
- `Instant createdAt` / `Instant updatedAt`（`@PrePersist` / `@PreUpdate` 自动维护）
- `Instant deletedAt`（软删除标记）
- `Long version`（`@Version` 乐观锁）
- `softDelete()` / `isDeleted()` 公共方法

**当前未迁移**：现有 `User.java` 仍是内联字段（未继承 `BaseEntity`）；后续单独 change 处理。

---

## 2. Entity 字段约定

- Java 字段 `camelCase`；SQL 列 `snake_case`（`@Column(name = "...")` 标注）
- 字符串字段默认 `@Column(nullable = false, length = <N>)`；可选字段不加 `nullable`
- 枚举：`@Enumerated(EnumType.STRING)` + `@Column(length = 32)`
- 金额：`BigDecimal` + `@Column(precision = 19, scale = 4)`（金融场景）
- 时间：`Instant`（不要 `LocalDateTime`——后端 UTC 序列化无需时区转换）
- 关联：`@ManyToOne(fetch = FetchType.LAZY)` + 显式 `@JoinColumn`

**敏感字段加 `@JsonIgnore`**（双保险——Jackson MixIn 是主防御）：

```java
@JsonIgnore
@Column(name = "password_hash", nullable = false, length = 255)
private String passwordHash;
```

---

## 3. 状态机模式

业务 Entity 用包私有 mutator + 公开业务方法（参考 `User.java:158-230`）：

```java
public void activate() {
    if (this.status != Status.PENDING) throw new IllegalStateException(...);
    this.status = Status.ACTIVE;
}

// setter 仅供 JPA / repository 内部用
public void setStatus(Status status) { this.status = status; }
```

业务状态转换由 `Service` 层**唯一**触发；直接 setter 不暴露给业务代码。

---

## 4. 软删除查询

```java
// Repository 自定义查询——过滤已删除
@Query("SELECT e FROM <Entity> e WHERE e.deletedAt IS NULL")
List<<Entity>> findAllActive();
```

**禁止**在 Service 层 `if (entity.isDeleted())` 过滤——查询层一次性过滤。

---

## 5. Flyway 迁移脚本

- 路径：`backend/src/main/resources/db/migration/`
- 命名：`V<version>__<description>.sql`（**双下划线**）
- 版本号从 `V1` 起递增（不要跳号）
- **禁止**编辑已 apply 的脚本——新变更新加新文件（`V2`、`V3`...）
- 大表加列用 `ALTER TABLE ... ADD COLUMN ... DEFAULT ...` 兼容旧行

**示例**（参考 `V1__create_users.sql`）：

```sql
CREATE TABLE trips (
    id            BIGSERIAL PRIMARY KEY,
    user_id       BIGINT NOT NULL REFERENCES users(id),
    title         VARCHAR(255) NOT NULL,
    -- ... 业务字段
    created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at    TIMESTAMP,
    version       BIGINT NOT NULL DEFAULT 0
);

CREATE INDEX idx_trips_user_id ON trips(user_id);
CREATE INDEX idx_trips_deleted_at ON trips(deleted_at) WHERE deleted_at IS NULL;
```

---

## 6. 索引约定

- 主键自动索引
- 外键列加索引（`CREATE INDEX`）
- 软删除列加 partial index：`WHERE deleted_at IS NULL`
- 高频查询字段（如 `email`）加索引 + 大小写处理（`LOWER(email)` 函数索引或 citext 列类型）