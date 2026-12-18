# Spec: conventions-template（规则文件模板能力规范）

> **Capability**: conventions-template  
> **Change**: conventions-template  
> **Version**: 1.0.0  
> **Last Updated**: 2026-09-01  
> **Related**: proposal.md / design.md / tasks.md

## Purpose

The WanderChina project maintains a convention file template (`openspec/conventions/_TEMPLATE.md`) that future agents MUST fork when adding a new topic rule file. The template defines the minimum structure (frontmatter + sections + line budget + mandatory rules + forbidden patterns + archive workflow + self-check checklist). The template itself is versioned under this capability so its presence and required fields are contractually enforced.

## ADDED Requirements

### Requirement: Convention Template File Exists

The project MUST maintain a template file at `openspec/conventions/_TEMPLATE.md` that future agents fork when writing a new topic rule file.

#### Scenario: Template File Is Present

- **WHEN** an agent adds a new topic rule file (e.g. `testing-conventions.md`, `security-conventions.md`)
- **THEN** the agent reads `openspec/conventions/_TEMPLATE.md` first
- **AND** forks the template as the starting point of the new file
- **AND** does NOT write the new rule file from scratch

#### Scenario: Template File Naming Convention

- **WHEN** inspecting `openspec/conventions/`
- **THEN** the template file is named exactly `_TEMPLATE.md` (underscore prefix + UPPERCASE)
- **AND** this naming distinguishes it from regular topic rule files (`<topic>-conventions.md`)
- **AND** the underscore prefix signals "meta file, not a topic rule"

### Requirement: Template Contains Required Frontmatter Fields

The template MUST document the 3 mandatory frontmatter fields that every new topic rule file must include.

#### Scenario: Frontmatter Title and Status Lines

- **WHEN** an agent forks the template
- **THEN** the resulting file's first line is a `# <Topic> Conventions` heading
- **AND** the file contains a status line in the format `> **状态**: v0.1.0 · <YYYY-MM-DD> · 来源: <module-name>`
- **AND** the status line is bumped when the rule set changes

#### Scenario: Frontmatter Audience Description

- **WHEN** an agent forks the template
- **THEN** the file contains an audience description line in the format `> **适用**: <specific reader, e.g. "all new backend modules">`
- **AND** the audience is NOT a generic phrase like "all developers"

### Requirement: Template Defines Section Structure

The template MUST define the 4 mandatory sections a new topic rule file must contain.

#### Scenario: Four Mandatory Sections

- **WHEN** an agent forks the template
- **THEN** the resulting file contains all 4 sections in this order:
  1. **What / Why** (30-50 lines) — describes the topic and why rules are needed
  2. **Rules / Patterns** (60-80 lines) — actual rule entries, each ≤ 5 lines
  3. **Code Sources / References** — each rule has ≥ 1 `file:line` citation
  4. **Out of Scope** (10-20 lines) — explicit non-coverage to avoid ambiguity

#### Scenario: Optional Examples Section

- **WHEN** a rule is too complex to express in ≤ 5 lines
- **THEN** the agent may add an `Examples` section with ≤ 30 lines of code
- **AND** the section is OPTIONAL (not mandatory)

### Requirement: Template Defines Line Budget

The template MUST define a line-count budget for new topic rule files.

#### Scenario: Target Line Count

- **WHEN** an agent forks the template
- **THEN** the resulting file targets 70-120 lines (matching existing 5 files: 72-118 lines)
- **AND** if the file exceeds 150 lines, the agent must split it or delete redundancies

#### Scenario: Thin File Rejection

- **WHEN** a new topic rule file has < 50 lines
- **THEN** the topic is likely too narrow to warrant a standalone rule file
- **AND** the agent considers merging it into an existing rule file instead

### Requirement: Template Defines Mandatory Rules For Each Entry

The template MUST define the 3 mandatory properties of each rule entry.

#### Scenario: Code Source Citation Required

- **WHEN** an agent writes a rule entry
- **THEN** the rule has ≥ 1 `file:line` citation pointing to actual working-tree code
- **AND** the citation is verifiable by `grep` / IDE navigation

#### Scenario: Imperative Present Tense

- **WHEN** an agent writes a rule entry
- **THEN** the rule uses imperative present tense (e.g. "Fields MUST be snake_case")
- **AND** does NOT use suggestive language ("it is suggested to use snake_case")

#### Scenario: Violation Cost Stated

- **WHEN** an agent writes a rule entry
- **THEN** the rule states the cost of violation in 1 line (e.g. "violation causes frontend 401 type drift")
- **AND** this prevents rules from being empty platitudes

### Requirement: Template Defines Forbidden Patterns

The template MUST define the 5 forbidden patterns that new topic rule files MUST avoid.

#### Scenario: No Invented Best Practices

- **WHEN** an agent writes a rule entry
- **THEN** the rule describes ONLY patterns that exist in current code (≥ 1 instance)
- **AND** does NOT describe "ideal" patterns that have no code instance

#### Scenario: No Hardcoded Constants

- **WHEN** an agent writes a rule entry
- **THEN** the rule does NOT contain hardcoded hex colors (e.g. `#4F46E5`)
- **AND** references Tailwind tokens / config constants instead

#### Scenario: No Copy-Paste From Existing Rules

- **WHEN** a rule overlaps with an existing rule file
- **THEN** the agent adds a cross-link (e.g. `[database-conventions.md §3](database-conventions.md)`)
- **AND** does NOT copy the rule text verbatim into the new file

#### Scenario: No Empty Platitudes

- **WHEN** an agent writes a rule entry
- **THEN** the rule is concrete and verifiable
- **AND** does NOT contain phrases like "code should be clean" or "keep consistency"

#### Scenario: No References To Non-Existent Code

- **WHEN** an agent writes a `file:line` citation
- **THEN** the cited file and line exist in the current working tree
- **AND** the agent can `cat` / `grep` to verify the citation is real

### Requirement: Template Defines Archive Workflow

The template MUST document the OpenSpec archive workflow that follows template usage.

#### Scenario: New Rule File Opens An OpenSpec Change

- **WHEN** an agent finishes writing a new `<topic>-conventions.md`
- **THEN** the agent creates `openspec/changes/<topic>-conventions/` with 4 artifacts (proposal / design / tasks / spec)
- **AND** runs `openspec status --change <topic>-conventions` to verify `4/4 artifacts complete`
- **AND** runs `openspec change validate <topic>-conversions --strict` to verify validity
- **AND** runs `openspec archive <topic>-conventions --yes` to archive

#### Scenario: Direct Commit Is Forbidden

- **WHEN** an agent considers committing a new rule file directly to `openspec/conventions/`
- **THEN** this is FORBIDDEN by the template's archive workflow section
- **AND** the OpenSpec change + archive flow is the only acceptable path

### Requirement: Template Includes Self-Check Checklist

The template MUST include a 7-item self-check checklist at the end of the file.

#### Scenario: Agent Runs Self-Check Before Opening Change

- **WHEN** an agent finishes writing a new `<topic>-conventions.md`
- **THEN** the agent verifies the 7 checklist items in the template:
  - 70 ≤ lines ≤ 150
  - frontmatter 3 lines complete
  - every rule has `file:line` citation
  - at least 4 mandatory sections present
  - no hex / hardcoded constants / invented best practices
  - OpenSpec change archived (change name = `<topic>-conventions`)
- **AND** only opens the OpenSpec change after all 7 items pass

### Requirement: Template Does Not Itself Become A Capability Under A Topic Name

The template MUST NOT be promoted into `openspec/specs/` as if it were a topic rule.

#### Scenario: Template File Naming Distinguishes It

- **WHEN** OpenSpec scans the `openspec/conventions/` directory
- **THEN** the template file `_TEMPLATE.md` is NOT recognized as a regular topic rule file
- **AND** only files matching `<topic>-conventions.md` pattern are treated as topic rules

#### Scenario: Spec Under conventions-template Capability Exists

- **WHEN** the change `conventions-template` is archived
- **THEN** `openspec/specs/conventions-template/spec.md` exists
- **AND** it contains 8 ADDED Requirements covering: template existence / naming / frontmatter / sections / line budget / mandatory rules / forbidden patterns / archive workflow / self-check
- **AND** this spec.md is the ONLY place where the template is contractually enforced

---

**版本**: 1.0.0  
**最后更新**: 2026-09-01  
**关联**: `proposal.md` / `design.md` / `tasks.md`