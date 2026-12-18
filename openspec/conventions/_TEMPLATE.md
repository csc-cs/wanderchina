# Convention File Template（写新规则文件的规则）

> **目的**：未来 agent 添加新主题规则（如 testing / security / deployment / i18n / a11y）时，**fork 本文件 → 填充章节 → 开 OpenSpec change → archive**。
> **自身不入 spec** —— 这是元文件，标记为 `_TEMPLATE.md` 不参与 capability 追踪。

---

## 何时**新建**一份规则文件

符合以下任一条件时，开新 `<topic>-conventions.md`：

- 仓库出现新的**可复用模式**（≥3 处代码重复同一约定）
- 现有 5 份规则文件（backend / frontend / styling / database / api）装不下该主题
- Agent 反复 grep 同一类问题（比如"应该用 JUnit 5 还是 TestNG"）

不符合：

- 一次性业务决策（开 OpenSpec change 即可）
- 工具链配置（`package.json` / `pom.xml` / `tailwind.config.ts` 本身是真相）

---

## 文件命名

- 主题名（kebab-case） + `-conventions.md`
- 示例：`testing-conventions.md` / `security-conventions.md` / `i18n-conventions.md`
- **禁止**用泛名（`guide.md` / `rules.md` / `best-practices.md`）—— 主题必须一眼可辨

---

## Frontmatter（必填）

放在文件第 1 行：

```markdown
# <主题> Conventions

<一段 ≤ 200 字的引言，说明本规则覆盖什么场景、适用读者是谁、当前状态版本>

> **状态**：v0.1.0 · 2026-09-01 · 来源：<归纳源模块名>
> **适用**：<具体读者，如"所有新建 backend 模块">
```

- **状态行**是合同：每次主题变化时同步 bump 版本
- **来源**指真实模块（如 "auth-module（已落地）"），不能是"理想"
- **适用**写**具体读者**，不是"所有开发者"

---

## 章节结构（推荐）

按以下顺序填充（顺序可变，但必须包含前 4 项）：

1. **What / Why**（30-50 行）—— 主题是什么、为什么需要规则
2. **Rules / Patterns**（60-80 行）—— 实际规则条目，**每条 ≤ 5 行**
3. **Code Sources / References**（每条规则 1 行 `file:line` 引用）—— 见下"必须项"
4. **Out of Scope**（10-20 行）—— 明确不涵盖什么（避免歧义）
5. **Examples（可选）**—— 复杂规则可加 ≤ 30 行代码示例

---

## 行数预算

- **目标**：70-120 行（与现有 5 份一致：72-118 行）
- **硬上限**：150 行（超出必须拆分或删除冗余）
- 短文件（< 50 行）通常意味着主题太薄，不需要独立规则文件

---

## 必须项（每条规则都满足）

1. **标注代码来源**——每条规则至少 1 个 `file:line` 引用：
   ```markdown
   - 字段命名 snake_case（参考 `User.java:48-49`：`@Column(name = "password_hash", ...)`）
   ```
2. **使用现在时态、祈使语气**——"字段必须 snake_case" 而不是"建议使用 snake_case"
3. **可违反的成本**——说明违反规则的代价（1 行），避免规则变成空洞口号

---

## 禁止项

- ❌ **不发明"理想模式"** —— 规则只归纳现状（已有 ≥1 处代码实例）。理想模式开 OpenSpec change 走完整 review 流程
- ❌ **不写 hex 颜色 / 硬编码常量**——指向 Tailwind token / config 常量
- ❌ **不复制粘贴现有规则** —— 重复规则加交叉链接 `[database-conventions.md §3](database-conventions.md)`，不复制全文
- ❌ **不写"所有项目通用"的废话**——"代码应该清晰" / "保持一致" 是无意义规则，禁止
- ❌ **不引用未提交 / 未落地的代码**——`file:line` 必须是当前 working tree 实际存在的代码

---

## 完成后的归档流程

新建/修改完 `<topic>-conventions.md` 后，**必须开 OpenSpec change** 让它走正式 spec 闭环：

```bash
# 1. 建 change 目录
mkdir -p openspec/changes/<topic>-conventions/specs/conventions

# 2. 写 4 件套（参考 archive/2026-09-01-conventions-extraction/ 模板）：
#    proposal.md  - Why / What Changes / Capabilities / Impact
#    design.md    - 关键设计决策（≤ 6 条）
#    tasks.md     - 原子任务清单（每项 2-5 分钟）
#    specs/conventions/spec.md - ADDED Requirements（每份规则文件 1 个 Requirement）

# 3. 校验 + 归档
openspec status --change <topic>-conventions
openspec change validate <topic>-conventions --strict
openspec archive <topic>-conventions --yes
```

**不要**直接 commit `openspec/conventions/<topic>-conventions.md` 跳过 OpenSpec —— OpenSpec 是契约跟踪机制，绕过它会让 agent 不知道何时规则变化。

---

## 自检清单（写完后跑一遍）

- [ ] 70 ≤ 行数 ≤ 150
- [ ] frontmatter 三行齐全（标题 / 引言 / 状态）
- [ ] 每条规则有 `file:line` 引用
- [ ] 至少包含 "What/Why" / "Rules" / "Sources" / "Out of Scope" 四章
- [ ] 无 hex 颜色 / 无硬编码常量 / 无"理想模式"发明
- [ ] OpenSpec change 已 archive（change 名 = `<topic>-conventions`）

---

**版本**: 0.1.0  
**最后更新**: 2026-09-01  
**关联**: 5 份现成规则 / 未来 `<topic>-conventions` 模板