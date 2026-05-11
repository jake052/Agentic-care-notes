---
phase: 03-timetable-session-flow
plan: 01
subsystem: ui
tags: [timetable, session-context, types, navigation]
dependency_graph:
  requires: []
  provides: [TimetableScreen, ScreenName, NODE_LABELS]
  affects: [app/page.tsx, lib/types.ts, lib/session-context.tsx, components/node-chat-screen.tsx]
tech_stack:
  added: []
  patterns: [status-aware cards, conditional CTA rendering, shared type extraction]
key_files:
  created:
    - components/timetable-screen.tsx
  modified:
    - lib/types.ts
    - lib/session-context.tsx
    - components/node-chat-screen.tsx
    - app/page.tsx
decisions:
  - ScreenName type alias centralises all 6 screen values as single source of truth in lib/types.ts
  - NODE_LABELS constant extracted from local definitions in placeholder and node-chat components to lib/types.ts
  - TimetableScreen uses list of buttons (not li>button) to avoid nested interactive element semantics issue
  - Stub branches for transcript/handover/note added inline in HomeRouter — Plan 02 replaces them with real components
metrics:
  duration: 2m
  completed_date: "2026-05-11"
  tasks_completed: 2
  files_changed: 5
---

# Phase 03 Plan 01: Timetable Screen + Shared Types Summary

**One-liner:** Real TimetableScreen with status-aware node cards, shared ScreenName and NODE_LABELS types, and HomeRouter wired to stub branches for new Phase 3 screens.

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Widen types and extract shared NODE_LABELS | 44d3467 | lib/types.ts, lib/session-context.tsx, components/node-chat-screen.tsx |
| 2 | Build TimetableScreen and wire into HomeRouter | aadc244 | components/timetable-screen.tsx, app/page.tsx |

## What Was Built

**lib/types.ts:** Added `ScreenName` type alias (`'start' | 'chat' | 'timetable' | 'transcript' | 'handover' | 'note'`) and `NODE_LABELS` constant as single source of truth for activity labels.

**lib/session-context.tsx:** Updated `InitialState.currentScreen` and `navigateTo` signature to use `ScreenName` instead of the inline 3-value union.

**components/node-chat-screen.tsx:** Removed local `NODE_LABELS` constant and imports `NODE_LABELS` from `@/lib/types`.

**components/timetable-screen.tsx:** New `TimetableScreen` component with:
- Three node cards (Personal Care, Meals, Activities) with status badges
- Status badge colours: incomplete (stone/pampas), in-progress (walnut/pampas), complete (sage/sage border)
- Node label colours: incomplete (stone), in-progress (walnut), complete (bark)
- Full-card tap target as `<button>` wrapper with aria-label per spec
- Tap routing: incomplete/in-progress to `navigateTo('chat', nodeId)`, complete to `navigateTo('transcript', nodeId)`
- "Generate note" button conditionally rendered only when `Object.values(nodeStatuses).some(s === 'complete')`
- "Start new session" link always visible
- `role="list"` on the node card `<ul>`, `aria-hidden="true"` on status badges (status already in button aria-label)

**app/page.tsx:** Replaced `PlaceholderTimetableScreen` import/branch with `TimetableScreen`. Added stub branches for `transcript`, `handover`, and `note` screens (inline `<div>` placeholders — Plan 02 replaces these with real component imports).

## Verification Results

- `npx tsc --noEmit`: zero errors
- ScreenName exported from types.ts: 1 occurrence
- NODE_LABELS exported from types.ts: 1 occurrence
- ScreenName used in session-context.tsx: 4 occurrences (type import, InitialState, SessionContextValue, useCallback)
- Local NODE_LABELS removed from node-chat-screen.tsx: 0 occurrences
- TimetableScreen exported: 1 occurrence
- PlaceholderTimetableScreen in page.tsx: 0 occurrences (import removed)
- role="list" in timetable-screen.tsx: 1 occurrence
- navigateTo('handover'), ('transcript'), ('chat'): 1 each

## Deviations from Plan

None — plan executed exactly as written.

## Known Stubs

| Stub | File | Reason |
|------|------|--------|
| `<div>Transcript placeholder</div>` | app/page.tsx | Intentional per plan — Plan 02 (03-02) replaces with TranscriptScreen component |
| `<div>Handover placeholder</div>` | app/page.tsx | Intentional per plan — Plan 02 (03-02) replaces with HandoverScreen component |
| `<div>Note placeholder</div>` | app/page.tsx | Intentional per plan — Plan 02 (03-02) replaces with PlaceholderNoteScreen component |

These stubs are required to prevent crashes when "Generate note" navigates to 'handover' — they are not blocking the plan goal.

## Threat Flags

None — this plan is purely client-side UI with no new network endpoints, auth paths, file access patterns, or schema changes.

## Self-Check: PASSED

- [x] components/timetable-screen.tsx exists
- [x] lib/types.ts contains ScreenName and NODE_LABELS exports
- [x] lib/session-context.tsx uses ScreenName
- [x] app/page.tsx imports TimetableScreen, no PlaceholderTimetableScreen
- [x] Commit 44d3467 exists (Task 1)
- [x] Commit aadc244 exists (Task 2)
