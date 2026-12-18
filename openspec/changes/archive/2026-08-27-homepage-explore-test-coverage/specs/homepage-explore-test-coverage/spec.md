# Spec: homepage-explore-test-coverage（测试覆盖与代码质量收口）

> **Capability**: homepage-explore-test-coverage  
> **Change**: homepage-explore-test-coverage  
> **Version**: 1.0.0  
> **Last Updated**: 2026-08-24  
> **Related**: proposal.md / design.md / tasks.md

---

## Purpose

The Explore test coverage capability ensures that the `homepage-explore` capability's 8 Scenarios are automated through three layers — unit tests, Storybook stories, and E2E tests — and that the supporting code (mock data, sub-components, utility functions) meets quality gates (deterministic mocks, file split per tasks.md, Lighthouse thresholds). This capability provides the safety net required to safely refactor or extend `homepage-explore` in future changes.

## ADDED Requirements

### Requirement: Unit Test Coverage

The system MUST execute the Explore-related Vitest unit suite and pass all tests on every CI invocation (or pre-commit hook).

#### Scenario: All Eight Unit Tests Pass

- **WHEN** `npm run test` is invoked
- **THEN** the Vitest runner reports 12 passed tests (8 Explore + 4 ExploreCard) and 0 failed
- **AND** the run completes in < 30 seconds

#### Scenario: Mock Data Is Deterministic

- **WHEN** the same unit test is executed twice consecutively
- **THEN** both runs produce identical results
- **AND** no test fails due to `Math.random()` non-determinism

#### Scenario: Each Spec Scenario Maps To A Test

- **WHEN** the test file `components/homepage/Explore.test.tsx` is reviewed
- **THEN** each of the 8 Scenarios in `homepage-explore/spec.md` has at least one corresponding `it()` block

### Requirement: Storybook Story Coverage

The system MUST expose the Explore section through Storybook with 8 stories spanning all 5 categories and the 3 non-happy states.

#### Scenario: Five Category Stories Render

- **WHEN** `npm run storybook` is launched and the user navigates to Explore
- **THEN** 5 stories are listed: `Default` / `FoodCuisine` / `NatureHiking` / `HistoryCulture` / `NightlifeMarkets`
- **AND** each story renders the Explore component with the corresponding category pre-selected

#### Scenario: Three State Stories Render

- **WHEN** the user navigates to the Explore section in Storybook
- **THEN** 3 additional stories are listed: `Loading` / `Empty` / `Error`
- **AND** each story uses mocked React Query state to simulate the corresponding condition

### Requirement: End To End Test Coverage

The system MUST execute Playwright E2E tests covering the user-facing interactions of the Explore section.

#### Scenario: E2E Tab Switch Filter

- **WHEN** Playwright loads `/` and clicks the "Food & Cuisine" tab
- **THEN** only items with `category === 'food'` are visible
- **AND** the test passes within 5 seconds

#### Scenario: E2E Card Click Navigation

- **WHEN** Playwright clicks an Explore card of type 'spot'
- **THEN** the URL becomes `/guides/spot/{id}`
- **WHEN** Playwright clicks an Explore card of type 'post'
- **THEN** the URL becomes `/community/post/{id}`

#### Scenario: E2E Quick View Drawer

- **WHEN** Playwright hovers a card on viewport ≥ 1024px
- **THEN** the Quick View button appears within 500ms
- **WHEN** Playwright clicks the Quick View button
- **THEN** the preview drawer slides in from the right
- **AND** pressing ESC closes the drawer

### Requirement: Code Split Per Tasks

The system MUST refactor `components/homepage/Explore.tsx` so that the hook and 3 sub-components exist as standalone files.

#### Scenario: Four New Files Exist

- **WHEN** the repository is checked
- **THEN** these files exist:
  - `hooks/useExploreItems.ts`
  - `components/homepage/CategoryTabs.tsx`
  - `components/homepage/ExploreGrid.tsx`
  - `components/homepage/ExploreSkeleton.tsx`

#### Scenario: Explore Tsx Imports Sub-Components

- **WHEN** `components/homepage/Explore.tsx` is read
- **THEN** it imports from the 4 new files above
- **AND** it does not contain the implementations of `useExploreItems` / `CategoryTabs` / `ExploreGrid` / `SkeletonGrid`

### Requirement: Mock Data Determinism

The system MUST provide 12 deterministic Explore items covering all 5 categories with no `Math.random()` calls in the data layer.

#### Scenario: Mock Contains Twelve Items

- **WHEN** `lib/data/mock.ts` is read
- **THEN** it contains exactly 12 explore items (10 spots + 2 posts)
- **AND** at least 2 items per category (food / nature / history / nightlife)

#### Scenario: No Random Calls In Data Layer

- **WHEN** `lib/data/explore.ts` and `lib/data/mock.ts` are grep-searched for `Math.random`
- **THEN** zero matches are returned

### Requirement: Duration Format Utility

The system MUST export a `formatDuration()` function from `lib/utils/format.ts`.

#### Scenario: Format Known Durations

- **WHEN** `formatDuration('2-3 hours')` is called
- **THEN** it returns `'⏱ 2-3 hrs'`
- **WHEN** `formatDuration('Half day')` is called
- **THEN** it returns `'⏱ Half day'`
- **WHEN** `formatDuration('Full day')` is called
- **THEN** it returns `'⏱ Full day'`

#### Scenario: Fallback For Unknown Input

- **WHEN** `formatDuration('Unknown')` is called
- **THEN** it returns the input unchanged (with `⏱` prefix)

### Requirement: Performance Budget Compliance

The system MUST keep the JS bundle delta below 30KB gzip and pass Lighthouse desktop thresholds.

#### Scenario: Bundle Delta Under Threshold

- **WHEN** `npm run build` is executed on this branch
- **THEN** the sum of gzipped sizes of `*-homepage-*.js` chunks is ≤ 30KB larger than on the base branch

#### Scenario: Lighthouse Desktop Pass

- **WHEN** `npx lighthouse http://localhost:3000 --preset=desktop` is executed
- **THEN** Performance score ≥ 85
- **AND** Accessibility score ≥ 95
- **AND** Best Practices score ≥ 90

---

**版本**: 1.0.0  
**最后更新**: 2026-08-24  
**关联能力**: `homepage-explore`（仅修改实现与 mock，不修改其 spec）