---
phase: 02-core-chat-experience
plan: "01"
subsystem: ui
tags: [tailwind, css, animation, typescript, constants, design-tokens, opening-questions]

# Dependency graph
requires:
  - phase: 01-scaffold-ai-backbone
    provides: lib/types.ts with NodeId type and project Tailwind config baseline
provides:
  - sage-tint color token (#EEF3EE) in Tailwind config for user message bubble backgrounds
  - @keyframes bounce + .chat-typing-dot CSS class for typing indicator animation in globals.css
  - lib/opening-questions.ts with OPENING_QUESTION_TEMPLATES and getOpeningQuestion function
affects:
  - 02-core-chat-experience/02-03 (NodeChatScreen component — directly unblocked)
  - any component using bg-sage-tint, .chat-typing-dot, or getOpeningQuestion

# Tech tracking
tech-stack:
  added: [vitest@4.1.5]
  patterns:
    - TDD RED/GREEN for pure-function modules (test first, implement to pass)
    - {name} placeholder interpolation pattern for parameterised copy strings
    - Scoped CSS class names (.chat-typing-dot not .dot) to avoid global collision

key-files:
  created:
    - lib/opening-questions.ts
    - lib/__tests__/opening-questions.test.ts
  modified:
    - tailwind.config.ts
    - app/globals.css
    - package.json

key-decisions:
  - "Used named sage-tint token (#EEF3EE) rather than bg-sage/15 opacity shorthand — opacity shorthand behaves inconsistently over non-white scroll backgrounds (UI-SPEC)"
  - "Scoped CSS class name .chat-typing-dot (not .dot) to prevent global selector collision per RESEARCH Pitfall 5"
  - "Opening question templates use {name} placeholder with String.replace at render time — not hardcoded to Sarah — so name changes on Start screen propagate correctly"
  - "Vitest installed as test framework for TDD of pure-function modules in lib/"

patterns-established:
  - "Pattern: Tailwind custom token naming — use quoted kebab-case string keys e.g. 'sage-tint': '#HEX'"
  - "Pattern: Pure lib/ functions tested with Vitest TDD cycle before implementation"
  - "Pattern: CSS animation class names scoped with component prefix (chat-) to avoid collision"

requirements-completed: [NODE-05, NODE-07]

# Metrics
duration: 15min
completed: 2026-05-11
---

# Phase 2 Plan 01: Foundation Assets Summary

**Tailwind sage-tint token, .chat-typing-dot bounce animation with reduced-motion fallback, and getOpeningQuestion function — all three dependencies of NodeChatScreen (Plan 03) now resolved**

## Performance

- **Duration:** ~15 min
- **Started:** 2026-05-11T15:17:00Z
- **Completed:** 2026-05-11T15:18:45Z
- **Tasks:** 3 (Tasks 1–3)
- **Files modified:** 5 (tailwind.config.ts, app/globals.css, lib/opening-questions.ts, lib/__tests__/opening-questions.test.ts, package.json)

## Accomplishments

- Added `sage-tint` (#EEF3EE) as a named Tailwind token in `theme.extend.colors` — `bg-sage-tint` now compiles to a deterministic CSS rule
- Appended `@keyframes bounce` + `.chat-typing-dot` class (10px stone-colored dots, three nth-child delays, prefers-reduced-motion fallback) to globals.css without touching the existing brand-kit baseline
- Created `lib/opening-questions.ts` with `OPENING_QUESTION_TEMPLATES` and `getOpeningQuestion(nodeId, personName)` — verified with 9 passing vitest tests via TDD RED/GREEN cycle

## Task Commits

Each task was committed atomically:

1. **Task 1: Add sage-tint color token** - `aaed61a` (feat)
2. **Task 2: Append bounce animation to globals.css** - `501ad65` (feat)
3. **Task 3 RED: Failing tests for getOpeningQuestion** - `73aaa69` (test)
4. **Task 3 GREEN: Implement opening-questions module** - `6aa6cf4` (feat)

_Note: Task 3 followed TDD cycle — test commit before implementation commit._

## Files Created/Modified

- `tailwind.config.ts` — Added `'sage-tint': '#EEF3EE'` to theme.extend.colors (1 line change)
- `app/globals.css` — Appended @keyframes bounce + .chat-typing-dot rules + reduced-motion fallback (31 lines added)
- `lib/opening-questions.ts` — New module: OPENING_QUESTION_TEMPLATES Record<NodeId,string> + getOpeningQuestion function
- `lib/__tests__/opening-questions.test.ts` — New test file: 9 vitest tests covering all 3 nodes + name interpolation
- `package.json` — Added vitest devDependency + `test` script

## Decisions Made

- Installed `vitest` as test framework for the TDD task — no test runner existed in the project. Lightweight choice appropriate for pure TypeScript module testing without React.
- Used `String.prototype.replace('{name}', personName)` rather than regex — single-occurrence pattern, simpler and correct per spec.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Installed vitest test framework for TDD task**
- **Found during:** Task 3 setup (no test runner present in project)
- **Issue:** Plan marks Task 3 as `tdd="true"` but no test framework was installed — impossible to run RED phase
- **Fix:** `npm install --save-dev vitest`, added `"test": "vitest run"` script to package.json
- **Files modified:** package.json, package-lock.json
- **Verification:** `npx vitest run` executes, RED phase tests fail as expected
- **Committed in:** `73aaa69` (TDD RED commit, part of Task 3)

---

**Total deviations:** 1 auto-fixed (1 blocking — missing test infrastructure)
**Impact on plan:** Required for TDD execution. Zero scope creep.

## Issues Encountered

None beyond missing vitest (handled above).

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

Plan 03 (NodeChatScreen component) is now unblocked:
- `bg-sage-tint` Tailwind utility resolves to `background-color: #EEF3EE` — user message bubble can use it
- `.chat-typing-dot` class available for three-dot typing indicator row
- `getOpeningQuestion(nodeId, personName)` available as the synthetic first AI message on mount

No blockers.

---
*Phase: 02-core-chat-experience*
*Completed: 2026-05-11*
