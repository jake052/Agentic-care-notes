---
phase: 03-timetable-session-flow
reviewed: 2026-05-11T12:00:00Z
depth: standard
files_reviewed: 8
files_reviewed_list:
  - app/page.tsx
  - components/handover-screen.tsx
  - components/node-chat-screen.tsx
  - components/placeholder-note-screen.tsx
  - components/timetable-screen.tsx
  - components/transcript-screen.tsx
  - lib/session-context.tsx
  - lib/types.ts
findings:
  critical: 2
  warning: 4
  info: 1
  total: 7
status: issues_found
---

# Phase 3: Code Review Report

**Reviewed:** 2026-05-11T12:00:00Z
**Depth:** standard
**Files Reviewed:** 8
**Status:** issues_found

## Summary

Phase 3 adds the timetable screen, transcript view, handover screen, and placeholder note screen, wiring them into the HomeRouter. The session context manages all state. Components are cleanly structured, accessibility is well-considered, and the mobile-first patterns (100dvh, 44px tap targets, iOS keyboard handling) are correctly applied.

However, there are two critical issues: a race condition that can navigate users to a timetable with empty session state after a reset, and a silent routing fallthrough that swallows bad state instead of surfacing it. There are also several warnings around stale closures, missing client-side enforcement of the exchange cap, and an unnecessary API call that discards its response.

## Critical Issues

### CR-01: Race condition -- reset during in-flight fetch navigates to empty timetable

**File:** `app/page.tsx:61-107`
**Issue:** In `handleSubmit`, three session mutations (`setPersonName`, `setShiftType`, `startSession`) and the fetch call are not guarded by an abort mechanism. If the user taps "Start new session" while the fetch is in-flight, `session.resetSession()` fires (clearing all state and setting `currentScreen` back to `'start'`). When the fetch eventually resolves, the stale closure calls `session.navigateTo('timetable')` on line 107, which succeeds because `navigateTo` is a stable `useCallback` that mutates the shared context. The user lands on the timetable with a fully reset (empty) session -- no person name, all nodes incomplete, a confusing blank state.
**Fix:**
```typescript
// Add an AbortController and check for staleness:
async function handleSubmit(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const trimmedName = nameInput.trim();
  if (trimmedName.length === 0) {
    setSubmit({ kind: 'error', message: EMPTY_NAME_MESSAGE });
    return;
  }

  session.setPersonName(trimmedName);
  session.setShiftType(shiftInput.trim());
  session.startSession();
  setSubmit({ kind: 'submitting' });

  const controller = new AbortController();
  // Store controller so handleReset can abort:
  abortRef.current = controller;

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ /* ... */ }),
      signal: controller.signal,
    });

    if (controller.signal.aborted) return; // Reset happened during fetch
    // ... rest of handler
  } catch (err) {
    if (controller.signal.aborted) return;
    setSubmit({ kind: 'error', message: 'Network error. Try again.' });
  }
}

function handleReset() {
  abortRef.current?.abort();
  session.resetSession();
  setNameInput(DEFAULT_PERSON_NAME);
  setShiftInput(DEFAULT_SHIFT_TYPE);
  setSubmit({ kind: 'idle' });
}
```

### CR-02: Silent routing fallthrough when screen/node state is inconsistent

**File:** `app/page.tsx:20-44`
**Issue:** If `currentScreen` is `'chat'` but `activeNodeId` is null (or `'transcript'` without a node), the condition on lines 23/31 fails and the router falls through to `<StartScreen />`. The user sees the start screen with no indication of what went wrong. This silently hides a state inconsistency that should never occur, making debugging impossible. A defensive guard that crashes visibly (in dev) or recovers explicitly (in prod) is safer than a silent fallthrough.
**Fix:**
```typescript
if (session.currentScreen === 'chat') {
  if (!session.activeNodeId) {
    // State inconsistency: chat screen requires an active node.
    // Recover by redirecting to timetable if session started, else start.
    if (session.sessionStarted) {
      session.navigateTo('timetable');
      return null;
    }
    // Fall through to StartScreen intentionally
  } else {
    return <NodeChatScreen />;
  }
}

if (session.currentScreen === 'transcript') {
  if (!session.activeNodeId) {
    session.navigateTo('timetable');
    return null;
  }
  return <TranscriptScreen />;
}
```

## Warnings

### WR-01: `resetSession` captures stale initial-state object via eager evaluation

**File:** `lib/session-context.tsx:73-75`
**Issue:** `buildInitialState()` is called with parentheses inside the `useCallback`, meaning it executes once at mount time and the resulting object is frozen in the closure. Every subsequent `resetSession()` call passes the same object reference to `setState`. While this works in practice due to React's immutable update pattern (intervening mutations create new object references, so React always sees a different `!==` comparison), the idiomatic and safer pattern is to pass a factory function to `setState`. This avoids capturing a single object reference that could cause a skipped re-render if `resetSession` were ever called twice consecutively.
**Fix:**
```typescript
const resetSession = useCallback(() => {
  setState(buildInitialState); // Pass function reference, not call result
}, []);
```

### WR-02: No client-side enforcement of 7-exchange cap

**File:** `components/node-chat-screen.tsx:56-99`
**Issue:** `exchangeCount` is tracked in state (line 56) and incremented on send (line 111), but it is never compared against `MAX_EXCHANGES_PER_NODE` to disable the input. The send button's `sendDisabled` on line 99 only checks `isBusy`, `isNodeComplete`, and empty input. If the AI fails to call `completeNode` after 7 exchanges, the user can continue sending messages indefinitely. The comment on line 9 says "NODE-04 (7-exchange cap -- server enforced)" but the server only instructs the AI to wrap up via the system prompt -- it does not reject requests past 7 exchanges.
**Fix:**
```typescript
import { MAX_EXCHANGES_PER_NODE } from '@/lib/types';

// Add to sendDisabled computation (line 99):
const atExchangeLimit = exchangeCount >= MAX_EXCHANGES_PER_NODE;
const sendDisabled = isBusy || isNodeComplete || atExchangeLimit || inputValue.trim().length === 0;
```

### WR-03: Start screen fires and discards a full API call, wasting tokens

**File:** `app/page.tsx:67-104`
**Issue:** The start screen sends a POST to `/api/chat` with `nodeId: 'personal-care'` and a `__begin__` message. The AI responds with a streamed answer that is fully read (lines 94-103) and then discarded. This consumes API tokens (GPT-4o call) and latency for no functional benefit -- the user lands on the timetable, not the chat. The rate-limit check could be done with a cheaper dedicated endpoint instead of a full LLM call.
**Fix:** Create a lightweight `/api/session/start` endpoint that only checks/increments the rate limit and returns 200/429, or move the rate-limit check to happen when the user first opens a chat node rather than on the start screen.

### WR-04: Typing indicator persists if AI calls `completeNode` tool without text

**File:** `components/node-chat-screen.tsx:84-87`
**Issue:** `showTypingIndicator` is true when `isBusy && !lastMsgHasText`. If the AI's final step is a `completeNode` tool call with no accompanying text part, the last assistant message will have tool-call parts but no text parts. `lastMsgHasText` stays false, and the typing indicator remains visible alongside the "Conversation complete" banner until the stream ends. This creates a brief but confusing visual state where both the typing dots and the completion banner are shown simultaneously.
**Fix:**
```typescript
const showTypingIndicator = isBusy && !lastMsgHasText && !isNodeComplete;
```

## Info

### IN-01: `console.error` in API route

**File:** `app/api/chat/route.ts:126`
**Issue:** `console.error('[/api/chat] stream error:', err)` is present in the production API route. While useful for debugging, it will appear in Vercel function logs in production. This is acceptable for a demo app but should be noted for any production hardening.
**Fix:** No action required for demo scope. For production, replace with a structured logging solution.

---

_Reviewed: 2026-05-11T12:00:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
