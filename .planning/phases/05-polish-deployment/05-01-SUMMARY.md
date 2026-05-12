---
phase: 05-polish-deployment
plan: "01"
subsystem: ui
tags: [error-handling, retry, stall-timeout, streaming, useChat]

requires:
  - phase: 02-node-chat-screen
    provides: NodeChatScreen with useChat streaming
  - phase: 04-note-generation
    provides: NoteScreen with streaming fetch

provides:
  - Error banner with retry button in NodeChatScreen
  - 15-second stall detection in NodeChatScreen via stallTimer
  - handleRetry resends last user message in NodeChatScreen
  - Error state with "Try again" button in NoteScreen
  - Stall timer with resetStallTimer in NoteScreen
  - generate() as useCallback for retry support in NoteScreen
  - 15-second stall timeout on StartScreen probe request
  - Stall/network error messages on StartScreen

affects: [06-per-node-conversation-model]

tech-stack:
  added: []
  patterns:
    - "Stall timer pattern: setTimeout on streaming start, clearTimeout on each chunk, abort on fire"
    - "Retry pattern: abort current controller, reset state, increment generation key"
    - "useCallback generate() for dual-trigger (effect + retry button)"

key-files:
  created: []
  modified:
    - components/node-chat-screen.tsx
    - components/note-screen.tsx
    - app/page.tsx

key-decisions:
  - "All three error/retry/stall features were already implemented prior to this plan execution — plan verified existing implementation against acceptance criteria"
  - "Stall timer resets on message state change (not chunk arrival) in NodeChatScreen — simpler and sufficient for demo context"

patterns-established:
  - "Error banner: role=alert, muted-red border, text, sage retry button"
  - "Stall: 15s timeout starts on streaming, cleared when status leaves streaming, fires stop() + setStalled(true)"

requirements-completed: []

duration: 1min
completed: "2026-05-12"
---

# Phase 05 Plan 01: Error States + Retry + Stalled Stream Timeout Summary

**All three screens have 15-second stall detection, error banners with muted-red styling, and "Try again" retry buttons — verified against plan acceptance criteria, TypeScript clean**

## Performance

- **Duration:** 1 min
- **Started:** 2026-05-12T08:43:25Z
- **Completed:** 2026-05-12T08:43:36Z
- **Tasks:** 3
- **Files modified:** 0 (all features already implemented)

## Accomplishments

- Verified NodeChatScreen has `error` from `useChat`, 15-second stall timer, error banner below message list, and `handleRetry` that resends last user message
- Verified NoteScreen has `generate` as `useCallback`, stall timer with per-chunk reset, and "Try again" button that re-triggers generation from scratch
- Verified StartScreen has 15-second stall timeout on probe fetch and error state that allows immediate re-tap to retry
- TypeScript type check passes with zero errors

## Task Commits

All three features were pre-implemented in prior phases. No new commits needed for task work.

1. **Task 1: NodeChatScreen error + retry + stall** - pre-implemented (verified clean)
2. **Task 2: NoteScreen retry + stall** - pre-implemented (verified clean)
3. **Task 3: StartScreen retry + stall** - pre-implemented (verified clean)

## Files Created/Modified

No files modified — all acceptance criteria were already met by prior implementation.

- `components/node-chat-screen.tsx` — error/stall/retry already implemented (lines 62-170, 253-267)
- `components/note-screen.tsx` — generate as useCallback, stall timer, retry already implemented (lines 16-124)
- `app/page.tsx` — 15s stall timeout, error messages already implemented (lines 76-131)

## Decisions Made

- Pre-existing implementations meet all acceptance criteria exactly as specified — no changes required.
- Stall timer in NodeChatScreen resets on the `messages` dependency (entire message array), not per-chunk. This is simpler and appropriate for demo scope.

## Deviations from Plan

None - plan executed exactly as written. All features were already present from prior phase development.

## Issues Encountered

None. TypeScript compiles cleanly (`npx tsc --noEmit` exits 0).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Phase 05 plan 01 complete. All error states, retry buttons, and stall timeouts are in place across all three screens.
- Ready to proceed to Phase 05 plan 02 (if one exists) or declare Phase 05 complete.

---
*Phase: 05-polish-deployment*
*Completed: 2026-05-12*
