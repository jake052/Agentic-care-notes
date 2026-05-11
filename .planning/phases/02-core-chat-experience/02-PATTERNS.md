# Phase 2: Core Chat Experience - Pattern Map

**Mapped:** 2026-05-11
**Files analyzed:** 7 (3 new, 4 extended)
**Analogs found:** 7 / 7

---

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `lib/session-context.tsx` (extend) | provider/store | event-driven | itself (Phase 1) | exact |
| `app/page.tsx` (extend → HomeRouter) | component (router) | request-response | itself (Phase 1) | exact |
| `components/node-chat-screen.tsx` (new) | component | streaming + event-driven | `app/page.tsx` (form/submit patterns) + `lib/session-context.tsx` (hook usage) | role-match |
| `components/placeholder-timetable-screen.tsx` (new) | component | — | `app/page.tsx` (layout shell) | role-match |
| `lib/opening-questions.ts` (new) | utility (constants) | — | `lib/types.ts` (constant + export patterns) | role-match |
| `app/globals.css` (extend) | config | — | itself (Phase 1) | exact |
| `tailwind.config.ts` (extend) | config | — | itself (Phase 1) | exact |

---

## Pattern Assignments

### `lib/session-context.tsx` (extend — provider/store, event-driven)

**Analog:** itself — `lib/session-context.tsx`

**Current type block pattern** (lines 7–28):
```typescript
type InitialState = SessionState & { sessionStarted: boolean };

function buildInitialState(): InitialState {
  return {
    personName: DEFAULT_PERSON_NAME,
    shiftType: DEFAULT_SHIFT_TYPE,
    nodeStatuses: { 'personal-care': 'incomplete', meals: 'incomplete', activities: 'incomplete' },
    nodeMessages: { 'personal-care': [], meals: [], activities: [] },
    handoverAnswer: null,
    sessionStarted: false,
  };
}

export type SessionContextValue = InitialState & {
  setPersonName: (name: string) => void;
  setShiftType: (shift: string) => void;
  setNodeStatus: (nodeId: NodeId, status: NodeStatus) => void;
  setNodeMessages: (nodeId: NodeId, messages: AppUIMessage[]) => void;
  setHandoverAnswer: (answer: string | null) => void;
  startSession: () => void;
  resetSession: () => void;
};
```

**Setter pattern** (lines 35–68) — copy this shape for the new `navigateTo` action:
```typescript
const setNodeStatus = useCallback((nodeId: NodeId, status: NodeStatus) => {
  setState((prev) => ({
    ...prev,
    nodeStatuses: { ...prev.nodeStatuses, [nodeId]: status },
  }));
}, []);
```

**useMemo value assembly pattern** (lines 70–83):
```typescript
const value = useMemo<SessionContextValue>(
  () => ({
    ...state,
    setPersonName,
    setShiftType,
    setNodeStatus,
    setNodeMessages,
    setHandoverAnswer,
    startSession,
    resetSession,
  }),
  [state, setPersonName, setShiftType, setNodeStatus, setNodeMessages, setHandoverAnswer, startSession, resetSession],
);
```

**What to add:**
- Extend `InitialState` with `currentScreen: 'start' | 'chat' | 'timetable'` and `activeNodeId: NodeId | null`
- Add both fields to `buildInitialState()` (`currentScreen: 'start'`, `activeNodeId: null`)
- Add `navigateTo: (screen: 'start' | 'chat' | 'timetable', nodeId?: NodeId) => void` to `SessionContextValue`
- Implement `navigateTo` as a single `useCallback` that sets both fields atomically: `setState(prev => ({ ...prev, currentScreen: screen, activeNodeId: nodeId ?? null }))`
- Add `navigateTo` to the `useMemo` value object and its dependency array

---

### `app/page.tsx` (extend → HomeRouter — component, request-response)

**Analog:** itself — `app/page.tsx`

**Current header pattern** (lines 1–5):
```typescript
'use client';

import { useState, type FormEvent } from 'react';
import { useSession } from '@/lib/session-context';
import { DEFAULT_PERSON_NAME, DEFAULT_SHIFT_TYPE } from '@/lib/types';
```

**useSession consumption pattern** (lines 16–17):
```typescript
const session = useSession();
const [nameInput, setNameInput] = useState(session.personName);
```

**What to change:**
- Extract the existing JSX into a `StartScreen` named export (or keep inline as a local function — planner's call)
- Replace the default export with a `HomeRouter` function that reads `session.currentScreen` and conditionally renders:
  ```typescript
  'use client';
  import { useSession } from '@/lib/session-context';
  import { NodeChatScreen } from '@/components/node-chat-screen';
  import { PlaceholderTimetableScreen } from '@/components/placeholder-timetable-screen';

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
- The existing `HomePage` body becomes `StartScreen` — no other changes to the form logic
- After a successful `handleSubmit`, call `session.navigateTo('timetable')` instead of leaving the user on the Start screen (or `'chat'` depending on Phase 2 flow decisions — see RESEARCH.md architecture diagram)

---

### `components/node-chat-screen.tsx` (new — component, streaming + event-driven)

**Primary analog:** `app/page.tsx` — for `'use client'` + `useSession` + form/submit + Tailwind class patterns
**Secondary analog:** `lib/session-context.tsx` — for `useSession` hook access pattern

**Imports pattern** (copy from `app/page.tsx` lines 1–5, extend):
```typescript
'use client';

import { useRef, useState, useEffect } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { useSession } from '@/lib/session-context';
import type { AppUIMessage, DataNodeStatusPart } from '@/lib/types';
import { getOpeningQuestion } from '@/lib/opening-questions';
```

**useSession hook consumption pattern** (from `app/page.tsx` lines 16–17):
```typescript
const session = useSession();
// then read session.activeNodeId, session.personName, session.nodeMessages, session.navigateTo
```

**Controlled input + ref pattern** (from `app/page.tsx` lines 17–19, extended for textarea):
```typescript
const [inputValue, setInputValue] = useState('');
const textareaRef = useRef<HTMLTextAreaElement>(null);
const lastMessageRef = useRef<HTMLDivElement>(null);
```

**Error state pattern** (from `app/page.tsx` lines 7–12) — adapt for status:
```typescript
// page.tsx uses:
type SubmitState = | { kind: 'idle' } | { kind: 'submitting' } | { kind: 'error'; message: string };
// NodeChatScreen uses AI SDK status enum instead — no custom SubmitState needed
const isSubmitting = submit.kind === 'submitting';  // → replace with:
const isBusy = status === 'submitted' || status === 'streaming';
const sendDisabled = isBusy || !inputValue.trim();
```

**Button disabled + loading pattern** (from `app/page.tsx` lines 148–153):
```typescript
// page.tsx:
disabled={isSubmitting}
className={`... ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
// NodeChatScreen copies this pattern for the Send button:
disabled={sendDisabled}
className={`... ${sendDisabled ? 'opacity-50 cursor-not-allowed' : ''}`}
```

**Tailwind layout shell pattern** (from `app/page.tsx` lines 94–96):
```typescript
// page.tsx uses:
<main className="min-h-screen bg-cream flex flex-col items-center justify-center px-6 pt-12">
  <div className="w-full max-w-sm">
// NodeChatScreen uses the iOS-safe locked layout instead (h-[100dvh], no justify-center):
<main className="flex flex-col h-[100dvh] bg-cream max-w-sm mx-auto">
  {/* header — fixed height */}
  {/* message list — flex-1 overflow-y-auto */}
  {/* input bar — sticky bottom-0 */}
```

**min-h-[44px] tap target pattern** (from `app/page.tsx` line 122):
```typescript
// page.tsx:
className="mt-1 block w-full min-h-[44px] px-3 py-2 ..."
// Apply same min-h-[44px] to textarea and all buttons in NodeChatScreen
```

**Focus ring / border pattern** (from `app/page.tsx` line 122):
```typescript
className="... border border-pampas rounded-lg focus:border-sage focus:outline-none"
// Copy for textarea input bar
```

**Core useChat initialization** (RESEARCH.md Pattern 1 — verified against codebase types):
```typescript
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
```

**sendMessage with per-request body** (RESEARCH.md Pattern 2):
```typescript
const [exchangeCount, setExchangeCount] = useState(
  // Restore exchange count from stored messages so cap is accurate on re-entry
  () => storedMessages.filter(m => m.role === 'user').length
);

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
        // NEVER send newSession: true — rate limit already consumed on Start screen
      },
    },
  );
  setInputValue('');
  if (textareaRef.current) textareaRef.current.style.height = 'auto';
}
```

**Typing indicator condition** (RESEARCH.md Pattern 3 — includes `submitted` fix):
```typescript
const lastMsg = messages.at(-1);
const showTypingIndicator =
  (status === 'submitted' || status === 'streaming') &&
  (lastMsg?.role !== 'assistant' || !lastMsg?.parts?.some(p => p.type === 'text'));
```

**Node completion detection** (RESEARCH.md Pattern 4 — uses `DataNodeStatusPart` from `lib/types.ts`):
```typescript
// lib/types.ts defines: DataNodeStatusPart = { type: 'data-node-status'; data: { status: 'complete' | 'in-progress' } }
const isNodeComplete = messages.some(m =>
  m.parts.some(
    p => p.type === 'data-node-status' && (p as DataNodeStatusPart).data.status === 'complete'
  )
);
```

**Auto-scroll pattern** (RESEARCH.md Pattern 7):
```typescript
useEffect(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  lastMessageRef.current?.scrollIntoView({
    behavior: reduced ? 'instant' : 'smooth',
    block: 'end',
  });
}, [messages, status]);
// Attach: <div ref={index === messages.length - 1 ? lastMessageRef : undefined} ...>
```

**Auto-resize textarea** (RESEARCH.md Pattern 6):
```typescript
function handleInputChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
  setInputValue(e.target.value);
  e.target.style.height = 'auto';
  e.target.style.height = `${e.target.scrollHeight}px`;
}
// In JSX: rows={1} className="... min-h-[44px] max-h-[96px] resize-none overflow-y-auto"
```

**Back button handler** (RESEARCH.md Code Examples):
```typescript
function handleBack() {
  const hasMessages = messages.length > 1; // > 1 because opening question always present
  session.setNodeMessages(activeNodeId, messages as AppUIMessage[]);
  session.setNodeStatus(activeNodeId, hasMessages ? 'in-progress' : 'incomplete');
  session.navigateTo('timetable');
}
```

**Done button handler**:
```typescript
function handleDone() {
  session.setNodeMessages(activeNodeId, messages as AppUIMessage[]);
  session.setNodeStatus(activeNodeId, 'complete');
  session.navigateTo('timetable');
}
```

**Tailwind color tokens to use** (from `tailwind.config.ts` lines 9–21):
```
bg-cream, text-bark, text-walnut, text-stone, border-pampas,
bg-sage, bg-sage-dark, text-white, hover:bg-sage-dark
bg-sage-tint  ← NEW token (must be added to tailwind.config.ts first)
```

---

### `components/placeholder-timetable-screen.tsx` (new — component, stub)

**Analog:** `app/page.tsx` — layout shell pattern

**Imports + directive pattern** (from `app/page.tsx` lines 1–5):
```typescript
'use client';

import { useSession } from '@/lib/session-context';
```

**Layout shell pattern** (from `app/page.tsx` lines 93–96):
```typescript
<main className="min-h-screen bg-cream flex flex-col items-center justify-center px-6 pt-12">
  <div className="w-full max-w-sm">
    {/* content */}
  </div>
</main>
```

**Session-connected button pattern** (from `app/page.tsx` lines 157–164):
```typescript
<button
  type="button"
  onClick={handleReset}
  className="mt-6 mx-auto block min-h-[44px] px-2 font-sans text-sm text-stone underline hover:text-bark"
>
  Start new session
</button>
```

**What to build:** Minimal stub — heading "Timetable (coming soon)", three placeholder node rows showing `nodeStatuses` from `useSession()`, and a button for each incomplete node that calls `session.navigateTo('chat', nodeId)`. This makes Back/Done navigation testable without a real timetable.

---

### `lib/opening-questions.ts` (new — utility/constants)

**Analog:** `lib/types.ts` — constant export patterns

**Constant export pattern** (from `lib/types.ts` lines 29–32):
```typescript
export const DEFAULT_PERSON_NAME = 'Sarah Mitchell';
export const DEFAULT_SHIFT_TYPE = 'Morning shift';
export const NODE_IDS: readonly NodeId[] = ['personal-care', 'meals', 'activities'] as const;
export const MAX_EXCHANGES_PER_NODE = 7;
```

**Import pattern** (from `lib/types.ts` lines 1–3):
```typescript
import type { UIMessage } from 'ai';

export type NodeId = 'personal-care' | 'meals' | 'activities';
```

**What to build** — use template + function pattern (RESEARCH.md Pattern 9 recommendation):
```typescript
import type { NodeId } from '@/lib/types';

export const OPENING_QUESTION_TEMPLATES: Record<NodeId, string> = {
  'personal-care': "How did {name}'s personal care go this morning?",
  'meals':         "How did {name} go with meals today?",
  'activities':    "What activities did {name} take part in this shift?",
};

export function getOpeningQuestion(nodeId: NodeId, personName: string): string {
  return OPENING_QUESTION_TEMPLATES[nodeId].replace('{name}', personName);
}
```

Note: No `'use client'` — this is a plain `.ts` module, not a React component. Matches `lib/types.ts` pattern.

---

### `app/globals.css` (extend — config)

**Analog:** itself — `app/globals.css`

**Current content pattern** (lines 1–9):
```css
@tailwind base;
@tailwind components;
@tailwind utilities;

/* Brand kit v2 baseline — page background is Cream, body uses DM Sans, headings use Alegreya. */
html, body {
  background-color: #F4F2ED;
  color: #5C554D;
}
```

**What to append** — bounce animation (RESEARCH.md Pattern 8) with scoped class name:
```css
/* Typing indicator dots — NodeChatScreen */
@keyframes bounce {
  0%, 80%, 100% { transform: translateY(0); opacity: 0.4; }
  40%           { transform: translateY(-6px); opacity: 1; }
}

.chat-typing-dot {
  animation: bounce 1.2s ease-in-out infinite;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background-color: #958E85; /* stone */
}
.chat-typing-dot:nth-child(1) { animation-delay: 0s; }
.chat-typing-dot:nth-child(2) { animation-delay: 0.2s; }
.chat-typing-dot:nth-child(3) { animation-delay: 0.4s; }

@media (prefers-reduced-motion: reduce) {
  .chat-typing-dot { animation: none; opacity: 0.6; }
}
```

Note: class name is `.chat-typing-dot` not `.dot` — avoids the generic-name collision pitfall flagged in RESEARCH.md Pitfall 5.

---

### `tailwind.config.ts` (extend — config)

**Analog:** itself — `tailwind.config.ts`

**Current colors.extend pattern** (lines 8–22):
```typescript
colors: {
  cream:  '#F4F2ED',
  bark:   '#4A443D',
  walnut: '#5C554D',
  stone:  '#958E85',
  pampas: '#EAE6DF',
  sage: {
    DEFAULT: '#7A9A7E',
    dark:    '#6B896F',
  },
  'muted-red': '#B85C5C',
},
```

**What to add** — one new token inside the existing `colors` extend object:
```typescript
'sage-tint': '#EEF3EE',
```

The result for the `sage` group:
```typescript
sage: {
  DEFAULT: '#7A9A7E',
  dark:    '#6B896F',
},
'sage-tint': '#EEF3EE',
```

This must be done before `NodeChatScreen` is tested, or `bg-sage-tint` silently no-ops (RESEARCH.md Pitfall 4).

---

## Shared Patterns

### `'use client'` directive
**Source:** `app/page.tsx` line 1 and `lib/session-context.tsx` line 1
**Apply to:** `components/node-chat-screen.tsx`, `components/placeholder-timetable-screen.tsx`, `app/page.tsx` (already has it)
```typescript
'use client';
```

### useSession hook consumption
**Source:** `app/page.tsx` lines 16–17
**Apply to:** `components/node-chat-screen.tsx`, `components/placeholder-timetable-screen.tsx`, `app/page.tsx` (HomeRouter)
```typescript
const session = useSession();
```

### @ai-sdk/anthropic path alias
**Source:** `app/api/chat/route.ts` lines 22–28
**Apply to:** All files referencing project modules — use `@/lib/...` and `@/components/...` path aliases, never relative `../../`
```typescript
import { checkAndIncrement } from '@/lib/rate-limit';
import { buildSystemPrompt } from '@/lib/system-prompt';
import { MAX_EXCHANGES_PER_NODE, NODE_IDS, DEFAULT_PERSON_NAME, type NodeId } from '@/lib/types';
```

### Tailwind min-h-[44px] tap target
**Source:** `app/page.tsx` line 122
**Apply to:** All interactive elements in `NodeChatScreen` and `PlaceholderTimetableScreen`
```typescript
className="... min-h-[44px] ..."
// Also w-11 h-11 for icon-only buttons (44px × 44px)
```

### Error/disabled button opacity pattern
**Source:** `app/page.tsx` lines 148–153
**Apply to:** Send button in `NodeChatScreen`, node buttons in `PlaceholderTimetableScreen`
```typescript
disabled={isBusy}
className={`... ${isBusy ? 'opacity-50 cursor-not-allowed' : ''}`}
```

### useCallback + setState spread pattern
**Source:** `lib/session-context.tsx` lines 35–55
**Apply to:** New `navigateTo` action in `lib/session-context.tsx`
```typescript
const navigateTo = useCallback((screen: 'start' | 'chat' | 'timetable', nodeId?: NodeId) => {
  setState((prev) => ({ ...prev, currentScreen: screen, activeNodeId: nodeId ?? null }));
}, []);
```

---

## No Analog Found

All files have analogs in the existing codebase. No files require falling back to RESEARCH.md patterns only — though RESEARCH.md patterns supplement all analogs above.

---

## Metadata

**Analog search scope:** `app/`, `lib/`, `tailwind.config.ts`, `app/globals.css`
**Files scanned:** 9 source files (full codebase — project is small)
**Pattern extraction date:** 2026-05-11
