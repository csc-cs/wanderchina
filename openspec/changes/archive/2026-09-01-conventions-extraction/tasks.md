# Tasks: conventions-extraction（编码约定抽取 + BaseEntity）

> **Change**: conventions-extraction  
> **Version**: 1.0.0  
> **Last Updated**: 2026-09-01  
> **Related**: proposal.md / design.md / specs/conventions-extraction/spec.md

> **状态标记**: `[x]` = 已完成；`[ ]` = 待办

---

## 1. 文档创建（5 份 .md）

- [x] 1.1 `openspec/conventions/backend-conventions.md`（104 行）—— 后端分层 / DTO / Entity / 异常 / 响应格式
- [x] 1.2 `openspec/conventions/frontend-conventions.md`（100 行）—— 目录边界 / `'use client'` / 后端调用 / 类型来源
- [x] 1.3 `openspec/conventions/styling-conventions.md`（72 行）—— Tailwind brand token / 视觉模式 / 响应式 / UI 库门槛
- [x] 1.4 `openspec/conventions/database-conventions.md`（118 行）—— BaseEntity / 字段命名 / 软删除 / Flyway
- [x] 1.5 `openspec/conventions/api-conventions.md`（110 行）—— ApiResult / 状态码 / 401 防枚举 / Trace / OpenAPI

## 2. BaseEntity 创建

- [x] 2.1 新建 `backend/src/main/java/com/wanderchina/common/domain/BaseEntity.java`（94 行）
- [x] 2.2 `@MappedSuperclass` + 5 公共字段（`id` + `createdAt` + `updatedAt` + `deletedAt` + `version`）
- [x] 2.3 `@PrePersist` / `@PreUpdate` 钩子（沿用 `User.java:96-107` 模式）
- [x] 2.4 `softDelete()` + `isDeleted()` 公共方法
- [x] 2.5 泛型 `<T extends BaseEntity<T>>` 让 `softDelete()` 返回子类（CRTP fluent API）
- [x] 2.6 包私有 setter 给 `deletedAt`（业务代码只能调 `softDelete()`）

## 3. 验证

- [x] 3.1 `mvn clean package -DskipTests` BUILD SUCCESS（49 源文件，14.7s）
- [x] 3.2 `npm run build` 零变更（前端未动，无需重跑但保留 sanity check）
- [x] 3.3 5 份 .md 每份 ≤ 120 行（实际 72-118 行）
- [x] 3.4 每条规则标注代码来源（`User.java:38-39`、`ApiResult.java:36` 等）

## 4. OpenSpec 闭环

- [ ] 4.1 `openspec status --change conventions-extraction` 显示 `4/4 artifacts complete`
- [ ] 4.2 `openspec change validate conventions-extraction --strict` 通过
- [ ] 4.3 `openspec archive conventions-extraction --yes` 归档

---

## 工作量估算

- **阶段 1（文档创建）**：~0.05 人天（已 2026-09-01 完成）
- **阶段 2（BaseEntity 创建）**：~0.02 人天（已 2026-09-01 完成）
- **阶段 3（验证）**：~0.02 人天（已 2026-09-01 完成，build-jar.bat）
- **阶段 4（OpenSpec 闭环）**：~0.01 人天（本 tasks.md 执行）
- **合计**：~0.1 人天

## 任务依赖关系

- 阶段 1 / 2 / 3 已并行完成（相互独立）
- 阶段 4 依赖阶段 1-3 完成

---

**版本**: 1.0.0  
**最后更新**: 2026-09-01  
**关联**: `proposal.md` / `design.md` / `specs/conventions-extraction/spec.md`