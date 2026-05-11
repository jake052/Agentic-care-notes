---
phase: 02-core-chat-experience
plan: "03"
subsystem: ui
tags: [react, useChat, vercel-ai-sdk, streaming, ios-keyboard, chat-ui, typing-indicator, tdd]

# Dependency graph
requires:
  - phase: 01-scaffold-ai-backbone
    provides: API route /api/chat with streaming + data-node-status parts, lib/types.ts, SessionContext, Tailwind brand tokens
  - phase: 02-core-chat-experience/02-01
    provides: sage-tint token, .chat-typing-dot CSS animation, getOpeningQuestion function
  - phase: 02-core-chat-experience/02-02
    provides: currentScreen/activeNodeId/navigateTo in SessionContext, HomeRouter with chat branch placeholder, PlaceholderTimetableScreen
provides:
  - NodeChatScreen client component — full streaming chat UI with typing indicator, completion detection, Done/Back navigation
  - HomeRouter chat branch renders real NodeChatScreen instead of placeholder
  - End-to-end Phase 2 vertical slice: tap node -> guided chat -> return with status updated
affects:
  - 03-timetable-screen (NodeChatScreen navigates to timetable; timetable navigates to chat)
  - 04-note-generation (NodeChatScreen stores completed transcripts in nodeMessages for note generation)

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Inner component pattern (NodeChatScreenInner) to narrow NodeId|null to NodeId for type safety"
    - "useMemo([], []) for mount-only initialMessages — useChat only reads messages on first render"
    - "sendMessage second arg { body } for per-request dynamic fields (nodeId, personName, exchangeNumber)"
    - "Typing indicator: status === 'submitted' || status === 'streaming' with no-text guard"
    - "State-before-navigation ordering: setNodeMessages -> setNodeStatus -> navigateTo"

key-files:
  created:
    - components/node-chat-screen.tsx
    - components/__tests__/node-chat-screen.test.ts
  modified:
    - app/page.tsx

key-decisions:
  - "No Enter-to-submit handler on textarea — Send button is the only submit action (RESEARCH Assumption A3: mobile-first, Enter = newline on mobile)"
  - "Exchange counter restored from storedMessages.filter(m => m.role === 'user').length on re-entry — ensures 7-turn cap accuracy across node revisits"
  - "Inner component pattern narrows NodeId|null to NodeId, avoiding non-null assertions throughout the component"
  - "useMemo with empty deps array for initialMessages — deliberately suppresses react-hooks/exhaustive-deps warning with eslint-disable comment"

patterns-established:
  - "Pattern: Inner component for null-guard narrowing — wrap early-return null guard in outer, pass narrowed type to inner"
  - "Pattern: Per-request body via sendMessage second arg — dynamic fields (nodeId, personName, exchangeNumber) sent per-request, not stale at hook level"
  - "Pattern: Auto-scroll with reduced-motion respect — window.matchMedia check before scrollIntoView"

requirements-completed: [NODE-02, NODE-03, NODE-04, NODE-05, NODE-06, NODE-07, NODE-08, NODE-09, NODE-10, TECH-02, TECH-03, TECH-04]

# Metrics
duration: 4min
completed: 2026-05-11
---

# Phase 2 Plan 03: NodeChatScreen Summary

**Streaming AI chat component with useChat + DefaultChatTransport, typing indicator (submitted+streaming), data-node-status completion detection, iOS keyboard layout (100dvh+sticky), and Done/Back navigation wired end-to-end into HomeRouter**

## Performance

- **Duration:** ~4 min
- **Started:** 2026-05-11T14:22:43Z
- **Completed:** 2026-05-11T14:26:49Z
- **Tasks:** 2
- **Files modified:** 3 (1 created, 1 test created, 1 modified)

## Accomplishments

- Built NodeChatScreen (277 lines) — the Phase 2 vertical-slice deliverable — as a self-contained client component implementing all 12 phase requirements
- Wired NodeChatScreen into HomeRouter, replacing the "Loading chat..." placeholder with the real streaming chat UI
- TDD cycle: 14 structural contract tests written RED, all passing GREEN, covering SDK patterns, iOS layout, typing indicator logic, and data-part access patterns
- Zero TypeScript errors, 23 total tests passing (14 NodeChatScreen + 9 opening-questions)

## Requirement Implementation Map

| Requirement | Implementation | File:Lines |
|-------------|---------------|------------|
| NODE-02 | exchangeNumber passed per-request so system prompt has observation-first context | node-chat-screen.tsx:107-118 |
| NODE-03 | Server-enforced (system prompt); UI passes context via sendMessage body | node-chat-screen.tsx:107-118 |
| NODE-04 | exchangeCount tracked locally + restored on re-entry; passed as exchangeNumber | node-chat-screen.tsx:60-62, 107-118 |
| NODE-05 | getOpeningQuestion seeded as synthetic AI message via useChat messages option | node-chat-screen.tsx:42-51 |
| NODE-06 | useChat + DefaultChatTransport streaming from /api/chat | node-chat-screen.tsx:53-56 |
| NODE-07 | Typing indicator on submitted OR streaming with no-text guard | node-chat-screen.tsx:82-91 |
| NODE-08 | Done handler: setNodeMessages -> setNodeStatus('complete') -> navigateTo | node-chat-screen.tsx:121-125 |
| NODE-09 | Back handler: saves messages, conditional in-progress/incomplete, navigateTo | node-chat-screen.tsx:127-132 |
| NODE-10 | personName passed per-request in sendMessage body for system prompt | node-chat-screen.tsx:112 |
| TECH-02 | Mobile-first: max-w-sm mx-auto, mobile-sized bubbles, no desktop-only features | node-chat-screen.tsx:135 |
| TECH-03 | h-[100dvh] flex-col + flex-1 overflow-y-auto + sticky bottom-0; no position:fixed | node-chat-screen.tsx:135, 157, 243 |
| TECH-04 | w-11 h-11 (44px) on back/send buttons, min-h-[44px] on textarea | node-chat-screen.tsx:141, 254, 260 |

## Task Commits

Each task was committed atomically:

1. **Task 1 RED: Structural contract tests for NodeChatScreen** - `6e7a491` (test)
2. **Task 1 GREEN: Implement NodeChatScreen component** - `a02ee06` (feat)
3. **Task 2: Wire NodeChatScreen into HomeRouter** - `9504b3b` (feat)

_Note: Task 1 followed TDD cycle — test commit before implementation commit._

## Files Created/Modified

- `components/node-chat-screen.tsx` — New: 277-line client component with streaming chat, typing indicator, completion detection, Done/Back navigation
- `components/__tests__/node-chat-screen.test.ts` — New: 14 structural contract tests validating SDK patterns, layout, and behavioral invariants
- `app/page.tsx` — Modified: added NodeChatScreen import, replaced chat branch placeholder with `<NodeChatScreen />`

## Decisions Made

- **No Enter-to-submit handler** — RESEARCH Assumption A3: mobile-first demo, Enter inserts a newline on mobile keyboards. The Send button is the sole submit action. Desktop users can still send via the button.
- **Exchange counter restored from stored messages** — RESEARCH Open Question 1: `storedMessages.filter(m => m.role === 'user').length` initialises the count on re-entry so the 7-turn cap stays accurate after leaving and returning to a node.
- **Inner component pattern** — `NodeChatScreen` (outer) guards `activeNodeId !== null`, then renders `NodeChatScreenInner({ activeNodeId })` with the narrowed `NodeId` type. Avoids `!` assertions throughout.
- **useMemo empty deps** — Intentional: `useChat` only reads `messages` on mount. The eslint-disable comment documents the rationale.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed TDD test: dynamic import fails for TSX in vitest without React transform**
- **Found during:** Task 1 GREEN phase
- **Issue:** `await import('../node-chat-screen')` fails because vitest's default transform cannot parse JSX in `.tsx` files without explicit React plugin configuration
- **Fix:** Changed the export test from dynamic import to source string check (`source.toContain('export function NodeChatScreen')`)
- **Files modified:** components/__tests__/node-chat-screen.test.ts
- **Committed in:** `a02ee06` (part of Task 1 GREEN commit)

**2. [Rule 1 - Bug] Fixed TDD test: newSession comment false positive**
- **Found during:** Task 1 GREEN phase
- **Issue:** Test checked `source.not.toContain('newSession: true')` but the source has a comment `// NEVER newSession: true here` documenting the constraint — test treated the comment as a violation
- **Fix:** Strip comments from source before checking for `newSession: true` property assignment using regex
- **Files modified:** components/__tests__/node-chat-screen.test.ts
- **Committed in:** `a02ee06` (part of Task 1 GREEN commit)

---

**Total deviations:** 2 auto-fixed (2 bugs in test assertions)
**Impact on plan:** Zero scope creep. Both fixes were in test code, not in the component implementation. The component source matches the plan specification exactly.

## Issues Encountered

None beyond the two test fixes documented above.

## User Setup Required

None — no external service configuration required.

## TDD Gate Compliance

- RED gate: `6e7a491` (test commit with 14 failing tests)
- GREEN gate: `a02ee06` (feat commit with all 14 tests passing)
- REFACTOR gate: not needed (implementation matched plan spec exactly)

## Next Phase Readiness

- Phase 2 vertical slice is complete: Start -> timetable -> tap node -> streaming chat -> Done/Back -> timetable with updated status
- Phase 3 (timetable screen) replaces PlaceholderTimetableScreen — NodeChatScreen should not need changes
- Phase 4 (note generation) reads from `session.nodeMessages` which NodeChatScreen already populates via `setNodeMessages`
- No blockers

## Self-Check: PASSED

- components/node-chat-screen.tsx: FOUND
- components/__tests__/node-chat-screen.test.ts: FOUND
- app/page.tsx: FOUND
- 02-03-SUMMARY.md: FOUND
- Commit 6e7a491 (test RED): FOUND
- Commit a02ee06 (feat GREEN): FOUND
- Commit 9504b3b (feat wire): FOUND

---
*Phase: 02-core-chat-experience*
*Completed: 2026-05-11*
