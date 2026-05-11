# Phase 1: Scaffold + AI Backbone - Context

**Gathered:** 2026-05-11
**Status:** Ready for planning

<domain>
## Phase Boundary

Scaffold the Next.js project with correct Vercel AI SDK v6 types, implement a
SessionContext that covers the full session shape, and wire up `/api/chat` so it
streams AI text + `data-node-status` typed data parts — all testable with curl
before any chat UI exists. The start screen (pre-populated demo scenario,
editable name/shift type, one-tap start, full reset) is also in scope.

No NodeChatScreen, no timetable, no note generation — those are Phases 2–4.

</domain>

<decisions>
## Implementation Decisions

### Rate Limiting (TECH-05)

- **D-01:** Session counter increments on the **first `/api/chat` message**. Client
  passes a `newSession: true` flag on the first turn of each new session. No
  separate `/api/session/start` endpoint required.
- **D-02:** When the 50/day limit is hit, `/api/chat` returns **HTTP 429** with a
  plain-text error message. The client shows a visible error (aligns with
  TECH-06 error handling in Phase 5).
- **D-03:** Counter resets at **UTC midnight** automatically. Counter tracks the
  current UTC date alongside the count; a new date invalidates the old count.

### Completion Signal Logic (NODE-01 + NODE-11)

- **D-04:** The AI uses a **hybrid depth strategy**: the system prompt includes the
  current exchange number and max (7). The AI concludes early when it has
  enough information (quiet shift = 2–3 exchanges), or automatically wraps at
  the hard cap. This directly implements NODE-01 (depth-adaptive) and NODE-04
  (hard cap).
- **D-05:** The AI triggers the `data-node-status` signal by **calling a
  `completeNode()` tool**. When the tool is invoked, the server writes
  `{ type: 'data-node-status', value: { status: 'complete' } }` via
  `createUIMessageStream`. No text-embedded JSON, no server-side inference from
  counts — the AI makes the explicit decision (NODE-11).
- **D-06:** The system prompt for every `/api/chat` call injects: **person name,
  node type (e.g. "Personal Care"), current exchange number, max exchanges (7)**.
  This is the minimum context the AI needs to self-regulate depth and call
  `completeNode()` at the right time.

### Per-Node Conversation State (SessionContext)

- **D-07:** SessionContext holds a **messages array per node** (`nodeMessages: Record<NodeId, UIMessage[]>`). A single `useChat` instance in NodeChatScreen (Phase 2) is initialised with the active node's messages on open. On exit, messages are written back to context. Clean separation — no multi-instance hook complexity.
- **D-08:** Full session shape in context:
  ```ts
  {
    personName: string
    shiftType: string
    nodeStatuses: Record<NodeId, 'incomplete' | 'in-progress' | 'complete'>
    nodeMessages: Record<NodeId, UIMessage[]>
    handoverAnswer: string | null
  }
  ```
  This covers everything Phases 3 and 4 need without prop-drilling.
- **D-09:** UIMessage is **extended with a custom `DataNodeStatusPart` type**:
  ```ts
  type DataNodeStatusPart = { type: 'data-node-status'; status: 'complete' | 'in-progress' }
  type AppUIMessage = UIMessage & { parts: (UIMessage['parts'][number] | DataNodeStatusPart)[] }
  ```
  SessionContext and NodeChatScreen use `AppUIMessage` throughout. Aligns with
  v6 typed data parts pattern from CLAUDE.md.

### Claude's Discretion

- Demo pre-population defaults (person name and shift type shown on the start
  screen) — planner chooses values that sound realistic for a disability care
  demo (e.g. "Sarah Mitchell", "Morning shift").
- Exact `completeNode` tool schema (parameter names, return shape) — planner
  formalises this.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project Requirements & Stack
- `.planning/REQUIREMENTS.md` — Full v1 requirement list with IDs (SESS-01–04, NODE-01, NODE-11, TECH-05). Phase 1 owns: SESS-01, SESS-02, SESS-03, SESS-04, NODE-01, NODE-11, TECH-05.
- `.planning/ROADMAP.md` — Phase 1 success criteria and phase ordering. Critical warnings: do NOT use `---JSON---` text-parsing for node completion; build `/api/chat` and test with curl before building NodeChatScreen.
- `CLAUDE.md` — Fixed tech stack (Next.js 15, Vercel AI SDK v6 `useChat`, `@ai-sdk/anthropic`, Tailwind, Zod), breaking-change table for v5→v6 migration, key API patterns for `useChat`, `createUIMessageStream`, and `data-node-status` injection.

### Vercel AI SDK v6 Specifics (from CLAUDE.md)
- `useChat` uses `sendMessage()`, manual input state, `message.parts` array (not `message.content`)
- `convertToModelMessages()` is async — must be awaited
- `createUIMessageStream` + `writer.write({ type: 'data-*' })` replaces `StreamData`
- `generateObject`/`streamObject` deprecated in v6 — use `streamText` + `Output.object()`
- No `export const runtime = 'edge'` — Node.js runtime only
- `maxDuration = 30` on route handler

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- None — greenfield project. No existing components, hooks, or utilities.

### Established Patterns
- None yet. Phase 1 sets the baseline patterns that all downstream phases follow:
  the SessionContext shape (D-07, D-08), the `AppUIMessage` type (D-09), and
  the `/api/chat` streaming pattern (D-05, D-06).

### Integration Points
- `/api/chat` is the single AI endpoint for all node conversations in Phases 1–3.
  Phase 2 wires `useChat` to it; Phase 3 passes `nodeId` context; Phase 4
  introduces a separate `/api/report` route.
- `SessionContext` is the central state store. Every screen (start, node chat,
  timetable, handover, note) reads from and writes to it.

</code_context>

<specifics>
## Specific Ideas

- The `completeNode()` tool is a no-op from the server's perspective — its
  only purpose is to give the AI a clean mechanism to signal "I'm done" without
  embedding anything in the text stream.
- The `newSession: true` flag on the first `/api/chat` turn should be in the
  request body (not a query param), to keep it out of server logs.

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 1-Scaffold + AI Backbone*
*Context gathered: 2026-05-11*
