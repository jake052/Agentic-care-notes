# Phase 2: Core Chat Experience — Research

**Researched:** 2026-05-11
**Domain:** React chat UI, AI SDK v6 useChat, iOS keyboard layout, state-based navigation
**Confidence:** HIGH

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

- State-based rendering via SessionContext — no Next.js router, no URLs. Screens are conditional renders gated on session state (`currentScreen: 'start' | 'chat' | 'timetable'`).
- Phase 2 includes a minimal placeholder timetable screen (stub) so Done/Back navigation is testable. Phase 3 replaces the stub with the real timetable.
- Opening questions (NODE-05) live in a constants file — e.g. `OPENING_QUESTIONS: Record<NodeId, string>`. No AI call on node open; the question is displayed immediately from the constant.
- Message bubbles: user messages right-aligned with sage-tinted background, AI messages left-aligned on a white card. Both use DM Sans, consistent with the brand.
- Typing indicator: three bouncing dots, pure CSS animation (`@keyframes bounce` with staggered delays). Shown while `status === 'streaming'` and no text has arrived yet.
- Input area: sticky bottom bar — multiline `<textarea>` that grows up to 3 lines (auto-resize), Send button on the right. Implemented as `position:sticky` inside a `flex-col h-[100dvh]` container with `overflow-y-auto` message list (the Phase 1–decided iOS keyboard fix, TECH-03).
- When AI calls `completeNode` and `data-node-status` part is received: AI message renders normally, then a "Conversation complete" pill appears below the last message, followed by a Done button (sage) and Back button (stone/outline).
- Done button: marks node `complete` in SessionContext, navigates to placeholder timetable screen. No confirmation dialog.
- Back button: always visible in the screen header (not just at completion). Tapping Back saves current messages to `nodeMessages` and sets node status to `in-progress` (or `incomplete` if no messages yet), then returns to timetable.
- `data-node-status` part shape: `{ type: 'data-node-status', data: { status: 'complete' | 'in-progress' } }` — access via `part.data.status` (not `part.status`).
- iOS keyboard fix is locked: `flex-col h-[100dvh]` container, `overflow-y-auto` message list, `position:sticky` input bar at the bottom. Do NOT use `position:fixed`.
- Opening question for each node must display as the first "AI" message instantly when the chat opens — before any user input. It is NOT sent to the API; it is a synthetic pre-loaded message seeded into the initial messages array.

### Claude's Discretion

- Auto-scroll behaviour: scroll to bottom on new message/token using `scrollIntoView` on the last message element.
- Exchange counter tracking: component tracks exchange count locally; at exchange 7 the AI should self-complete via `completeNode`. The UI does not need to force-stop — the system prompt enforces the cap on the server side.
- Header design: back button (← or ‹) left, node name centred, no other controls.

### Deferred Ideas (OUT OF SCOPE)

- Tapping a completed node to view read-only transcript — Phase 3 (TIME-04)
- Multiple simultaneous nodes / timetable state machine — Phase 3
- Note generation — Phase 4

</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| NODE-02 | AI follows observation-before-interpretation model | System prompt already encodes this (lib/system-prompt.ts); UI passes exchangeNumber so prompt context is correct |
| NODE-03 | AI asks only one question per response | System prompt rule; UI does not enforce — research confirms this is server-side only |
| NODE-04 | Hard cap of 7 exchanges per node — AI wraps up automatically | Component tracks `exchangeCount` locally; passes as `exchangeNumber` in sendMessage body; server enforces via system prompt |
| NODE-05 | Pre-loaded opening question appears immediately | `useChat({ messages: initialMessages })` seeds the array — VERIFIED: official docs confirm `messages` option (renamed from `initialMessages` in v5) |
| NODE-06 | Streaming AI responses | `useChat` with `DefaultChatTransport` + streaming route already implemented in Phase 1 |
| NODE-07 | Typing indicator shown while AI is responding | `status === 'submitted' \|\| status === 'streaming'` with no text-part guard — VERIFIED: four status values documented |
| NODE-08 | Worker can tap "Done" to mark node complete and return to timetable | `setNodeStatus` + `setNodeMessages` + `currentScreen = 'timetable'` via SessionContext |
| NODE-09 | Worker can tap "Back" to save partial progress and return to timetable | Header back button: always visible; saves messages, sets `in-progress`, navigates |
| NODE-10 | AI uses the person's name throughout | `personName` passed in sendMessage body; system prompt injects it — pattern established in Phase 1 |
| TECH-02 | Mobile-first layout | Tailwind mobile-first, `max-w-sm`/`max-w-xs` caps, 44px tap targets |
| TECH-03 | iOS keyboard does not cover the chat input | `flex-col h-[100dvh]` + `flex-1 overflow-y-auto` + `sticky bottom-0` — locked pattern from CONTEXT.md |
| TECH-04 | Minimum tap target 44×44px | `w-11 h-11` (44px) on all buttons — `min-h-[44px]` on textarea |

</phase_requirements>

---

## Summary

Phase 2 builds `NodeChatScreen` — the single most important screen in the app. It is a contained, vertical slice: one component that takes a `nodeId`, runs a complete AI conversation, and returns the worker to a (stub) timetable screen. The architecture is straightforward because Phase 1 already built all the hard parts: the API route, the type definitions, the SessionContext, and the brand tokens.

The three non-trivial implementation areas are: (1) the `useChat` wiring — specifically how to seed the opening question as a synthetic initial message and how to pass `nodeId`/`personName`/`exchangeNumber` per-request via the second argument of `sendMessage`; (2) the typing indicator logic, which requires distinguishing the `submitted` state (request sent, no tokens yet) from `streaming` (tokens arriving); and (3) the `currentScreen` + `activeNodeId` fields that must be added to SessionContext to enable state-based navigation.

Everything else — the visual design, the brand tokens, the iOS keyboard fix, the data-part detection shape — is locked in CONTEXT.md and UI-SPEC.md and has no open questions. The planner can assign tasks with high confidence.

**Primary recommendation:** Add `currentScreen` and `activeNodeId` to SessionContext first (Wave 1, Task 1), then build `NodeChatScreen` as a pure client component that consumes SessionContext and calls the existing `/api/chat` route unchanged.

---

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Screen navigation | Client (React state) | — | State-based (`currentScreen` in SessionContext), no server involvement |
| Chat streaming | Client (`useChat`) | API route (server) | Client initiates; server streams response via existing `/api/chat` |
| Opening question display | Client (constants) | — | Pre-loaded from `OPENING_QUESTIONS` constant — no API call |
| Data-node-status detection | Client (message parts) | API route (writes it) | Server writes the part; client reads `message.parts` to detect completion |
| Node status persistence | Client (SessionContext) | — | In-memory only; `setNodeStatus` / `setNodeMessages` |
| iOS keyboard fix | Client (CSS layout) | — | `h-[100dvh]` + `flex-1 overflow-y-auto` + `sticky bottom-0` — pure CSS |
| Exchange counter | Client (local state) | API route (enforces cap) | Component counts exchanges; API enforces the 7-turn limit via system prompt |
| Typing indicator | Client | — | Derived from `status` and `messages` — no server involvement |

---

## Standard Stack

### Core (all pre-installed in Phase 1)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@ai-sdk/react` | `^3.0.179` | `useChat` hook — streaming, status, message array | Official React bindings for AI SDK v6 |
| `ai` | `^6.0.177` | `DefaultChatTransport`, `UIMessage` types | Core SDK — transport + type definitions |
| `next` | `15.x` | App Router, client components | Project stack — fixed |
| `tailwindcss` | latest | Utility CSS — brand tokens already configured | Project stack — fixed |
| `zod` | `^3.x` | Type validation (API route only — no new Zod in Phase 2) | Project stack — fixed |

**No new packages required for Phase 2.** [VERIFIED: npm packages installed in Phase 1; Phase 2 is UI-only work.]

### New Tailwind Token Required

| Token | Hex | Purpose | Where to add |
|-------|-----|---------|-------------|
| `sage-tint` | `#EEF3EE` | User message bubble background | `tailwind.config.ts` `colors` extend |

This is the only configuration change to an existing file outside of `lib/` and `app/`.

---

## Architecture Patterns

### System Architecture Diagram

```
Worker taps activity node
         │
         ▼
  app/page.tsx (HomeRouter)
  currentScreen === 'chat' ?
         │
    ─────┴──────────────────────────────────
    │                                       │
    ▼                                       ▼
NodeChatScreen                    StartScreen / TimetableScreen
'use client'                      (existing app/page.tsx logic
    │                              + new PlaceholderTimetableScreen)
    │
    ├─ useChat({ messages: [openingQ], transport })
    │         │
    │         │  sendMessage({ text }, { body: { nodeId, personName, exchangeNumber } })
    │         ▼
    │    /api/chat  ──► streamText (GPT-4o)
    │         │              │
    │         │              ▼ (tool call: completeNode)
    │         │         writer.write({ type: 'data-node-status', data: { status: 'complete' } })
    │         │
    │         ◄─── UIMessageStream (text deltas + data parts)
    │
    ├─ messages[] ──► render AI bubbles / user bubbles
    ├─ status ──────► show typing indicator (submitted|streaming + no text yet)
    ├─ data-node-status detected ──► show completion pill + Done/Back buttons
    │
    ├─ Done tap: setNodeStatus('complete') + setNodeMessages() + currentScreen='timetable'
    └─ Back tap: setNodeMessages() + setNodeStatus('in-progress'|'incomplete') + currentScreen='timetable'
```

### Recommended Project Structure (new files only)

```
app/
├── page.tsx                        # EXTEND: HomeRouter — conditional screen render
lib/
├── session-context.tsx             # EXTEND: add currentScreen, activeNodeId fields
├── opening-questions.ts            # NEW: OPENING_QUESTIONS constant (NodeId → string)
components/
├── node-chat-screen.tsx            # NEW: NodeChatScreen client component
├── placeholder-timetable-screen.tsx # NEW: stub TimetableScreen
app/
├── globals.css                     # EXTEND: add @keyframes bounce + .dot animation
tailwind.config.ts                  # EXTEND: add sage-tint token
```

Total new files: 3. Extended files: 4.

---

### Pattern 1: Seeding the Opening Question as Initial Message

The `useChat` hook in AI SDK v6 accepts a `messages` option (renamed from `initialMessages` in v5) to pre-populate the message array before the first API call. This is the correct mechanism for NODE-05.

**Key constraint:** The synthetic opening message must NOT be sent to the API as part of the conversation. It is display-only. When `sendMessage` is called, the hook sends the full `messages` array — which now includes the synthetic AI message. The API route must handle this gracefully. Since the route already accepts `messages: z.array(z.any()).min(1)`, the synthetic opening message will be treated as prior context, which is correct behavior (the AI has "already said" the opening question).

**Shape of a synthetic UIMessage:**

```typescript
// Source: https://github.com/vercel/ai/blob/main/content/docs/04-ai-sdk-ui/03-chatbot-message-persistence.mdx
// [VERIFIED: Context7 /vercel/ai]
import type { UIMessage } from 'ai';

function buildOpeningMessage(nodeId: NodeId, personName: string): AppUIMessage {
  return {
    id: `opening-${nodeId}`,
    role: 'assistant',
    parts: [{ type: 'text', text: buildOpeningText(nodeId, personName) }],
    createdAt: new Date(),
    // metadata: undefined — not required
  } as AppUIMessage;
}
```

`NodeChatScreen` receives `nodeId` as a prop (or reads from SessionContext), calls `buildOpeningMessage`, and passes it to `useChat`:

```typescript
// Source: Context7 /vercel/ai (chatbot-message-persistence.mdx)
// [VERIFIED]
const { messages, sendMessage, status } = useChat<AppUIMessage>({
  messages: [buildOpeningMessage(activeNodeId, personName)],
  transport: new DefaultChatTransport({ api: '/api/chat' }),
});
```

**Critical:** The `messages` option is only applied on mount. If `NodeChatScreen` unmounts and remounts (e.g., worker presses Back then reopens the node), the hook will re-initialize from the option. To restore prior conversation state, pass `nodeMessages[activeNodeId]` as the initial messages — which already includes the opening question (it was saved on Back press).

```typescript
// Restore prior messages if node was previously visited
const storedMessages = session.nodeMessages[activeNodeId];
const initialMessages = storedMessages.length > 0
  ? storedMessages
  : [buildOpeningMessage(activeNodeId, session.personName)];

const { messages, sendMessage, status } = useChat<AppUIMessage>({
  messages: initialMessages,
  transport: new DefaultChatTransport({ api: '/api/chat' }),
});
```

---

### Pattern 2: Passing Per-Request Body Fields (nodeId, personName, exchangeNumber)

`useChat` in AI SDK v6 does not manage mutable body fields at the hook level — static values set in `DefaultChatTransport` body are stale after the first render. Use the second argument of `sendMessage` for dynamic values.

```typescript
// Source: https://github.com/vercel/ai/blob/main/content/docs/09-troubleshooting/17-use-chat-stale-body-data.mdx
// [VERIFIED: Context7 /vercel/ai]
const [exchangeCount, setExchangeCount] = useState(0);

function handleSend() {
  if (!inputValue.trim() || status !== 'ready') return;
  const nextExchange = exchangeCount + 1;
  setExchangeCount(nextExchange);
  sendMessage(
    { text: inputValue.trim() },
    {
      body: {
        nodeId: activeNodeId,
        personName: session.personName,
        exchangeNumber: nextExchange,
        // newSession: true only for the very first message of the session
        ...(nextExchange === 1 && !session.sessionStarted ? { newSession: true } : {}),
      },
    },
  );
  setInputValue('');
  // reset textarea height
  if (textareaRef.current) {
    textareaRef.current.style.height = 'auto';
  }
}
```

**Note on `newSession` flag:** Phase 1's `app/page.tsx` already sends `newSession: true` on session start to increment the rate limit counter. Phase 2 should NOT send `newSession: true` again (it would double-count). The rate limit fires once per session on the Start screen POST.

---

### Pattern 3: Typing Indicator Logic

The `status` property in AI SDK v6 has four values: `'submitted'`, `'streaming'`, `'ready'`, `'error'`. [VERIFIED: Context7 /vercel/ai — chatbot.mdx]

- `submitted`: message sent to server, connection open, no response stream yet
- `streaming`: response stream active (but may be metadata — actual text tokens may not have arrived yet)
- `ready`: full response received
- `error`: API call failed

The UI-SPEC typing indicator shows when the AI is "responding but no text yet." The correct condition is:

```typescript
// Source: https://github.com/vercel/ai/blob/main/content/docs/09-troubleshooting/16-streaming-status-delay.mdx
// [VERIFIED: Context7 /vercel/ai]
const lastMessage = messages.at(-1);
const showTypingIndicator =
  (status === 'submitted' || status === 'streaming') &&
  (lastMessage?.role !== 'assistant' || !lastMessage?.parts?.some(p => p.type === 'text'));
```

The `submitted` state must be included — this is the gap between the worker pressing Send and the first byte of the stream arriving. Without it, there is a visible delay where nothing shows.

The CONTEXT.md spec says "shown while `status === 'streaming'` and no text has arrived yet" — this is approximately correct but misses the `submitted` state. The planner should use the `submitted || streaming` form above to avoid a visible blank period.

---

### Pattern 4: Detecting `data-node-status` Parts

The `data-node-status` part is written by the server into the message stream (non-transient — it has no `transient: true` flag), so it appears in `message.parts`. [VERIFIED: Phase 1 `app/api/chat/route.ts` code — no `transient` flag set.]

```typescript
// Source: lib/types.ts (existing codebase) + CONTEXT.md specifics
// [VERIFIED: codebase]
import type { DataNodeStatusPart } from '@/lib/types';

const isNodeComplete = messages.some(m =>
  m.parts.some(
    p => p.type === 'data-node-status' && (p as DataNodeStatusPart).data.status === 'complete'
  )
);
```

**Critical:** Access via `part.data.status` — NOT `part.status`. The `DataNodeStatusPart` type wraps the payload inside a `data` field per AI SDK v6's `DataUIPart` convention. This is already documented in `lib/types.ts` and CONTEXT.md.

---

### Pattern 5: SessionContext Extension for Navigation

The current `SessionContext` in `lib/session-context.tsx` does not have `currentScreen` or `activeNodeId`. These must be added.

**Current state fields (from codebase):**
```typescript
// lib/session-context.tsx [VERIFIED: codebase read]
type InitialState = SessionState & { sessionStarted: boolean };
// SessionState has: personName, shiftType, nodeStatuses, nodeMessages, handoverAnswer
```

**Required additions:**

```typescript
// Extend InitialState
type InitialState = SessionState & {
  sessionStarted: boolean;
  currentScreen: 'start' | 'chat' | 'timetable';
  activeNodeId: NodeId | null;
};

// Add to SessionContextValue
type SessionContextValue = InitialState & {
  // ... existing setters ...
  navigateTo: (screen: 'start' | 'chat' | 'timetable', nodeId?: NodeId) => void;
};
```

A single `navigateTo` action handles all navigation transitions atomically, avoiding the race condition of calling `setCurrentScreen` and `setActiveNodeId` separately in two React state updates.

**buildInitialState additions:**
```typescript
function buildInitialState(): InitialState {
  return {
    // ... existing fields ...
    currentScreen: 'start',
    activeNodeId: null,
  };
}
```

**HomeRouter in app/page.tsx:**

The current `app/page.tsx` exports `HomePage` directly. Phase 2 transforms it into a router component:

```typescript
// app/page.tsx (extended)
'use client';
export default function HomeRouter() {
  const session = useSession();
  if (session.currentScreen === 'chat' && session.activeNodeId) {
    return <NodeChatScreen />;
  }
  if (session.currentScreen === 'timetable') {
    return <PlaceholderTimetableScreen />;
  }
  return <StartScreen />;
}
```

`StartScreen` is the existing `HomePage` content, extracted into its own component or left inline.

---

### Pattern 6: Auto-Resize Textarea (Controlled React Component)

The auto-resize textarea pattern requires a ref alongside the controlled `value` state:

```typescript
// Source: UI-SPEC.md Component 8 + standard React pattern
// [CITED: .planning/phases/02-core-chat-experience/02-UI-SPEC.md]
const textareaRef = useRef<HTMLTextAreaElement>(null);
const [inputValue, setInputValue] = useState('');

function handleInputChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
  setInputValue(e.target.value);
  // Auto-resize
  e.target.style.height = 'auto';
  e.target.style.height = `${e.target.scrollHeight}px`;
}

// In JSX:
<textarea
  ref={textareaRef}
  value={inputValue}
  onChange={handleInputChange}
  rows={1}
  className="flex-1 min-h-[44px] max-h-[96px] resize-none overflow-y-auto ..."
/>
```

**After send — reset height:**
```typescript
setInputValue('');
if (textareaRef.current) {
  textareaRef.current.style.height = 'auto';
}
```

**React controlled component note:** Setting `style.height` directly on the DOM element is correct here — it is imperative DOM manipulation separate from React's declarative `style` prop. Setting `style={{ height: inputValue ? ... }}` in JSX would create a conflict with the auto-resize calculation. Use the ref approach.

---

### Pattern 7: Auto-Scroll

```typescript
// Source: UI-SPEC.md Animation Spec [CITED: UI-SPEC.md]
const lastMessageRef = useRef<HTMLDivElement>(null);

// After each render triggered by new messages or streaming deltas:
useEffect(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  lastMessageRef.current?.scrollIntoView({
    behavior: reduced ? 'instant' : 'smooth',
    block: 'end',
  });
}, [messages, status]);

// Attach to last element in message list:
// <div ref={index === messages.length - 1 ? lastMessageRef : undefined} ...>
```

---

### Pattern 8: @keyframes bounce CSS

The bounce animation must go in `app/globals.css` (not in a Tailwind config) because it is a custom `@keyframes` rule.

```css
/* app/globals.css — add after existing rules */
/* Source: UI-SPEC.md Animation Spec [CITED: UI-SPEC.md] */
@keyframes bounce {
  0%, 80%, 100% {
    transform: translateY(0);
    opacity: 0.4;
  }
  40% {
    transform: translateY(-6px);
    opacity: 1;
  }
}

.dot {
  animation: bounce 1.2s ease-in-out infinite;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background-color: #958E85; /* stone */
}

.dot:nth-child(1) { animation-delay: 0s; }
.dot:nth-child(2) { animation-delay: 0.2s; }
.dot:nth-child(3) { animation-delay: 0.4s; }

@media (prefers-reduced-motion: reduce) {
  .dot {
    animation: none;
    opacity: 0.6;
  }
}
```

---

### Pattern 9: Opening Questions Constant

```typescript
// lib/opening-questions.ts — new file
// Source: UI-SPEC.md Copywriting Contract [CITED: UI-SPEC.md]
import type { NodeId } from '@/lib/types';

export const OPENING_QUESTIONS: Record<NodeId, string> = {
  'personal-care': "How did Sarah's personal care go this morning?",
  meals:           "How did Sarah go with meals today?",
  activities:      "What activities did Sarah take part in this shift?",
};
```

**Important:** These opening questions embed "Sarah" — the default person name. For a real session with a different name, the question should use the actual `personName` from SessionContext. The UI-SPEC copywriting shows "Sarah" because it is the demo default. The planner should decide whether the opening question substitutes the real name at display time.

**Recommendation (Claude's discretion):** Build `OPENING_QUESTIONS` as templates with a `{name}` placeholder and interpolate at render time. This avoids showing "Sarah" if the worker changed the name.

```typescript
// lib/opening-questions.ts
export const OPENING_QUESTION_TEMPLATES: Record<NodeId, string> = {
  'personal-care': "How did {name}'s personal care go this morning?",
  meals:           "How did {name} go with meals today?",
  activities:      "What activities did {name} take part in this shift?",
};

export function getOpeningQuestion(nodeId: NodeId, personName: string): string {
  return OPENING_QUESTION_TEMPLATES[nodeId].replace('{name}', personName);
}
```

---

### Anti-Patterns to Avoid

- **`position: fixed` on the input bar:** Forbidden — breaks iOS Safari keyboard behaviour. Only `sticky bottom-0` inside the `flex-col h-[100dvh]` container works. [VERIFIED: CONTEXT.md + UI-SPEC.md]
- **`100vh` instead of `100dvh`:** `100vh` on iOS Safari resolves to the maximum viewport height (including area behind the address bar), causing overflow. Use `h-[100dvh]`. [VERIFIED: UI-SPEC.md iOS Keyboard Handling section]
- **Calling `setCurrentScreen` and `setActiveNodeId` as separate setState calls:** React batches state updates in event handlers (React 18+), so this is usually safe, but a single `navigateTo` action is cleaner and guarantees atomicity.
- **Sending `newSession: true` from NodeChatScreen:** The rate limit was already incremented on the Start screen POST. Sending it again double-counts. NodeChatScreen must NEVER send `newSession: true`.
- **Reading `part.status` instead of `part.data.status`:** The AI SDK v6 `DataUIPart` nests payload under `data`. The `DataNodeStatusPart` type in `lib/types.ts` already enforces this. Always use `(p as DataNodeStatusPart).data.status`. [VERIFIED: codebase lib/types.ts + CONTEXT.md]
- **Using `isLoading` boolean:** Removed in AI SDK v5. Use `status === 'ready'` or `status !== 'ready'`. [VERIFIED: CLAUDE.md breaking changes table]
- **Using `append()` or `handleSubmit()`:** Both removed in AI SDK v5/v6. Use `sendMessage({ text })`. [VERIFIED: CLAUDE.md breaking changes table]
- **Setting hook-level static body fields for `nodeId`/`personName`:** These are evaluated once at mount. Worker could theoretically re-enter a node with different context. Use per-request body via `sendMessage(msg, { body: {...} })`. [VERIFIED: Context7 — stale-body-data troubleshooting doc]
- **Forgetting `'use client'` on NodeChatScreen:** Any component using `useChat`, `useState`, `useEffect`, or `useRef` must have this directive at the top. [VERIFIED: CLAUDE.md conventions]

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Chat state management | Custom streaming state machine | `useChat` from `@ai-sdk/react` | Handles message array, status, streaming, abort, reconnect |
| Typed data part detection | Custom parser for completion signal | `message.parts` array — `DataNodeStatusPart` already in `lib/types.ts` | Type-safe, already proven in Phase 1 |
| Streaming text rendering | Custom SSE reader | `useChat` handles all stream protocol | Stream protocol v2 has many edge cases (tool calls, data parts, retries) |
| Bounce animation timing | JS-based timer (`setInterval`) | Pure CSS `@keyframes` with `animation-delay` | CSS is smoother (GPU-composited), no JS overhead, already specced in UI-SPEC.md |

**Key insight:** `useChat` is the entire streaming layer. The only logic Phase 2 builds is display logic (which screen to show, what to render per message type) and navigation logic (what happens when Done/Back is pressed). Every byte of the actual streaming, message array management, and status tracking is handled by the hook.

---

## Common Pitfalls

### Pitfall 1: Status `'submitted'` Not Included in Typing Indicator Condition

**What goes wrong:** Typing indicator only shows when `status === 'streaming'`. But `streaming` is set when the connection is established and the first bytes arrive — NOT when the user presses Send. Between Send and first byte there is a gap (network round-trip + LLM first token latency, typically 500ms–2s on mobile). Worker sees no feedback for up to 2 seconds.

**Why it happens:** The CONTEXT.md spec says "shown while `status === 'streaming'`" — this is the UI design intent, but misses the `submitted` state. The official troubleshooting docs explicitly address this.

**How to avoid:** `showTypingIndicator = (status === 'submitted' || status === 'streaming') && !hasTextPart`

**Warning signs:** During testing on a slow network, the typing indicator appears late after message send.

[VERIFIED: Context7 /vercel/ai — streaming-status-delay.mdx]

---

### Pitfall 2: Opening Question Included in API Body, Causing the AI to Ask the Same Question Again

**What goes wrong:** The synthetic opening message (role: 'assistant') is in `messages` and gets sent to the API on the first user turn. If the system prompt is not aware of this, the AI may re-ask the opening question.

**Why it happens:** `useChat` sends the full `messages` array to the API — including the pre-seeded opening message. The server converts it to model messages. The AI sees it as a prior assistant turn and treats it as context.

**How to avoid:** This is actually the correct behaviour — the AI sees its own opening question as context and responds to the user's first answer. The system prompt should not need changes. Verify with a smoke test: send one user message and confirm the AI responds naturally, not by repeating the opening question.

**Warning signs:** AI response starts with "As I mentioned..." or repeats the opening question wording.

[ASSUMED — based on how AI models handle prior context; needs smoke test to verify]

---

### Pitfall 3: Back Press After Done Does Not Restore Correct State

**What goes wrong:** Worker taps Done (saves messages, sets `complete`), then the placeholder timetable somehow allows re-entering the node. If the component remounts, `useChat({ messages: initialMessages })` reinitialises from the stored messages including the completion part — and the completion pill shows immediately, which is correct. But if `nodeMessages` was NOT saved before navigating, the transcript is lost.

**Why it happens:** `setNodeMessages` must be called BEFORE `navigateTo('timetable')`. If these are out of order, React may batch them and the navigation triggers a re-render before the messages are stored.

**How to avoid:** Call `setNodeMessages` and `setNodeStatus` first, then call `navigateTo`. Better: use the single `navigateTo(screen, nodeId)` action which can encapsulate the save step.

**Warning signs:** Node shows as `complete` in timetable stub, but re-opening shows the opening question only (transcript lost).

[ASSUMED — based on React state update timing; deterministic in React 18 with batching, but ordering discipline still important]

---

### Pitfall 4: `sage-tint` Token Missing from Tailwind Config

**What goes wrong:** User message bubbles render with `bg-sage-tint` class, but the token is not in `tailwind.config.ts`. The class silently no-ops and the bubbles are transparent (cream background shows through).

**Why it happens:** `sage-tint` is a Phase 2 addition. The Phase 1 tailwind config does not include it (confirmed by reading the file).

**How to avoid:** Add `'sage-tint': '#EEF3EE'` to the `colors` extend in `tailwind.config.ts` in the first task of Phase 2. [VERIFIED: codebase read of tailwind.config.ts]

---

### Pitfall 5: `globals.css` Not a Tailwind Layer — `.dot` Class Name Conflicts

**What goes wrong:** The `.dot` CSS class is a very generic name. If any other component (current or future) uses `className="dot"`, the animation fires unexpectedly.

**Why it happens:** Generic class names in global CSS.

**How to avoid:** Name the class more specifically: `.typing-dot` or `.chat-typing-dot`. The UI-SPEC uses `.dot` for readability, but implementation should use a scoped name.

[ASSUMED — standard CSS specificity concern, not a framework-specific issue]

---

## Code Examples

### Complete useChat initialization for NodeChatScreen

```typescript
// Source: Context7 /vercel/ai (chatbot-message-persistence.mdx + stale-body-data.mdx)
// [VERIFIED]
'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import type { AppUIMessage } from '@/lib/types';
import { getOpeningQuestion } from '@/lib/opening-questions';
import { useSession } from '@/lib/session-context';
import { useRef, useState, useEffect } from 'react';

export function NodeChatScreen() {
  const session = useSession();
  const activeNodeId = session.activeNodeId!;
  const [inputValue, setInputValue] = useState('');
  const [exchangeCount, setExchangeCount] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lastMessageRef = useRef<HTMLDivElement>(null);

  // Restore prior messages OR seed opening question
  const storedMessages = session.nodeMessages[activeNodeId];
  const initialMessages: AppUIMessage[] = storedMessages.length > 0
    ? storedMessages
    : [{
        id: `opening-${activeNodeId}`,
        role: 'assistant',
        parts: [{ type: 'text', text: getOpeningQuestion(activeNodeId, session.personName) }],
        createdAt: new Date(),
      } as AppUIMessage];

  const { messages, sendMessage, status } = useChat<AppUIMessage>({
    messages: initialMessages,
    transport: new DefaultChatTransport({ api: '/api/chat' }),
  });

  // Typing indicator condition
  const lastMsg = messages.at(-1);
  const showTypingIndicator =
    (status === 'submitted' || status === 'streaming') &&
    (lastMsg?.role !== 'assistant' || !lastMsg?.parts?.some(p => p.type === 'text'));

  // Node completion detection
  const isNodeComplete = messages.some(m =>
    m.parts.some(p => p.type === 'data-node-status' && (p as any).data.status === 'complete')
  );

  // ... render
}
```

### sendMessage with per-request body

```typescript
// Source: Context7 /vercel/ai (stale-body-data troubleshooting)
// [VERIFIED]
function handleSend() {
  if (!inputValue.trim() || status !== 'ready') return;
  const next = exchangeCount + 1;
  setExchangeCount(next);
  sendMessage(
    { text: inputValue.trim() },
    {
      body: {
        nodeId: activeNodeId,
        personName: session.personName,
        exchangeNumber: next,
      },
    },
  );
  setInputValue('');
  if (textareaRef.current) textareaRef.current.style.height = 'auto';
}
```

### Keyboard Enter/Shift+Enter handling

```typescript
// Source: UI-SPEC.md Keyboard Handling section [CITED: UI-SPEC.md]
// [VERIFIED]
function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
  // Submit on Enter (desktop only); Shift+Enter = newline; mobile Enter = newline (no override)
  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
    // Only on non-mobile (detection is imperfect — use width heuristic or omit for safety)
    e.preventDefault();
    handleSend();
  }
}
```

**Note:** Detecting "mobile" is unreliable in web apps. The safest approach: never call `handleSend` on Enter from a textarea (let the Send button be the only submit action). This avoids breaking mobile workers who press Enter to add a newline. The UI-SPEC explicitly states "On mobile: Enter inserts a newline by default — do not override." Omitting the Enter-to-submit handler entirely is a valid simplification for Phase 2 (demo context).

### Back button handler

```typescript
// Source: CONTEXT.md decisions + codebase patterns [VERIFIED]
function handleBack() {
  const hasMessages = messages.length > 1; // > 1 because opening question is always there
  session.setNodeMessages(activeNodeId, messages as AppUIMessage[]);
  session.setNodeStatus(activeNodeId, hasMessages ? 'in-progress' : 'incomplete');
  session.navigateTo('timetable');
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|-----------------|--------------|--------|
| `initialMessages` option | `messages` option | AI SDK v5.0 | Must use `messages:` not `initialMessages:` in `useChat({})` |
| `isLoading` boolean | `status` string enum (`submitted`/`streaming`/`ready`/`error`) | AI SDK v5.0 | Four states, not two — typing indicator needs `submitted` |
| `append()` | `sendMessage({ text })` | AI SDK v5.0 | `append` is removed entirely |
| `handleSubmit()` | `sendMessage({ text })` | AI SDK v5.0 | Hook no longer owns input — manual state required |
| Hook-managed input state | Manual `useState('')` for input | AI SDK v5.0 | `input` and `handleInputChange` no longer returned by hook |
| `StreamData` class | `createUIMessageStream` + `writer.write` | AI SDK v5.0 | Already used correctly in Phase 1 route |

**Deprecated/outdated:**
- `generateObject`/`streamObject`: Deprecated in AI SDK v6 — use `streamText` + `Output.object()`. Not relevant to Phase 2.
- `CoreMessage` type: Renamed to `ModelMessage`. Not relevant to Phase 2 (client only sees `UIMessage`).

---

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Synthetic opening message sent to API as prior context will not cause the AI to repeat the opening question | Pitfall 2 | AI might re-ask the opening question; fix would be to filter the synthetic message before sending via `prepareSendMessagesRequest` |
| A2 | The `messages` option in `useChat` reinitialises on component unmount/remount, so restoring from `nodeMessages[activeNodeId]` correctly replays prior transcripts | Pattern 1 | If the hook persists state across remounts (it should not), the initialisation logic would be wrong |
| A3 | Enter-to-submit suppression (omitting keyboard handler) is acceptable for Phase 2 demo context | Code Examples — keyboard handling | Demo audience may test on desktop and expect Enter to submit; mitigated by prominent Send button |
| A4 | Name interpolation in opening questions (using `{name}` template) is preferable to hardcoding "Sarah" | Pattern 9 | If the worker changes the person name after session start, opening question shows wrong name without interpolation |

---

## Open Questions

1. **Should the NodeChatScreen restore `exchangeCount` from the stored transcript when re-entering an in-progress node?**
   - What we know: `exchangeCount` is local component state, lost on unmount. On re-entry, it resets to 0.
   - What's unclear: The API uses `exchangeNumber` in the system prompt to enforce the 7-turn cap. If a worker had 3 exchanges, left, and returned, the component would tell the API `exchangeNumber: 1` on the next send, giving the AI incorrect context.
   - Recommendation: Initialise `exchangeCount` from `storedMessages.filter(m => m.role === 'user').length` when restoring a prior conversation. This keeps exchange tracking accurate across re-entries.

2. **Should `newSession: true` be sent on the first message from NodeChatScreen?**
   - What we know: Phase 1's `app/page.tsx` already fires a `newSession: true` POST to `/api/chat` on the Start button tap. The rate limit was incremented there.
   - What's unclear: The Phase 1 Start button flow fires a dummy POST just to increment the rate limit and test the connection — it drains the stream and discards the response. Phase 2's NodeChatScreen fires the real first conversation turn.
   - Recommendation: NodeChatScreen must NOT send `newSession: true`. The rate limit is already consumed. Verify this against `lib/rate-limit.ts` — confirmed: `checkAndIncrement` fires once per `newSession: true` in the POST body.

---

## Environment Availability

Step 2.6: SKIPPED — Phase 2 is client-side React component work with no external tool dependencies. The Next.js dev server and existing `/api/chat` route are the only runtime requirements, both established in Phase 1.

---

## Project Constraints (from CLAUDE.md)

The following directives from `CLAUDE.md` constrain implementation decisions:

| Directive | Impact on Phase 2 |
|-----------|------------------|
| Tech stack fixed: Next.js 15, AI SDK v6, Tailwind, Zod | No alternative libraries; no component library installs |
| `useChat` from `@ai-sdk/react` | Use `@ai-sdk/react`, not `ai` package directly |
| `sendMessage({ text })` replaces `handleSubmit`/`append` | All message sends use this API |
| `status === 'streaming'` replaces `isLoading` | Use `status` string, not boolean |
| `message.parts` array, not `message.content` string | All rendering iterates `parts` |
| LLM responses under 60 words | Server-enforced; UI does not need character counting |
| Node cap: hard limit 7 exchanges | Server-enforced; UI passes `exchangeNumber`, does not block at 7 |
| Rate limit: 50 sessions/day via in-memory counter | Already implemented; Phase 2 must not call `newSession: true` |
| No persistence: React state only | All state in SessionContext; no localStorage, no DB |
| `'use client'` on any component using hooks | NodeChatScreen, PlaceholderTimetableScreen, updated page.tsx |
| No `export const runtime = 'edge'` on API route | Not applicable to Phase 2 (no new API routes) |
| Do not use `position: fixed` for input bar | Use `sticky bottom-0` — locked by TECH-03 and CONTEXT.md |

---

## Sources

### Primary (HIGH confidence)
- `/vercel/ai` (Context7) — `useChat` hook API: `messages` option, `sendMessage` signature, `status` values, `onData` callback, per-request body via second argument of `sendMessage`, typing indicator detection pattern
- `lib/types.ts` (codebase) — `AppUIMessage`, `DataNodeStatusPart`, `NodeId`, `MAX_EXCHANGES_PER_NODE`
- `lib/session-context.tsx` (codebase) — full SessionContext shape, existing fields and setters
- `app/api/chat/route.ts` (codebase) — verified `data-node-status` write pattern, `newSession` rate-limit flag, body schema
- `app/page.tsx` (codebase) — current Start screen, `newSession: true` consumption pattern
- `tailwind.config.ts` (codebase) — confirmed `sage-tint` is absent, all other tokens present
- `.planning/phases/02-core-chat-experience/02-UI-SPEC.md` (codebase) — all visual specs, animation keyframes, copywriting

### Secondary (MEDIUM confidence)
- CLAUDE.md — breaking changes table for AI SDK v5/v6 (cross-verified with Context7 migration guide snippets)

### Tertiary (LOW confidence — assumptions flagged)
- A1, A2, A3, A4 in Assumptions Log above

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all packages confirmed installed from Phase 1; no new dependencies
- Architecture: HIGH — direct extension of existing patterns; no architectural unknowns
- useChat API patterns: HIGH — verified via Context7 /vercel/ai against live repo docs
- Pitfalls: HIGH for verified items (sage-tint missing, `position:fixed`, `status` values); MEDIUM for assumed items (A1–A4)

**Research date:** 2026-05-11
**Valid until:** 2026-06-11 (AI SDK v6 is stable; no fast-moving changes expected)
