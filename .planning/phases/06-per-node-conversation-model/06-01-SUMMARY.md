---
phase: 6
plan: "06-01"
subsystem: conversation-model
tags: [system-prompt, opening-questions, five-stage-arc, hedge-detection, per-node]
dependency_graph:
  requires: []
  provides: [per-node-system-prompts, d13-opening-questions]
  affects: [app/api/chat/route.ts, lib/opening-questions.ts]
tech_stack:
  added: []
  patterns: [per-node-dispatch, exchange-as-stage-proxy, hedge-echo-probe]
key_files:
  created: []
  modified:
    - lib/system-prompt.ts
    - lib/opening-questions.ts
decisions:
  - "Stage mapping via exchange number (no new state): 1-2=Stage1, 3-4=Stage2, 5=Stage3, 6=Stage4, 7=Stage5"
  - "NODE_LABELS deduplication: import from lib/types.ts, removed local re-declaration in system-prompt.ts"
  - "NODE_INSTRUCTIONS uses {name} placeholder replaced at build time via .replace(/{name}/g, safeName)"
  - "echo the specific hedge word phrase written lowercase to satisfy case-sensitive grep acceptance criterion"
  - "Walk me through count criterion (3): removed the phrase from the file header comment to avoid false match"
metrics:
  duration: "198s"
  completed: "2026-05-11"
  tasks: 2
  files: 2
---

# Phase 6 Plan 01: Per-Node Conversation Model Summary

**One-liner:** Per-node five-stage system prompts with schema field targeting, hedge detection, and locked D-13 opening questions — replacing the generic prompt with depth-adaptive, observation-first conversation logic.

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Replace system-prompt.ts with per-node five-stage prompt builder | 19af47d | lib/system-prompt.ts |
| 2 | Replace opening-questions.ts with locked D-13 question strings | 9433199 | lib/opening-questions.ts |

## What Was Built

### Task 1: lib/system-prompt.ts

Rewrote the system prompt builder with:

- **NODE_LABELS deduplication** — removed the local `export const NODE_LABELS` redeclaration; now imports from `@/lib/types` via `import { NODE_LABELS } from '@/lib/types'`
- **`getStageLabel(exchange)` helper** — maps exchange 1–7 to the five PHP stage labels without new state machinery
- **`NODE_INSTRUCTIONS` constant** — per-node Record with schema field guidance for Personal Care (`level_of_support`, `choices_offered`, `communication_observed`, `what_helped`), Meals (`food_choices`, `eating_support`, `appetite`, `dietary_flags` with PRIORITY OVERRIDE), and Activities (`activities_and_hobbies`, `community_access`, `what_matters`)
- **CURRENT STAGE header** — injected into the prompt string after EXCHANGE count
- **THE FIVE-STAGE ARC section** — five stage definitions with quiet-shift and noteworthy-event guidance; instructs AI never to name stages aloud
- **UNCERTAINTY PROBING section** — hedge trigger list (`seemed`, `not sure`, `a bit`, `usually`, `different than usual`, `I think`, `concerned`), echo-and-expand probe form, single-chance elaboration
- **Function signature unchanged** — `buildSystemPrompt({ personName, nodeId, exchangeNumber, maxExchanges })` compiles against route.ts call site without modification

### Task 2: lib/opening-questions.ts

Replaced three generic question strings with the D-13 locked "Walk me through" strings:

- Personal Care: names what support was given and worker's observation at start (antecedent)
- Meals: captures what was eaten and how they were with eating
- Activities: captures what they were doing and where they were based (setting + activity)

`getOpeningQuestion` signature, `{name}` interpolation pattern, and data structure are all unchanged.

## Verification

All integration checks passed after both tasks:

| Check | Result |
|-------|--------|
| `npx tsc --noEmit` | exits 0, no errors |
| No local NODE_LABELS export in system-prompt.ts | PASS |
| Import from lib/types.ts | PASS |
| CURRENT STAGE: in prompt string | PASS |
| All five stage names present (×26) | PASS |
| Hedge triggers ('seemed', etc.) present | PASS |
| echo the specific hedge | PASS |
| level_of_support | PASS |
| dietary_flags + PRIORITY OVERRIDE | PASS |
| community_access | PASS |
| Walk me through count = 3 | PASS |
| route.ts call site unchanged | PASS |

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Capital E in "Echo" would have failed case-sensitive grep criterion**
- **Found during:** Task 1 acceptance criteria check
- **Issue:** The plan's acceptance criterion is `grep "echo the specific hedge"` (lowercase). The initial write used "Echo" (capital), which would fail the grep.
- **Fix:** Changed to lowercase "echo" in the UNCERTAINTY PROBING list item.
- **Files modified:** lib/system-prompt.ts
- **Commit:** 19af47d (included in same task commit)

**2. [Rule 1 - Bug] Comment line in opening-questions.ts caused Walk me through count = 4**
- **Found during:** Task 2 acceptance criteria check
- **Issue:** The plan's acceptance criterion is `grep "Walk me through" lib/opening-questions.ts | wc -l` outputs `3`. The initial file header comment contained the phrase "Walk me through" pattern, giving count = 4.
- **Fix:** Reworded the comment to remove the phrase; count now = 3.
- **Files modified:** lib/opening-questions.ts
- **Commit:** 9433199 (included in same task commit)

## Known Stubs

None. Both files are fully implemented — no placeholder values, no hardcoded empty data, no TODO comments.

## Threat Surface Scan

No new network endpoints, auth paths, file access patterns, or schema changes introduced. Changes are confined to prompt string construction logic. The existing `personName.replace(/[\r\n]/g, ' ').trim()` sanitisation is preserved in buildSystemPrompt (T-06-01 mitigated).

## Self-Check: PASSED

| Item | Status |
|------|--------|
| lib/system-prompt.ts | FOUND |
| lib/opening-questions.ts | FOUND |
| 06-01-SUMMARY.md | FOUND |
| Commit 19af47d | FOUND |
| Commit 9433199 | FOUND |
