# Proposal: conventions-template（规则文件模板/骨架）

> **Change**: conventions-template  
> **Version**: 1.0.0  
> **Last Updated**: 2026-09-01  
> **Priority**: P1  
> **Workload**: ~0.02 人天（1 个 .md + 4 件套，无业务代码）  
> **Related**: design.md / tasks.md / [specs/conventions-template/spec.md](specs/conventions-template/spec.md)  
> **上游**: 已归档 `conventions-extraction`（5 份规则文件 + BaseEntity）

---

## Why

2026-09-01 `conventions-extraction` change 创建了 5 份规则文件（backend / frontend / styling / database / api），但**没有任何模板告诉未来 agent 如何新增第 6 份规则**：

1. **新主题规则文件无标准结构**——agent 不知道该包含哪些章节、用什么 frontmatter、写到多长合适
2. **新规则文件可能绕过 OpenSpec**——直接 commit `openspec/conventions/<topic>-conventions.md`，跳过 change / archive 流程，让 spec 跟踪机制失效
3. **规则质量参差不齐**——没有"每条规则必须有 file:line 引用"等硬约束，可能写出"代码应该好"这种空话规则
4. **元规则本身也需要 spec 闭环**——作为契约跟踪的一部分，模板的诞生 / 变化也应该走 OpenSpec

## What Changes

| 动作 | 路径 | 说明 |
|---|---|---|
| **新建** | `openspec/conventions/_TEMPLATE.md` | 规则文件模板/骨架（112 行）：frontmatter + 章节结构 + 行数预算 + 必须项 + 禁止项 + 归档流程 + 自检清单 |
| **不修改** | 现有 5 份规则文件 | backend / frontend / styling / database / api 零修改 |
| **不修改** | `BaseEntity.java` | 后端公共类零修改 |

## Capabilities

### New Capabilities

| ID | Capability | 包含 |
|----|-----------|------|
| `conventions-template-exists` | 规则文件模板 | `_TEMPLATE.md` 含结构 / frontmatter / 必须项 / 禁止项 / 归档流程 / 自检清单 |

### Modified Capabilities

无

### Out of Scope（本 change 不包含）

- ❌ **实际写第 6 份主题规则**（如 testing / security）—— 本 change 只提供模板，未来按模板写新规则是单独 change
- ❌ **重写现有 5 份规则对齐模板**——现有 5 份已 archive 不再改；模板作为新规则的最低要求
- ❌ **自动校验规则**（CI 检查每条规则有 `file:line`）—— YAGNI，agent 写完后跑自检清单即可

## Impact

**新增文件**（1 个）：

```
openspec/conventions/
└── _TEMPLATE.md     # 112 行
```

**依赖关系**：

- 未来 `<topic>-conventions` change（testing / security / deployment 等）→ 引用本模板的结构
- 本 change 自身闭环 → 归档后 `openspec/specs/conventions-template/spec.md` 含模板 Requirement

**团队影响**：

- Agent 添加新主题规则**必须 fork `_TEMPLATE.md`**，不允许从零写
- 模板的"必须项"被 OpenSpec spec 锁定（不可绕过）
- 模板的"禁止项"提供 review checklist——reviewer 按 7 项检查清单过一遍

---

## 团队评审清单（Acceptance Criteria）

### 模板内容 ✅

- [x] `_TEMPLATE.md` 创建在 `openspec/conventions/`（112 行）
- [x] 包含 frontmatter 必填项（标题 / 状态 / 适用）
- [x] 包含章节结构推荐（What/Why / Rules / Sources / Out of Scope）
- [x] 行数预算明确（目标 70-120，硬上限 150）
- [x] 必须项：每条规则有 `file:line` 引用
- [x] 禁止项：不发明"理想模式" / 不写 hex / 不复制粘贴 / 不写空话
- [x] 归档流程：建 change → 4 件套 → archive
- [x] 自检清单（写完后跑 7 项）

### 兼容性 ✅

- [x] 现有 5 份规则文件零修改
- [x] `BaseEntity.java` 零修改
- [x] 后端 `mvn clean package` 不必重跑（纯 markdown 改动，零 Java 影响）

---

**版本**: 1.0.0  
**最后更新**: 2026-09-01  
**关联**: `conventions-extraction`（5 份规则）→ 本 change（模板）→ 未来 `<topic>-conventions`（新主题规则）