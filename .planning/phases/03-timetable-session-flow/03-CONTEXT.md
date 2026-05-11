# Phase 3: Timetable + Session Flow - Context

**Gathered:** 2026-05-11
**Status:** Ready for planning

<domain>
## Phase Boundary

Build the real timetable screen and the handover screen, replacing the Phase 2 placeholder. The timetable shows all three activity nodes with live status, lets the worker open any node for chat, view completed node transcripts read-only, and proceed to a handover screen once at least one node is complete. Phase 3 completes the full session flow loop: start → timetable → chat → timetable → handover → (Phase 4: note generation).

Requirements in scope: TIME-01, TIME-02, TIME-03, TIME-04, TIME-05, HAND-01, HAND-02, HAND-03.
Not in scope: note generation (Phase 4), error states / deployment (Phase 5).

</domain>

<decisions>
## Implementation Decisions

### Timetable Screen

- **Replace** `components/placeholder-timetable-screen.tsx` entirely — do not extend the stub.
- Three node cards, each showing: node label, status badge (incomplete / in-progress / complete), and a visible tick icon on completed nodes.
- Node card tap behaviour:
  - **incomplete / in-progress:** opens NodeChatScreen (navigateTo('chat', nodeId)) — same as Phase 2.
  - **complete:** opens a read-only transcript view (TIME-04). This is a new screen or modal showing the stored messages for that node. Worker can dismiss back to timetable.
- "Generate note" button: appears only when `Object.values(nodeStatuses).some(s => s === 'complete')`. Disabled/hidden otherwise.
- Tapping "Generate note" navigates to the handover screen.

### Read-Only Transcript View

- A new screen (currentScreen: 'transcript') or a modal overlay on the timetable.
- Shows the stored `nodeMessages[nodeId]` as read-only chat bubbles — same visual style as NodeChatScreen but with no input bar.
- Header shows node name + a Back button to return to timetable.
- Decision: use a new currentScreen value ('transcript') for simplicity, with activeNodeId set to identify which node.

### Handover Screen

- Single screen with one question: "Is there anything you'd like to hand over to the next shift?" (HAND-01).
- A multiline textarea for the answer (HAND-02).
- Two buttons: "Submit & Generate note" (primary) and "Skip — just generate" (secondary) (HAND-03).
- Submit saves the answer to `session.setHandoverAnswer(answer)`, then navigates to 'note' screen (Phase 4 will render NoteScreen; Phase 3 uses a placeholder).
- Skip sets handoverAnswer to null and navigates to 'note' screen.

### Session Context Updates

- Add `currentScreen` values: 'transcript' and 'handover' (and 'note' placeholder for Phase 4).
- Full screen type: `'start' | 'chat' | 'timetable' | 'transcript' | 'handover' | 'note'`.
- navigateTo already supports (screen, nodeId?) — no API change needed, just widen the screen type.

### Navigation Flow

```
Start → Timetable → [tap node] → Chat → [Done/Back] → Timetable
                   → [tap complete node] → Transcript → [Back] → Timetable
                   → [Generate note] → Handover → [Submit/Skip] → Note (Phase 4 placeholder)
```

### Claude's Discretion

- Timetable layout: vertical card stack (matching the placeholder's approach) vs. a more visual layout. Vertical cards are simpler and match the mobile-first constraint.
- Handover screen styling: follow the same card/form pattern as the Start screen.
- Read-only transcript: reuse bubble styles from NodeChatScreen. No input bar, no typing indicator.
- "Generate note" button position: below the node cards, always visible area (not hidden by scroll).

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `lib/session-context.tsx` — `useSession()` with navigateTo(screen, nodeId), nodeStatuses, nodeMessages, setHandoverAnswer, all the building blocks
- `lib/types.ts` — `NodeId`, `NodeStatus`, `AppUIMessage`, `NODE_IDS`, `SessionState` (includes handoverAnswer)
- `components/node-chat-screen.tsx` — Message bubble styling (user: sage-tint bg, AI: white card) can be extracted or duplicated for read-only transcript view
- `components/placeholder-timetable-screen.tsx` — Will be replaced, but NODE_LABELS pattern reused
- `app/page.tsx` — HomeRouter dispatches on currentScreen; needs new branches for 'transcript', 'handover', 'note'
- `tailwind.config.ts` — All brand tokens available (cream, bark, walnut, stone, pampas, sage, sage-tint, muted-red)
- `app/globals.css` — Chat typing dot animation (not needed in Phase 3 but present)

### Established Patterns
- Client components use `'use client'` at the top
- State via `useSession()` — no prop drilling
- Screen components live in `components/` directory
- 44px minimum tap targets (TECH-04)
- Mobile-first: max-w-sm mx-auto containers
- Brand fonts: Alegreya serif for headings, DM Sans for body

### Integration Points
- `lib/session-context.tsx` — widen `currentScreen` type union
- `app/page.tsx` — add HomeRouter branches for transcript, handover, note
- `components/placeholder-timetable-screen.tsx` — replace with real timetable
- `lib/types.ts` — possibly add shared NODE_LABELS constant (WR-03 from Phase 2 review)

</code_context>

<specifics>
## Specific Ideas

- The PlaceholderTimetableScreen already has NODE_LABELS and basic card layout. The real timetable builds on this pattern but adds status badges, read-only transcript tap, and the Generate note button.
- SessionContext already stores `handoverAnswer: string | null` — the field exists, Phase 3 just needs to set it from the handover screen.
- Read-only transcript can filter out data-part-only messages (same `text.length === 0` skip as NodeChatScreen).
- The "Generate note" placeholder screen can be minimal — just "Note generation coming in Phase 4" with a Back button. Phase 4 replaces it.

</specifics>

<deferred>
## Deferred Ideas

- Note generation / streaming plain-text output — Phase 4
- Error states, retry buttons — Phase 5
- Vercel deployment — Phase 5

</deferred>
