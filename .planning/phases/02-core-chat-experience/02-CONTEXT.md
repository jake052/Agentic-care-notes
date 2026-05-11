# Phase 2: Core Chat Experience - Context

**Gathered:** 2026-05-11
**Status:** Ready for planning

<domain>
## Phase Boundary

Build NodeChatScreen — the AI-guided conversation view for a single activity node. Covers streaming chat UI, typing indicator, iOS keyboard handling, opening question pre-load, and node completion detection via `data-node-status` typed data parts. Phase 2 uses a placeholder timetable stub for Done/Back navigation; Phase 3 wires in the real timetable.

Requirements in scope: NODE-02 through NODE-10, TECH-02, TECH-03, TECH-04.
Not in scope: timetable screen (Phase 3), note generation (Phase 4), full session flow (Phase 3).

</domain>

<decisions>
## Implementation Decisions

### Navigation & Screen Flow

- State-based rendering via SessionContext — no Next.js router, no URLs. Screens are conditional renders gated on session state (e.g., `currentScreen: 'start' | 'chat' | 'timetable'`).
- Phase 2 includes a minimal placeholder timetable screen (stub) so Done/Back navigation is testable. Phase 3 replaces the stub with the real timetable.
- Opening questions (NODE-05) live in a constants file — e.g. `OPENING_QUESTIONS: Record<NodeId, string>`. No AI call on node open; the question is displayed immediately from the constant.

### Chat UI Design

- Message bubbles: user messages right-aligned with sage-tinted background, AI messages left-aligned on a white card. Both use DM Sans, consistent with the brand.
- Typing indicator: three bouncing dots, pure CSS animation (`@keyframes bounce` with staggered delays). Shown while `status === 'streaming'` and no text has arrived yet.
- Input area: sticky bottom bar — multiline `<textarea>` that grows up to 3 lines (auto-resize), Send button on the right. Implemented as `position:sticky` inside a `flex-col h-[100dvh]` container with `overflow-y-auto` message list (the Phase 1–decided iOS keyboard fix, TECH-03).

### Node Completion UX

- When AI calls `completeNode` and `data-node-status` part is received: AI message renders normally, then a "Conversation complete" pill appears below the last message, followed by a Done button (sage) and Back button (stone/outline).
- Done button: marks node `complete` in SessionContext, navigates to placeholder timetable screen. No confirmation dialog.
- Back button: always visible in the screen header (not just at completion). Tapping Back saves current messages to `nodeMessages` and sets node status to `in-progress` (or `incomplete` if no messages yet), then returns to timetable.

### Claude's Discretion

- Auto-scroll behaviour: scroll to bottom on new message/token using `scrollIntoView` on the last message element.
- Exchange counter tracking: component tracks exchange count locally; at exchange 7 the AI should self-complete via `completeNode`. The UI does not need to force-stop — the system prompt enforces the cap on the server side.
- Header design: back button (← or ‹) left, node name centred, no other controls.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `lib/session-context.tsx` — `useSession()` hook provides `nodeStatuses`, `nodeMessages`, `setNodeStatus()`, `setNodeMessages()` — all needed by NodeChatScreen
- `lib/types.ts` — `AppUIMessage`, `DataNodeStatusPart` (correctly typed with `data: { status }` nesting), `NodeId`, `MAX_EXCHANGES_PER_NODE`
- `app/api/chat/route.ts` — POST handler, streaming, `data-node-status` parts, rate limiting — Phase 2 consumes this unchanged
- `tailwind.config.ts` — brand tokens (`sage`, `cream`, `bark`, `walnut`, `stone`, `pampas`) all available
- `app/layout.tsx` — `SessionProvider` already wraps the app, fonts loaded

### Established Patterns
- Client components use `'use client'` at the top; server components do not
- State is managed via `useSession()` — no prop drilling
- API calls go to `/api/chat` with `{ messages, newSession?, nodeId, personName, exchangeNumber }`
- `AppUIMessage` extends `UIMessage` — use `useChat` from `@ai-sdk/react` with `AppUIMessage` type
- `status === 'streaming'` replaces `isLoading` (AI SDK v6)
- `sendMessage({ text })` replaces `handleSubmit` + `append` (AI SDK v6)
- Input state is manual (`useState`) — `useChat` does not manage input

### Integration Points
- `app/page.tsx` — currently the Start screen; needs to be extended (or replaced with a router component) to render NodeChatScreen when `currentScreen === 'chat'`
- `lib/session-context.tsx` — needs a `currentScreen` or `activeNodeId` field added to support navigation
- `app/api/chat/route.ts` — no changes needed

</code_context>

<specifics>
## Specific Ideas

- iOS keyboard fix is locked: `flex-col h-[100dvh]` container, `overflow-y-auto` message list, `position:sticky` input bar at the bottom. Do NOT use `position:fixed` — it breaks on iOS Safari when the keyboard appears.
- The `data-node-status` part from the server has shape `{ type: 'data-node-status', data: { status: 'complete' | 'in-progress' } }` — access via `part.data.status` (not `part.status`).
- Opening question for each node must display as the first "AI" message instantly when the chat opens — before any user input. It is NOT sent to the API; it is a synthetic pre-loaded message seeded into the initial messages array.

</specifics>

<deferred>
## Deferred Ideas

- Tapping a completed node to view read-only transcript — Phase 3 (TIME-04)
- Multiple simultaneous nodes / timetable state machine — Phase 3
- Note generation — Phase 4

</deferred>
