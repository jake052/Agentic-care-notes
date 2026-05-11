# Roadmap: PHP — Agentic Care Notes

## Overview

Five phases that build the demo vertically: the AI backbone first (testable with curl before any UI exists), then a working chat screen with all iOS constraints solved early, then the timetable state machine that orchestrates the full session flow, then note generation, and finally deployment hardening. Each phase delivers a capability that can be demoed end-to-end.

## Phases

- [x] **Phase 1: Scaffold + AI Backbone** - Next.js project, SessionContext, /api/chat route working end-to-end with curl (completed 2026-05-11)
- [x] **Phase 2: Core Chat Experience** - NodeChatScreen wired to /api/chat with streaming, typing indicator, iOS keyboard fix, node completion signal (completed 2026-05-11)
- [x] **Phase 3: Timetable + Session Flow** - Timetable screen, node card states, phase transitions, handover screen (completed 2026-05-11)
- [x] **Phase 4: Note Generation** - /api/report route, NoteScreen with streaming plain-text output, clipboard copy (completed 2026-05-11)
- [x] **Phase 5: Polish + Deployment** - Error states, mobile abort/retry, rate limiting, Vercel deploy, pre-demo validation (completed 2026-05-11)

## Phase Details

### Phase 1: Scaffold + AI Backbone
**Goal:** The project is scaffolded with correct v6 types and the /api/chat route streams a conversation end-to-end — testable with curl before any UI exists.
**Mode:** mvp
**Depends on:** Nothing (first phase)
**Requirements:** SESS-01, SESS-02, SESS-03, SESS-04, NODE-01, NODE-11, TECH-05
**Success Criteria** (what must be TRUE):
  1. A curl POST to /api/chat returns a streaming response with AI text chunks and a `data-node-status` part on the final turn — no text-embedded JSON
  2. The SessionContext type compiles cleanly with the custom UIMessage extension for `data-node-status`
  3. The start screen shows a pre-populated name and shift type that the worker can edit and submit with one tap
  4. "Start new session" clears all context state and returns to the start screen
  5. The in-memory session counter increments on session start and rejects requests beyond 50/day
**Plans:** 3/3 plans complete
- [x] 01-01-PLAN.md — Project scaffold, Tailwind brand tokens, fonts, shared types
- [x] 01-02-PLAN.md — /api/chat route with streaming, completeNode tool, rate limiting
- [x] 01-03-PLAN.md — SessionContext + Start screen + first POST to /api/chat
**UI hint**: yes

### Phase 2: Core Chat Experience
**Goal:** A worker can have a complete AI-guided conversation for one node — streaming responses, typing indicator, iOS keyboard handled, and node completion correctly detected.
**Mode:** mvp
**Depends on:** Phase 1
**Requirements:** NODE-02, NODE-03, NODE-04, NODE-05, NODE-06, NODE-07, NODE-08, NODE-09, NODE-10, TECH-02, TECH-03, TECH-04
**Success Criteria** (what must be TRUE):
  1. Opening question appears instantly (pre-loaded, not generated) when the node chat opens
  2. AI responses stream word-by-word; a typing indicator (three-dot animation) is visible between send and first token
  3. On a real iPhone, the chat input is visible and usable above the keyboard — the keyboard does not cover it
  4. The AI asks only one question per turn, uses the person's name, and follows observation-before-interpretation order
  5. After 7 exchanges the AI wraps up automatically; "Done" marks the node complete and returns to timetable; "Back" saves partial progress
**Plans:** 3 plans
- [x] 02-01-PLAN.md — Foundation tokens: sage-tint Tailwind color, .chat-typing-dot keyframes in globals.css, OPENING_QUESTIONS constants module
- [x] 02-02-PLAN.md — SessionContext navigation extension (currentScreen, activeNodeId, navigateTo), PlaceholderTimetableScreen stub, HomeRouter refactor of app/page.tsx
- [x] 02-03-PLAN.md — NodeChatScreen component (streaming, typing indicator, completion detection, Done/Back, iOS keyboard fix) wired into HomeRouter chat branch
**UI hint**: yes

### Phase 3: Timetable + Session Flow
**Goal:** A worker can navigate the full session loop — timetable → node chat → back to timetable — across all three nodes, then proceed to the handover screen.
**Mode:** mvp
**Depends on:** Phase 2
**Requirements:** TIME-01, TIME-02, TIME-03, TIME-04, TIME-05, HAND-01, HAND-02, HAND-03
**Success Criteria** (what must be TRUE):
  1. The timetable shows three node cards (Personal Care, Meals, Activities) each displaying their current status (incomplete / in-progress / complete) with a visible tick on completed nodes
  2. Tapping a completed node card opens a read-only view of that node's transcript
  3. "Generate note" button appears only after at least one node is complete
  4. Tapping "Generate note" navigates to the handover screen with a single question; the worker can submit an answer or skip
**Plans:** 2 plans
- [x] 03-01-PLAN.md — TimetableScreen with status-aware node cards, shared types, HomeRouter wiring
- [x] 03-02-PLAN.md — TranscriptScreen, HandoverScreen, PlaceholderNoteScreen, full session loop
**UI hint**: yes

### Phase 4: Note Generation
**Goal:** A worker can generate and copy a complete, plain-text care note from all node conversations and the handover answer.
**Mode:** mvp
**Depends on:** Phase 3
**Requirements:** NOTE-01, NOTE-02, NOTE-03, NOTE-04, NOTE-05, NOTE-06, NOTE-07, NOTE-08, NOTE-09
**Success Criteria** (what must be TRUE):
  1. The generated note streams progressively (text appears as it generates — no spinner-then-full-text)
  2. The note is plain text with no markdown — no asterisks, no headers — safe to paste into any care system
  3. The note follows TARP structure, uses the person's name throughout (never "client" or "resident"), marks worker assessments with "Worker's assessment:", and notes unrecorded nodes as "Not recorded this shift:"
  4. Tapping "Copy" on first tap (synchronous, no await before writeText) copies the note to clipboard; a "Copied!" confirmation is shown for 2–3 seconds
**Plans:** 2 plans
- [x] 04-01-PLAN.md — Report prompt builder + /api/report streaming route (TARP structure, Zod validation)
- [x] 04-02-PLAN.md — NoteScreen component (streaming display, clipboard copy, toast) + HomeRouter wiring
**UI hint**: yes
**Completed:** 2026-05-11

### Phase 5: Polish + Deployment
**Goal:** The app is deployed to a live Vercel URL, handles failure gracefully on mobile networks, and passes a full pre-demo run-through on a real iPhone on cellular.
**Mode:** mvp
**Depends on:** Phase 4
**Requirements:** TECH-01, TECH-06, TECH-07
**Success Criteria** (what must be TRUE):
  1. Every API failure (chat and report routes) shows a visible error message with a "Try again" button — no silent failures
  2. A stalled stream on mobile auto-aborts after 15 seconds and offers retry
  3. The app is live at a Vercel URL; both /api/chat and /api/report have `maxDuration = 30` and stream correctly in production
  4. A full demo run on a real iPhone on cellular (Personal Care → Meals → Activities → Generate note → Copy) completes without crashes, keyboard issues, or invisible tap targets
**Plans:** 2 plans
- [x] 05-01-PLAN.md — Error states, retry buttons, and stalled-stream timeout across all screens
- [x] 05-02-PLAN.md — Vercel deployment + production validation
**UI hint**: yes
**Completed:** 2026-05-11
**Production URL:** https://php-care-notes.vercel.app

## Progress

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Scaffold + AI Backbone | 3/3 | Complete   | 2026-05-11 |
| 2. Core Chat Experience | 3/3 | Complete | 2026-05-11 |
| 3. Timetable + Session Flow | 2/2 | Complete | 2026-05-11 |
| 4. Note Generation | 2/2 | Complete | 2026-05-11 |
| 5. Polish + Deployment | 2/2 | Complete | 2026-05-11 |
