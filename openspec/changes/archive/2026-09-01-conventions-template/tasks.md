# Tasks: conventions-template（规则文件模板）

> **Change**: conventions-template  
> **Version**: 1.0.0  
> **Last Updated**: 2026-09-01  
> **Related**: proposal.md / design.md / specs/conventions-template/spec.md

> **状态标记**: `[x]` = 已完成；`[ ]` = 待办

---

## 1. 模板创建

- [x] 1.1 新建 `openspec/conventions/_TEMPLATE.md`（112 行）
- [x] 1.2 文件命名 `_TEMPLATE.md`（下划线 + 全大写，表示元文件）
- [x] 1.3 frontmatter 必填项（标题 / 状态 / 适用）
- [x] 1.4 章节结构推荐（What/Why / Rules / Sources / Out of Scope / 可选 Examples）
- [x] 1.5 行数预算（目标 70-120，硬上限 150）
- [x] 1.6 必须项（每条规则 `file:line` 引用 / 现在时祈使 / 违反成本）
- [x] 1.7 禁止项（不发明"理想模式" / 不写 hex / 不复制 / 不写空话 / 不引用未落地代码）
- [x] 1.8 归档流程段（建 change → 4 件套 → archive 命令序列）
- [x] 1.9 自检清单（7 项 checkbox）

## 2. OpenSpec 闭环

- [ ] 2.1 `openspec status --change conventions-template` 显示 `4/4 artifacts complete`
- [ ] 2.2 `openspec change validate conventions-template --strict` 通过
- [ ] 2.3 `openspec archive conventions-template --yes` 归档

---

## 工作量估算

- **阶段 1（模板创建）**：~0.01 人天（已 2026-09-01 完成）
- **阶段 2（OpenSpec 闭环）**：~0.01 人天（本 tasks.md 执行）
- **合计**：~0.02 人天

## 任务依赖关系

- 阶段 2 依赖阶段 1 完成

---

**版本**: 1.0.0  
**最后更新**: 2026-09-01  
**关联**: `proposal.md` / `design.md` / `specs/conventions-template/spec.md`