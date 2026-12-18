# Design: conventions-template（规则文件模板单元内设计决策）

> **Change**: conventions-template  
> **Version**: 1.0.0  
> **Last Updated**: 2026-09-01  
> **Related**: proposal.md / tasks.md / specs/conventions-template/spec.md

---

## Context

- 2026-09-01 `conventions-extraction` 已创建 5 份规则文件（72-118 行）
- 缺一个统一模板，让未来 agent 写第 6 份规则时知道怎么写、写多长、含什么
- 模板自身也是规则，需要走 OpenSpec 闭环

## Goals / Non-Goals

**Goals:**

- 提供一份 ~110 行 的模板文件，含 frontmatter / 章节 / 行数 / 必须项 / 禁止项 / 归档流程
- 模板自身纳入 OpenSpec 闭环（spec.md Requirement + archive）
- 让未来 `<topic>-conventions` change 有可 fork 的样板

**Non-Goals:**

- 不强制对齐现有 5 份规则（已 archive 不再改）
- 不写自动校验工具（CI / pre-commit hook）
- 不引入模板引擎（Mustache / Jinja）—— 模板就是 plain markdown，agent fork 后手动改

---

## Decisions

### Decision 1: 文件名 `_TEMPLATE.md`（下划线 + 全大写）

**Context**: 选项有 `TEMPLATE.md` / `_TEMPLATE.md` / `template.md` / `meta-conventions.md` / `conventions-template.md`。

**Decision**: `_TEMPLATE.md`。

**Rationale**:

- 下划线前缀是社区惯例（GitHub `_DOCS.md`、HuggingFace `_CONFIG.md`），表示"非内容文件"
- 全大写一眼可辨是"模板"，不是规则主题
- 与现有 5 份 `<topic>-conventions.md` 命名风格区隔（不混淆主题）
- OpenSpec 扫描不识别下划线开头文件，模板自身**不**被 promote 成 capability

**Alternatives Considered**:

- `meta-conventions.md` → **拒绝**（看起来像另一份主题规则文件）
- `conventions-template.md` → **拒绝**（与主题规则命名 `s/conventions/ 混淆`）

### Decision 2: 模板只列**结构与约束**，不写具体规则示例

**Context**: 模板可以包含 1-2 个示例规则帮助 agent 理解。

**Decision**: 模板只列结构（章节、frontmatter、行数）和**约束**（必须项 / 禁止项），不写示例。

**Rationale**:

- 示例会让模板变长（>150 行）
- 现有 5 份规则文件本身就是最佳示例（agent 看 `backend-conventions.md` 一眼学会怎么写）
- YAGNI——模板只规定骨架，具体内容由主题决定

**Alternatives Considered**:

- 含 1-2 个示例规则 → **拒绝**（重复 + 加长）

### Decision 3: 自检清单放在模板末尾，不独立成文件

**Context**: 自检清单（7 项 checkbox）可放在模板末尾，也可独立 `openspec/conventions/_CHECKLIST.md`。

**Decision**: 放在模板末尾。

**Rationale**:

- 写完模板后跑自检是同一动作，不应分开两份文件
- 未来模板变化时自检清单同步变化，避免漂移
- 一份文件即可，不增加目录复杂度

**Alternatives Considered**:

- 独立 `_CHECKLIST.md` → **拒绝**（增加文件 + 漂移风险）

### Decision 4: 模板内容不进 `openspec/specs/`

**Context**: 模板自身规则（如"每条规则必须有 file:line 引用"）是否变成 capability Requirement？

**Decision**: 只把"`_TEMPLATE.md` 存在 + 必填字段"作为 capability（薄 spec），不把"每条规则的内容"变成 Requirement。

**Rationale**:

- 模板是元文件，约束的是"未来文件怎么写"，不是"当前代码怎么写"
- 把所有模板约束都写进 spec.md 会让 spec 膨胀（>300 行）
- spec.md 只锁定**最低骨架**：文件存在 + frontmatter + 章节结构 + 行数预算

**Alternatives Considered**:

- 把模板所有约束写进 spec → **拒绝**（YAGNI + spec 膨胀）

### Decision 5: 模板自身走 OpenSpec change + spec

**Context**: 模板文件本身该不该走 OpenSpec 闭环？

**Decision**: 必须走（proposal + design + tasks + spec + archive）。

**Rationale**:

- 模板是契约的一部分，它的诞生/变化应该可追踪
- spec.md 锁定"`_TEMPLATE.md` 必须存在 + 含 frontmatter + 含归档流程段"等 Requirement
- 与 `conventions-extraction` 一致（5 份规则文件 + BaseEntity 都走 spec 闭环）

**Alternatives Considered**:

- 直接创建 `_TEMPLATE.md` 不走 change → **拒绝**（破坏 OpenSpec 工作流）

---

## Risks / Trade-offs

| Risk | Impact | Mitigation |
|---|---|---|
| 模板与现有 5 份规则文件实际写法不完全对齐 | 模板说"每条规则 1 个 file:line"，但某份文件漏标 | 现有 5 份已 archive 不再改；新规则按模板写，未来 5 份会自然对齐 |
| Agent 忽视模板，从零写规则文件 | spec 闭环被绕过 | spec.md Requirement 锁定"模板必须被 fork"；reviewer 按自检清单逐项过 |
| 模板本身过长（>150 行） | 违反自身硬上限 | 当前 112 行，距上限 38 行；新增章节前必须删冗余 |

---

**版本**: 1.0.0  
**最后更新**: 2026-09-01  
**关联**: `conventions-extraction` / 未来 `<topic>-conventions` change