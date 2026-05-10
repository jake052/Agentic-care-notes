# Research Summary — PHP Agentic Care Notes

**Synthesized:** 2026-05-11
**From:** STACK.md, FEATURES.md, ARCHITECTURE.md, PITFALLS.md, PROJECT.md

---

## Stack (confirmed)

Verified against npm registry and official docs — do not substitute versions.

| Package | Version | Notes |
|---------|---------|-------|
| `ai` | `^6.0.177` | Core SDK — `streamText`, `createUIMessageStream`, `UIMessage` |
| `@ai-sdk/react` | `^3.0.179` | `useChat` hook |
| `@ai-sdk/anthropic` | `^3.0.76` | Anthropic provider |
| `zod` | `^3.x` | Schema validation |
| `next` | `15.x` | App Router |

**The major version split is intentional.** `ai@6` and `@ai-sdk/*@3` are correct together — not a mismatch.

**Model string:** `claude-sonnet-4-6` — dateless snapshot, not an alias.

**Critical v5/v6 API changes that will break code copied from older tutorials:**

- `useChat` input is **not managed by the hook** — use `useState('')` + `sendMessage({ text: input })`
- `sendMessage()` replaces both `handleSubmit` and `append`
- `message.content` (string) is gone — use `message.parts` (typed array)
- `isLoading` boolean is gone — use `status === 'streaming'`
- `StreamData` class is removed — use `createUIMessageStream` + `writer.write({ type: 'data-*' })`
- `convertToCoreMessages()` is gone — use `await convertToModelMessages()` (now async)
- `CoreMessage` type is gone — use `ModelMessage`
- `system` param still correct in v6 — do NOT use `instructions` (that is a v7 change)
- `generateObject`/`streamObject` deprecated — use `streamText` with `Output.object()`

**Vercel / Next.js 15 specifics:**
- `export const maxDuration = 30` required on every streaming route handler
- Use Node.js runtime (default) — do NOT set `export const runtime = 'edge'`
- `params` and `searchParams` in page components are now Promises — always `await` them
- `fetch()` and GET routes are no longer cached by default in Next.js 15

---

## Must-Know Architecture Decisions

### 1. Session state lives in React Context, not per-component

A `SessionContext` holds all session state: phase enum, active node ID, per-node message arrays, session metadata, handover text, and the generated note. Every screen reads from and writes to this context. No prop-drilling, no global state library needed.

```
sessionPhase: 'start' | 'timetable' | 'node-chat' | 'handover' | 'note' | 'done'
```

The session is linear and deterministic. A plain `useState` typed union is sufficient — XState is overkill for 6 states.

### 2. Three separate `useChat` instances, messages lifted to context

`useChat` manages one conversation at a time. The correct pattern for 3 independent node conversations:

- Mount one `useChat` inside `NodeChatScreen`, scoped to `activeNodeId`
- Initialise it with stored messages from context (`messages: storedMessages`)
- On each turn, sync updated messages back to context via `useEffect`
- When the worker re-enters a node, restore from context

The v5 `id` parameter no longer creates a global shared registry — it does NOT auto-sync across components. Explicit context storage is required.

### 3. Node completion via typed data parts, not embedded JSON text-parsing

The PROJECT.md spec describes embedding `---JSON---\n{ "node_complete": true }` in the LLM's text response. Do not implement this. It is fragile (partial chunks corrupt the parse), deprecated by the SDK, and will produce false-positive completions.

The correct v5/v6 pattern:
- Server: use `createUIMessageStream` + `writer.write({ type: 'data-node-status', data: { node_complete: true } })` inside `onFinish`
- Client: read from `message.parts` or the `onData` callback — never parse raw text chunks

This also requires a custom TypeScript type extension for `UIMessage` to type the `data-node-status` part.

### 4. Two separate API routes with different streaming primitives

- `/api/chat` — per-node conversation, uses `createUIMessageStream` + `toUIMessageStreamResponse()` (supports custom data parts alongside text)
- `/api/report` — one-shot note generation, uses plain `streamText` + `toTextStreamResponse()` (no data parts needed, simpler)

The report route should NOT use `useChat` on the client. Consume it with a plain `fetch` + `ReadableStream` reader appending chunks to a `useState` string.

### 5. In-memory rate limiting is demo-adequate but not production-grade

A module-level counter in the route handler persists across warm invocations but resets on cold starts and does not cross instances. For a controlled demo environment with 1–3 concurrent users, this is acceptable. Apply it at session start (first request), not per-message. Document the limitation in code.

---

## Table Stakes Features

The demo breaks visibly if any of these are missing:

- **Streaming token output** — word-by-word via `useChat`, not block-on-complete
- **Typing indicator** — three-dot animation between send and first token; absence reads as crash
- **Auto-scroll to latest message** — viewport follows the stream; guard with `isAtBottom` check to avoid fighting the user mid-scroll
- **Locked input during generation** — `disabled={status !== 'ready'}` on input and button; prevents double-sends
- **iOS keyboard handling** — `100dvh` + `position: sticky` on input (never `position: fixed`); without this the input is hidden under the keyboard on iPhone
- **44px minimum tap targets** — all node cards, send button, copy button; test on a real device, not DevTools simulation
- **Node completion state visible** — completed nodes show a tick/done state on the timetable; the state machine is invisible otherwise
- **Plain-text note output** — zero markdown in the generated note; asterisks in a pasted note kill the demo
- **Copy to clipboard on iOS Safari** — must be triggered synchronously in the tap handler, not inside an async chain; awaiting before calling `writeText()` causes silent `NotAllowedError` in Safari
- **Visual copy confirmation** — "Copied!" button state for 2–3 seconds; without it users tap multiple times
- **Error state with retry** — every API failure must show a visible message + "Try again" button calling `reload()`; silent failures look like crashes to investors

---

## Top Pitfalls to Avoid

These are the highest-probability failure points ordered by impact:

### 1. Parsing the node_complete signal from streaming chunks (not `onFinish`)

Partial chunks containing `{"node_complete":t` before the full JSON arrives will throw or parse incorrectly, flipping the node done prematurely or silently dropping the signal. Only parse from `onFinish` where the full text is available. Better: use the typed data parts approach above and avoid text-parsing entirely.

### 2. Using old AI SDK API patterns (v3/v4)

`CoreMessage`, `convertToCoreMessages`, `StreamData`, `append`, `handleSubmit`, `isLoading`, `message.content` — all removed or renamed. One missed import breaks the entire route at runtime with a cryptic error. Run `npx @ai-sdk/codemod v6` immediately after install. Check the version selector in any documentation — the default shown is often v4 or v5.

### 3. iOS Safari keyboard covers the chat input

`position: fixed` on the input bar does not work in iOS Safari — the keyboard overlays it. Use `display: flex; flex-direction: column; height: 100dvh` on the page container, with the message list as `flex: 1; overflow-y: auto` and the input as `position: sticky; bottom: 0`. This is a layout-level decision; retrofitting it later breaks everything.

### 4. AI asks compound questions

Without an explicit constraint, Claude asks "How did the meal go, and did Marcus need assistance?" Workers answer one part; the AI re-asks the other; the conversation runs long and feels broken. Add to every node's system prompt: "Ask only one question per response. Never combine questions with 'and' or 'or'."

### 5. Name hallucination in the generated note

Claude will silently corrupt or drop the participant's name if it appears only in the initial session context and not in each per-request system prompt. Inject the name in a structured field in every system prompt: `Person's name: {{name}}. Always use this exact name.`

### 6. Cold start latency on the first demo request

Vercel Hobby functions cold-start after idle periods. The first request of the demo can take 2–4 seconds before streaming begins, which looks broken. Send a warm-up request 2–3 minutes before presenting. Keep the route bundle small — import only what the route needs at the top level.

**Also watch for:**
- SSE stream stalls on mobile networks — implement 15s client-side abort with retry
- Anthropic API rate limits on a fresh or heavily-tested key — use a dedicated demo key, separate from the dev key
- Route handler not returning the stream response — `return result.toUIMessageStreamResponse()` must be the final statement; assigning it to a variable and returning something else produces an empty 200

---

## Build Order Recommendation

This sequence respects the dependency chain confirmed in ARCHITECTURE.md. Each step is testable before the next begins.

**1. Project scaffolding + type definitions**
Create the Next.js 15 app, install all packages, define `SessionContext` shape and the custom `UIMessage` type extension for `data-node-status`. Nothing else can be type-checked until the types exist.

**2. `/api/chat` route**
Build and test with curl/Postman before touching any UI. Confirm: streaming works, `node_complete` data part appears in `onFinish`, system prompt enforces one-question-per-turn and observation-before-interpretation model. Establish the hard 7-exchange cap here.

**3. `NodeChatScreen` + `useChat` wiring**
Wire up one node conversation end-to-end: stream renders, input locks during generation, error state shows, typing indicator works, `data-node-status` part received and interpreted correctly. Implement iOS keyboard layout (`100dvh` + sticky) at this step — changing it later is expensive.

**4. `TimetableScreen` + session state machine**
Now that `NodeChatScreen` works, build the timetable with node cards (completed/incomplete states), the phase transitions, and the handover unlock guard. Test the full `start → timetable → node-chat → timetable` loop with all 3 nodes.

**5. `HandoverScreen`**
Single text input, stores to context, advances phase. Minimal.

**6. `/api/report` route**
Build and test with curl/Postman. Confirm: note is plain text (no markdown), uses TARP or DARE structure, uses person's name correctly, streams progressively, `maxTokens: 600` produces a complete note.

**7. `NoteScreen` + clipboard**
Consume the report stream with a plain fetch reader. Implement the copy button with synchronous clipboard write (no `await` before `writeText()`). Add the "Copied!" state.

**8. Rate limiting + deployment**
Add the in-memory session counter to `/api/chat` (or a dedicated `/api/session/start`). Deploy to Vercel — verify Fluid Compute is enabled, `maxDuration = 30` is set on both routes, check function logs for cold start behaviour.

**9. Pre-demo validation**
Test on a real iPhone on cellular (not WiFi). Send a warm-up request before presenting. Use a dedicated API key. Run a full "noteworthy event" scenario and a "quiet shift" scenario and check the note quality against the TARP framework.

---

## Open Questions

These were not fully resolved by research and need answers before or during planning:

1. **How does the AI recognise a "noteworthy event" to go deeper?** The depth-adaptive model requires the AI to ask more questions for significant events vs. routine care. What signals in the conversation trigger deeper questioning? This is the core prompt engineering challenge — needs experimentation, not just a spec decision.

2. **Exact node_complete criteria in the prompt** — "Has asked about what happened, how the person responded, and any concerns" is a starting point, but needs testing against edge cases (worker gives one-word answers; worker volunteers everything upfront in the first message).

3. **Report prompt input format** — The `/api/report` route receives 3 node transcripts + a handover answer. Should it pass full Q&A transcripts, extracted key facts only, or a summary-per-node? The choice affects note quality and token cost.

4. **TARP vs. DARE for the note structure** — Both are documented in FEATURES.md and both are NDIS-compliant. The report system prompt must commit to one. Decide before building the report route.

5. **Rate limit scope** — Should the 50-session/day counter increment on the first chat message, or on a dedicated `/api/session/start` call? A dedicated endpoint is cleaner (single increment point, clearer error handling) but adds a round-trip. Decide before building the chat route.

6. **Demo fallback plan** — PITFALLS.md recommends a pre-recorded "canned demo" as a fallback if the live API fails. Is a recording needed, or is a graceful error state + retry sufficient for the investor context?
