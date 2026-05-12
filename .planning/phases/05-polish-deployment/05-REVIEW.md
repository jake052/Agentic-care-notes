---
phase: 05-polish-deployment
reviewed: 2026-05-12T00:00:00Z
depth: standard
files_reviewed: 3
files_reviewed_list:
  - app/page.tsx
  - components/node-chat-screen.tsx
  - components/note-screen.tsx
findings:
  critical: 3
  warning: 4
  info: 2
  total: 9
status: issues_found
---

# Phase 05: Code Review Report

**Reviewed:** 2026-05-12
**Depth:** standard
**Files Reviewed:** 3
**Status:** issues_found

## Summary

Reviewed `app/page.tsx` (StartScreen + HomeRouter), `components/node-chat-screen.tsx` (per-activity AI chat), and `components/note-screen.tsx` (report generation + copy). Cross-file context included `lib/session-context.tsx`, `lib/types.ts`, `lib/opening-questions.ts`, and both API routes.

Three critical blockers were found: a stall timer that aborts the wrong AbortController in `NoteScreen`, a double-drain of the response stream in `StartScreen` that prevents the rate-limit check from being meaningful on retries, and a missing `onKeyDown` handler on the chat textarea that blocks the standard Enter-to-send UX without explanation. Four warnings cover correctness edge cases (exchangeCount/retry mismatch, stall timer resetting on every render, a stuck `status: done` during retry, and a navigation gap). Two info items cover dead branches and a magic timeout constant.

---

## Critical Issues

### CR-01: NoteScreen stall timer aborts the wrong controller

**File:** `components/note-screen.tsx:21-23`

**Issue:** `resetStallTimer` calls `controllerRef.current?.abort()` when the stall fires. But `controllerRef.current` is updated by the `useEffect` on line 113 **for the next generation cycle** — it is not scoped to the closure created by this specific `generate` call. If the user clicks Retry before a stall fires, `controllerRef.current` now points to the *new* controller; when the old stall timer eventually fires it aborts the new fetch instead of the one that originally stalled. The result: a fresh, healthy generation is silently killed.

```tsx
// Bug: controllerRef.current is mutable — it may already point to a different controller
stallTimer = setTimeout(() => {
  controllerRef.current?.abort(); // aborts whoever happens to be current, not `signal`'s owner
}, 15_000);
```

**Fix:** Capture the signal's abort method directly — the `AbortSignal` is already in scope:

```tsx
// generate already receives `signal: AbortSignal` as its argument
// Pass the controller into generate so the stall timer can call abort() on it:
const generate = useCallback(async (signal: AbortSignal, controller: AbortController) => {
  function resetStallTimer() {
    if (stallTimer) clearTimeout(stallTimer);
    stallTimer = setTimeout(() => controller.abort(), 15_000);
  }
  // ...
}, [...]);

// In useEffect:
const controller = new AbortController();
controllerRef.current = controller;
generate(controller.signal, controller);
```

Alternatively, close over the local `controller` in `useEffect` and remove `controllerRef` from `resetStallTimer` entirely.

---

### CR-02: StartScreen streams the body but discards all content — rate-limit session is consumed even when navigation is skipped

**File:** `app/page.tsx:109-119`

**Issue:** `StartScreen.handleSubmit` opens the chat stream and reads every byte purely to drain it (lines 112-116), but it discards every chunk — including any data parts the server might have written. The purpose appears to be warming up the rate-limit counter on the server. However, the drain loop holds `submit` in `'submitting'` state and blocks navigation to `'timetable'` until the *entire stream* is consumed. If the stream is large or slow, the user is stuck on the loading screen. Worse, if the user navigates away or the component unmounts while streaming, `reader.cancel()` in the `finally` block runs, which is correct, but the `AbortController.abort()` in `handleReset` fires *after* the rate-limit has already been incremented on the server — the session slot is permanently consumed even if the user never reaches the timetable.

More critically: after the loop finishes, the code calls `clearTimeout(stallTimeout)` **a second time** (line 121) after it was already called on line 99. The first `clearTimeout` on line 99 is inside `if (response.body)`, which is only entered when `response.body` is truthy. If the response has no body, line 99 is never reached, `stallTimeout` is never cleared, and the abort fires 15 seconds later setting `submit` to `'error'` even though the response already returned `200 OK`. This creates a phantom "The request timed out" error on a successful response.

```ts
// Line 99: clearTimeout only runs if response.body is truthy — else falls through
clearTimeout(stallTimeout); // inside if (response.body) {

// ...

// Line 121: second clearTimeout — only helps if response.body was truthy
clearTimeout(stallTimeout);
```

**Fix:** Unconditionally clear `stallTimeout` immediately after `if (!response.ok)` exits, before any body reading:

```ts
if (!response.ok) {
  setSubmit({ kind: 'error', message: 'Could not start session. Try again.' });
  return;
}
clearTimeout(stallTimeout); // clear here, unconditionally, before body read
if (response.body) {
  // drain...
}
```

---

### CR-03: ChatScreen textarea has no Enter-to-send handler — mobile workers cannot submit without the send button

**File:** `components/node-chat-screen.tsx:306-315`

**Issue:** The `<textarea>` has no `onKeyDown` handler. On desktop, users expect Enter to send (or Shift+Enter for newlines). On mobile, the "Send" / "Return" key on a software keyboard will insert a newline rather than submitting. For a care notes app intended for support workers on phones, this is a functional blocker: the send arrow button requires precise tapping, but no keyboard shortcut exists. The spec (TECH-04) requires 44px tap targets, which the send button satisfies, but the absence of any Enter-to-send path means physically-impaired or hurrying workers have no alternative.

**Fix:**

```tsx
function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    if (!sendDisabled) handleSend();
  }
}

// On the textarea:
<textarea
  onKeyDown={handleKeyDown}
  // ...
/>
```

---

## Warnings

### WR-01: handleRetry sends at the wrong exchangeCount — server receives a stale exchange number

**File:** `components/node-chat-screen.tsx:149-170`

**Issue:** When `handleRetry` fires, it re-sends the last user message using `exchangeCount` (line 163), which was already incremented in `handleSend` for that turn. This means the server sees the correct exchange number on the first send, but if the response stalls and the user retries, the server receives the same `exchangeNumber` again — which is correct *in isolation* but the AI system prompt uses `exchangeNumber` to decide how many turns remain. If the model internally counted that exchange, this creates an off-by-one in the remaining-turns logic that can surface as premature wrap-up on the final exchange.

Additionally, `handleRetry` does not increment `exchangeCount`, so a stall-and-retry cycle leaves the local counter behind the server's view of the conversation when the retry succeeds. The next user send will then re-use the same `exchangeCount`, sending `exchangeNumber: N` twice for two different AI turns.

**Fix:** Track whether the most recent exchange was successfully responded to. Only increment `exchangeCount` on a confirmed successful AI response, not speculatively in `handleSend`.

---

### WR-02: Stall timer resets on every `messages` reference change, not just on new streaming tokens

**File:** `components/node-chat-screen.tsx:66-79`

**Issue:** The stall-detection `useEffect` depends on `[messages, status, stop]`. The `messages` array from `useChat` is a new reference on every render during streaming (each token causes a state update and a new array). This means `clearTimeout` + `setTimeout` runs on *every streaming token*, repeatedly resetting the 15-second stall timer back to zero. A very fast stream that delivers tokens steadily would never trigger the stall detection, which is acceptable. But a stream that delivers tokens in bursts followed by a pause can reset the timer after the last burst, giving the timer a full 15 additional seconds from that point — the effective stall window is unbounded in the worst case.

The intent is clearly to detect when the stream *stops* delivering tokens. The timer should start only when `status` transitions to `'streaming'`, not reset on every token.

**Fix:**

```tsx
const streamStartRef = useRef<boolean>(false);

useEffect(() => {
  if (status === 'streaming' && !streamStartRef.current) {
    streamStartRef.current = true;
    const timer = setTimeout(() => { stop(); setStalled(true); }, 15_000);
    stallTimerRef.current = timer;
  }
  if (status !== 'streaming') {
    streamStartRef.current = false;
    if (stallTimerRef.current) { clearTimeout(stallTimerRef.current); stallTimerRef.current = null; }
    setStalled(false);
  }
  return () => { if (stallTimerRef.current) clearTimeout(stallTimerRef.current); };
}, [status, stop]);
```

---

### WR-03: NoteScreen `status` is not reset to `'generating'` before the new fetch begins during retry — `'done'` card may flash

**File:** `components/note-screen.tsx:119-124`

**Issue:** `handleRetry` sets `status` to `'generating'` and increments `generationKey`, which triggers the `useEffect`. However, state updates are batched in React 18 — both `setStatus('generating')` and `setGenerationKey` flush synchronously before the next render. This is fine. The concern is subtler: the `generate` callback is recreated whenever `session.personName`, `session.shiftType`, `session.nodeMessages`, or `session.handoverAnswer` changes (line 110 dep array). If the user triggers a retry and then quickly navigates to `timetable` and back (causing session state to update), the `useEffect` fires a *new* generation while the previous `AbortController` signal may not yet be aborted. The `controllerRef.current?.abort()` in the cleanup fires, but the new `generate` call also gets the new signal. This is mostly safe, but the `controllerRef` mutation in the `useEffect` body (line 114) and in `generate`'s stall timer (CR-01 above) creates a race that can leave the component showing `status: 'error'` for a valid session.

**Fix:** Resolve CR-01 first (pass controller explicitly). Then ensure `handleRetry` aborts the current controller before setting new state:

```tsx
function handleRetry() {
  controllerRef.current?.abort(); // abort immediately, before state change
  setNoteText('');
  setStatus('generating');
  setGenerationKey((k) => k + 1);
}
```

Note: the current code already calls `controllerRef.current?.abort()` on line 120 — this warning concerns the ordering combined with CR-01's race condition. Fix CR-01 to make this safe.

---

### WR-04: HomeRouter navigates to `'timetable'` when `activeNodeId` is missing on `'chat'` screen — but `navigateTo` is called during render

**File:** `app/page.tsx:24-26`

**Issue:** Inside `HomeRouter`'s render function (lines 24-26), when `currentScreen === 'chat'` and `activeNodeId` is null, the code calls `session.navigateTo(...)` directly during rendering. Calling a context state setter during a render cycle is a React anti-pattern — it triggers a state update inside a render, which causes React to immediately re-render. While React 18 handles this without crashing (it re-renders synchronously), it is fragile: if any future middleware or strict mode check treats this as a side-effect, it will fire twice or log warnings. The same pattern appears for `'transcript'` on line 36-39.

**Fix:** Replace with a `useEffect`:

```tsx
// At the top of HomeRouter, before the conditional returns:
useEffect(() => {
  if (session.currentScreen === 'chat' && !session.activeNodeId) {
    session.navigateTo(session.sessionStarted ? 'timetable' : 'start');
  }
  if (session.currentScreen === 'transcript' && !session.activeNodeId) {
    session.navigateTo('timetable');
  }
}, [session]);
```

---

## Info

### IN-01: Dead branch — `response.body` check in StartScreen is always truthy for a streaming response

**File:** `app/page.tsx:109`

**Issue:** `if (response.body)` guards the stream drain. A `200 OK` from `createUIMessageStreamResponse` always has a non-null body (it is a `ReadableStream`). The `null` case cannot occur in practice for this endpoint. The guard is harmless but introduces dead code and makes the clearTimeout placement misleading (see CR-02).

**Fix:** Remove the guard and unconditionally read the body (after moving the `clearTimeout` fix from CR-02):

```ts
const reader = response.body!.getReader();
```

---

### IN-02: Magic number `15_000` duplicated across three files without a named constant

**File:** `app/page.tsx:76`, `components/node-chat-screen.tsx:70`, `components/note-screen.tsx:21`

**Issue:** The 15-second stall/abort timeout is spelled `15_000` in three separate places. If it needs to change (e.g., for slower networks in the field), all three sites must be updated manually.

**Fix:** Extract to a shared constant in `lib/types.ts` or a new `lib/constants.ts`:

```ts
export const STALL_TIMEOUT_MS = 15_000;
```

---

_Reviewed: 2026-05-12_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
