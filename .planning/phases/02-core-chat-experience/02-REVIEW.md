---
phase: 02-core-chat-experience
reviewed: 2026-05-11T14:00:00Z
depth: standard
files_reviewed: 7
files_reviewed_list:
  - components/node-chat-screen.tsx
  - components/placeholder-timetable-screen.tsx
  - lib/session-context.tsx
  - lib/opening-questions.ts
  - app/page.tsx
  - tailwind.config.ts
  - app/globals.css
findings:
  critical: 1
  warning: 3
  info: 1
  total: 5
status: issues_found
---

# Phase 2: Code Review Report

**Reviewed:** 2026-05-11T14:00:00Z
**Depth:** standard
**Files Reviewed:** 7
**Status:** issues_found

## Summary

Phase 2 delivers the NodeChatScreen with streaming AI chat, typing indicator, iOS keyboard handling, opening-question preload, and node-completion detection. The implementation correctly follows most critical AI SDK v6 patterns documented in CLAUDE.md and the Phase 2 CONTEXT.md: `sendMessage` with per-request body, `data-node-status` accessed via `part.data.status`, typing indicator on both `submitted` and `streaming`, `sticky` input bar (not `position:fixed`), and opening questions seeded as `initialMessages` without an API call. One critical build-breaking defect was found (Tailwind content config), plus three behavioural warnings. Cross-references to `lib/types.ts`, `app/api/chat/route.ts`, `lib/system-prompt.ts`, and `lib/rate-limit.ts` were checked -- no issues introduced by this phase.

## Critical Issues

### CR-01: Tailwind content config missing `./components/**` -- production CSS will be broken

**File:** `tailwind.config.ts:4-6`
**Issue:** The `content` array only scans `./app/**/*.{ts,tsx}` and `./lib/**/*.{ts,tsx}`. Both Phase 2 deliverables (`node-chat-screen.tsx` and `placeholder-timetable-screen.tsx`) live in `./components/`, which is not in the content list. Tailwind's JIT/purge step will not detect any classes used in these files. Every Tailwind utility class in the components directory -- `bg-cream`, `bg-sage-tint`, `border-pampas`, `shadow-card`, `rounded-2xl`, `flex-col`, `h-[100dvh]`, `overflow-y-auto`, `sticky`, etc. -- will be absent from the production CSS bundle. The chat screen and timetable stub will render completely unstyled in any non-dev build.

In `dev` mode with Next.js, Tailwind may still JIT-compile classes because `next dev` includes the entire project in its module graph, masking this defect during development. It surfaces as a **hard break on `next build` / production deployment**.

**Fix:**
```ts
// tailwind.config.ts, lines 4-6
content: [
  './app/**/*.{ts,tsx}',
  './components/**/*.{ts,tsx}',
  './lib/**/*.{ts,tsx}',
],
```

## Warnings

### WR-01: Input bar remains active after node completion -- user can send messages past the "Conversation complete" pill

**File:** `components/node-chat-screen.tsx:83-84`
**Issue:** `sendDisabled` is computed as `isBusy || inputValue.trim().length === 0`. It does not account for `isNodeComplete`. After the AI calls `completeNode` and the "Conversation complete" pill renders, the user can still type and send additional messages. These messages hit `/api/chat` with an `exchangeNumber` beyond the point the AI decided the conversation was done. The UX contradicts the visible "Conversation complete" label, and the extra exchanges waste API tokens.

**Fix:**
```tsx
// line 84
const sendDisabled = isBusy || inputValue.trim().length === 0 || isNodeComplete;
```

Optionally, hide the input bar entirely when complete:
```tsx
{/* Input bar */}
{!isNodeComplete && (
  <div className="sticky bottom-0 ...">
    {/* textarea + send button */}
  </div>
)}
```

### WR-02: Active AI stream not aborted when navigating away via Back button

**File:** `components/node-chat-screen.tsx:139-144`
**Issue:** `handleBack` saves messages and navigates to the timetable but does not call `stop()` (available from `useChat`) to abort the in-flight stream. The `useChat` hook in AI SDK v6 does NOT abort on unmount -- the `Chat` class holds an active `AbortController` that is only cancelled by an explicit `stop()` call. If the user presses Back while the AI is streaming, the HTTP connection remains open in the background until the response completes or times out (up to `maxDuration = 30s`). On re-entry to the same node, a new `useChat` instance is created, leaving the orphaned stream consuming server resources.

**Fix:**
```tsx
// Destructure stop from useChat
const { messages, sendMessage, status, stop } = useChat<AppUIMessage>({
  messages: initialMessages,
  transport: new DefaultChatTransport({ api: '/api/chat' }),
});

// In handleBack:
function handleBack() {
  stop(); // abort any active stream before navigating
  const hasUserMessage = messages.some((m) => m.role === 'user');
  session.setNodeMessages(activeNodeId, messages as AppUIMessage[]);
  session.setNodeStatus(activeNodeId, hasUserMessage ? 'in-progress' : 'incomplete');
  session.navigateTo('timetable');
}
```

### WR-03: `NODE_LABELS` constant duplicated in three files

**File:** `components/node-chat-screen.tsx:19-23`, `components/placeholder-timetable-screen.tsx:11-15`, `lib/system-prompt.ts:16-20`
**Issue:** The same `Record<NodeId, string>` mapping is defined independently in three files. If a node is added or renamed, all three must be updated in lockstep. `lib/system-prompt.ts` already exports the constant, so the other two files should import from there -- or all three should import from a shared `lib/constants.ts`.

**Fix:**
```tsx
// In node-chat-screen.tsx and placeholder-timetable-screen.tsx:
import { NODE_LABELS } from '@/lib/system-prompt';
// Remove the local NODE_LABELS definition.
```

Or move to a shared constants file if coupling to `system-prompt` feels wrong:
```ts
// lib/constants.ts
export const NODE_LABELS: Record<NodeId, string> = {
  'personal-care': 'Personal Care',
  meals: 'Meals',
  activities: 'Activities',
};
```

## Info

### IN-01: `new DefaultChatTransport()` instantiated in render body without memoization

**File:** `components/node-chat-screen.tsx:56`
**Issue:** `new DefaultChatTransport({ api: '/api/chat' })` is created on every render of `NodeChatScreenInner`. The `useChat` hook only reads the transport on mount (via `useRef`), so subsequent instances are created and immediately discarded. While not a functional bug, it allocates an object per render for no reason and can confuse readers into thinking the transport is re-evaluated.

**Fix:**
```tsx
const transport = useMemo(() => new DefaultChatTransport({ api: '/api/chat' }), []);

const { messages, sendMessage, status, stop } = useChat<AppUIMessage>({
  messages: initialMessages,
  transport,
});
```

---

_Reviewed: 2026-05-11T14:00:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
