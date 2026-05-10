# Architecture Research

**Project:** PHP — Agentic Care Notes
**Researched:** 2026-05-11
**Overall confidence:** HIGH (verified against official AI SDK v5 docs and Vercel platform docs)

---

## Component Boundaries

```
SessionPage (React, client component)
  ├── SessionContext (React context — holds all session state)
  │     ├── sessionPhase: 'start' | 'timetable' | 'node-chat' | 'handover' | 'note' | 'done'
  │     ├── activeNodeId: 'personal-care' | 'meals' | 'activities' | null
  │     ├── nodeStates: Map<nodeId, { complete: boolean, messages: UIMessage[] }>
  │     ├── sessionMeta: { personName, shiftType }
  │     ├── handoverText: string
  │     └── generatedNote: string
  │
  ├── StartScreen          → sets sessionMeta, advances to 'timetable'
  ├── TimetableScreen      → shows nodes, tap advances to 'node-chat'
  ├── NodeChatScreen       → renders one node's conversation
  │     └── useChat({ id: activeNodeId, transport: DefaultChatTransport })
  │           — sends messages, receives text + data parts
  │           — on node_complete data part → marks node done, returns to 'timetable'
  ├── HandoverScreen       → single question, stores handoverText
  └── NoteScreen           → calls /api/report, displays result, copy button
```

Data flows in one direction: user action → SessionContext update → correct screen renders. No prop-drilling required. Each node chat is isolated to its own `useChat` instance.

---

## State Management Pattern

### The core problem

`useChat` manages one conversation. The app needs 3 independent node conversations that survive navigation away and back (worker taps a node, returns to timetable, taps a different node, comes back).

### The correct pattern: three separate `useChat` instances, messages lifted to context

In AI SDK v5, each `useChat` call creates an independent local state. The hook accepts an `id` and `messages` prop. The right approach is:

1. Create a `useChat` per node inside `NodeChatScreen` — scoped by `activeNodeId`.
2. On every AI turn, write the updated messages back to `SessionContext` via `onFinish` or a `useEffect` watching `messages`.
3. When the worker re-enters a node, initialise `useChat` with the stored messages from context.

```tsx
// NodeChatScreen.tsx
const { nodeStates, setNodeMessages } = useSessionContext();
const storedMessages = nodeStates[activeNodeId]?.messages ?? [];

const { messages, sendMessage } = useChat({
  id: activeNodeId,                          // unique per node
  messages: storedMessages,                  // restore previous turns
  transport: new DefaultChatTransport({
    api: '/api/chat',
    body: { nodeId: activeNodeId, sessionMeta },
  }),
});

// Sync back to context after each turn
useEffect(() => {
  setNodeMessages(activeNodeId, messages);
}, [messages]);
```

**Why not three always-mounted instances?** No need. Only one node is ever active at a time. Mounting and restoring from stored messages is clean and avoids unnecessary API calls.

**Why not `id`-based sharing from v4?** In AI SDK v5, the `id` parameter no longer creates a global registry of shared instances. Sharing state across components now requires an explicit `Chat` object passed through React Context. For this app, each node needs *independent* state, not shared state — so separate hook calls with stored message initialisation is the right approach, not the `Chat` class pattern.

**Confidence:** HIGH — verified against the v5 migration guide and official docs showing the `messages` initialisation prop.

---

## API Route Design

### /api/chat — streaming, per-node conversation

This route handles one chat turn. It receives the node's full message history and streams a response back with a structured data part signalling completion.

**Pattern: `createUIMessageStream` with `writer.write` for node_complete signal**

The spec's `---JSON---\n{ "node_complete": boolean }` embedded-in-text approach is the wrong pattern for AI SDK v5. That approach requires parsing raw text on the client, is fragile (a word boundary in the LLM output could corrupt it), and is explicitly superseded by the SDK's typed data parts system.

The correct v5 pattern uses `writer.write` to emit a custom data part alongside the text stream:

```ts
// app/api/chat/route.ts
import { anthropic } from '@ai-sdk/anthropic';
import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  streamText,
} from 'ai';

export async function POST(req: Request) {
  const { messages, nodeId, sessionMeta } = await req.json();

  const stream = createUIMessageStream({
    execute: ({ writer }) => {
      const result = streamText({
        model: anthropic('claude-sonnet-4-6'),
        system: buildSystemPrompt(nodeId, sessionMeta),
        messages: convertToModelMessages(messages),
        maxTokens: 150,
        onFinish({ text, usage }) {
          const nodeComplete = detectCompletion(text, usage, messages.length);
          writer.write({
            type: 'data-node-status',
            data: { node_complete: nodeComplete },
          });
        },
      });

      writer.merge(result.toUIMessageStream());
    },
  });

  return createUIMessageStreamResponse({ stream });
}
```

On the client, `node_complete` is read from the message parts:

```tsx
useEffect(() => {
  const lastMessage = messages[messages.length - 1];
  if (lastMessage?.role === 'assistant') {
    const statusPart = lastMessage.parts.find(p => p.type === 'data-node-status');
    if (statusPart?.data?.node_complete) {
      markNodeComplete(activeNodeId);
      returnToTimetable();
    }
  }
}, [messages]);
```

**Custom type definition required:** TypeScript will need a `UIMessage` type extension to type the `data-node-status` part. Define it once in `types/chat.ts` and import across the app.

**Confidence:** HIGH — `writeMessageAnnotation` and `writeData` are removed in v5. `writer.write` with typed data parts is the documented replacement.

---

### /api/report — one-shot fetch with streaming response

The report route takes all node transcripts plus the handover answer and generates the unified care note.

**Stream, don't block.** A plain `generateText` call can take 5–15 seconds for a multi-paragraph document. On mobile on 3G, a blocked fetch with no feedback looks like a crash. Stream the note so text appears progressively.

**Pattern: `streamText` with `toTextStreamResponse`**

The report is plain text (no markdown, no tool calls, no custom data parts needed). Use `toTextStreamResponse` which is a simpler primitive than `toUIMessageStreamResponse` — it sends raw text chunks, no protocol overhead.

```ts
// app/api/report/route.ts
import { anthropic } from '@ai-sdk/anthropic';
import { streamText } from 'ai';

export async function POST(req: Request) {
  const { nodeTranscripts, handoverAnswer, sessionMeta } = await req.json();

  const result = streamText({
    model: anthropic('claude-sonnet-4-6'),
    system: REPORT_SYSTEM_PROMPT,
    prompt: buildReportPrompt(nodeTranscripts, handoverAnswer, sessionMeta),
    maxTokens: 600,
  });

  return result.toTextStreamResponse();
}
```

On the client in `NoteScreen`, consume with a simple `fetch` + `ReadableStream` reader, appending chunks to a `useState` string. This avoids bringing `useChat` into the report flow — the report is not a conversation, it's a one-shot generation.

```tsx
const [note, setNote] = useState('');
const [loading, setLoading] = useState(false);

async function generateNote() {
  setLoading(true);
  const res = await fetch('/api/report', { method: 'POST', body: ... });
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    setNote(prev => prev + decoder.decode(value));
  }
  setLoading(false);
}
```

**Why not useChat for /api/report?** `useChat` manages bidirectional conversation state. The report is fire-and-forget. Using `useChat` here adds unnecessary complexity (message history management, input handling) with no benefit.

**Confidence:** HIGH — `toTextStreamResponse` is documented for exactly this use case (simple streaming without the full UI message protocol).

---

## Rate Limiting Reality

### What Vercel serverless actually does

Vercel's official documentation confirms: when a serverless function instance is reused (warm), "state such as temporary files, memory caches, and sub-processes are preserved." Module-level variables (declared outside the handler function) do persist across requests **on the same instance**.

However:

- There is no guarantee the same instance handles the next request
- Under concurrent load, multiple instances run in parallel with isolated memory
- On the free tier, instances are not pre-warmed and may be cold-started frequently
- An idle instance is discarded with no predictable timeout

### What this means for a 50-session/day counter

A module-level `let sessionCount = 0` will:
- Work correctly when a single instance handles all traffic (very likely in a controlled demo environment with sequential usage)
- Silently fail to count across parallel instances (unlikely with 1–3 demo users)
- Reset to 0 on any cold start (instances die when idle, so overnight the counter resets — which is fine for a "per day" limit)

**For this specific app, in-memory is acceptable.** The constraints are:
- Controlled demo environment (not public)
- Low concurrency (1–3 simultaneous users at most)
- The counter resetting on cold start actually approximates daily reset behaviour
- The goal is preventing runaway API spend, not security-grade enforcement

**Implementation pattern:**

```ts
// Declared at module level — persists while instance is warm
let sessionCount = 0;
let sessionCountDate = new Date().toDateString();

export async function POST(req: Request) {
  const today = new Date().toDateString();
  if (sessionCountDate !== today) {
    sessionCount = 0;        // reset on new calendar day
    sessionCountDate = today;
  }
  if (sessionCount >= 50) {
    return new Response('Rate limit exceeded', { status: 429 });
  }
  sessionCount++;
  // ... rest of handler
}
```

**The honest caveat to document in code:** This counter is per-instance and not shared across parallel invocations. Under concurrent load it will undercount. For a production app, use Upstash Redis (free tier available). For this demo, this is fine.

**Do not apply this to /api/chat.** Limiting chat would break active sessions mid-conversation. Apply it only to /api/chat at session start (first message to first node), or better, apply it to a dedicated `/api/session/start` route that initialises the session and increments the counter once.

**Confidence:** MEDIUM — Vercel's docs confirm warm instance memory reuse but do not guarantee instance stickiness. Behaviour for a low-traffic controlled demo is reliably correct; behaviour at scale is not.

---

## Session State Machine

### States and transitions

```
'start'
  → user submits name + shift type
  → advance to 'timetable'

'timetable'
  → user taps incomplete node
  → set activeNodeId, advance to 'node-chat'
  → user taps handover (after all 3 nodes complete)
  → advance to 'handover'

'node-chat'
  → node_complete data part received from /api/chat
  → mark node complete in nodeStates, clear activeNodeId
  → advance to 'timetable'
  → (user can also tap back button → advance to 'timetable' without completing)

'handover'
  → user submits handover answer
  → advance to 'note'

'note'
  → /api/report called automatically on mount
  → note streams into state
  → user copies to clipboard
  → advance to 'done'

'done'
  → terminal state, offer "Start new session" (resets all state)
```

### Implementation: single `sessionPhase` enum in SessionContext

Do not use a full state machine library (XState adds ~50KB and is overkill for 6 states). A plain `useState` with a typed union is sufficient:

```ts
type SessionPhase = 'start' | 'timetable' | 'node-chat' | 'handover' | 'note' | 'done';
```

All transitions are deterministic and linear (no parallel states, no guards beyond "all nodes complete"). The only non-obvious transition is the back button in `node-chat` — this returns to `timetable` without marking the node complete and without clearing its messages (so the conversation resumes if the worker re-enters).

### Guard: handover only unlocks after all 3 nodes complete

```ts
const allNodesComplete = NODE_IDS.every(id => nodeStates[id]?.complete);
```

Check this in `TimetableScreen` to conditionally render the handover button.

**Confidence:** HIGH — this is standard React state management, no SDK dependencies.

---

## Build Order Implications

The following dependency chain determines what must exist before what:

1. **SessionContext + state machine** must exist first. Every screen and both API routes depend on understanding what data flows through the session. Build the context shape and types before any UI components.

2. **Type definitions** (`types/chat.ts` — custom UIMessage with `data-node-status` part) must exist before the API route and the NodeChatScreen component can be type-checked.

3. **/api/chat route** before NodeChatScreen. The chat screen is useless without a working API. Build and test the route with curl/Postman before building the UI.

4. **NodeChatScreen + useChat wiring** before TimetableScreen can be fully tested end-to-end. The timetable needs to know node_complete works.

5. **TimetableScreen** (full, with node state display) after NodeChatScreen is working.

6. **/api/report route** before NoteScreen. Same principle — API first.

7. **NoteScreen** last, since it requires completed node conversations to test meaningfully.

8. **Rate limiting** can be added to /api/chat at any point after the route exists. It's a thin wrapper — add it just before deployment.

**Critical path:** SessionContext types → /api/chat → NodeChatScreen → TimetableScreen → /api/report → NoteScreen

---

## Sources

- AI SDK v5 Migration Guide (custom data parts, Chat instances): https://ai-sdk.dev/docs/migration-guides/migration-guide-5-0
- AI SDK streaming data documentation: https://ai-sdk.dev/docs/ai-sdk-ui/streaming-data
- AI SDK useChat reference: https://ai-sdk.dev/docs/reference/ai-sdk-ui/use-chat
- Vercel Functions concepts (warm instance state behaviour): https://vercel.com/docs/functions/concepts
- Rate limiting in Next.js API routes: https://dev.to/whoffagents/rate-limiting-nextjs-api-routes-in-memory-redis-and-plan-based-limits-5coo
