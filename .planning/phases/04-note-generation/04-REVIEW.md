---
phase: 04-note-generation
reviewed: 2026-05-11T00:00:00Z
depth: standard
files_reviewed: 4
files_reviewed_list:
  - lib/report-prompt.ts
  - app/api/report/route.ts
  - components/note-screen.tsx
  - app/page.tsx
findings:
  critical: 4
  warning: 5
  info: 0
  total: 9
status: issues_found
---

# Phase 4: Code Review Report

**Reviewed:** 2026-05-11
**Depth:** standard
**Files Reviewed:** 4
**Status:** issues_found

## Summary

Phase 4 adds the `/api/report` streaming endpoint and `NoteScreen` component. The architecture is sound and follows the existing AI SDK v6 stream patterns from `/api/chat`. However, four blockers were found: a dead-code bug that silently breaks a defined output rule, two prompt-injection vectors, and a missing rate-limit gate on a paid API call. Five warnings cover user-facing error handling gaps and input hygiene.

---

## Critical Issues

### CR-01: `unrecordedNodes` array is built but never injected — rule 8 silently breaks

**File:** `lib/report-prompt.ts:19-24, 57`

**Issue:** The function populates `unrecordedNodes` with labels for skipped nodes, then rule 8 in the prompt instructs the model to end with `"Not recorded this shift: [list]"`. But `unrecordedNodes` is never referenced in the returned string. The model has no data to satisfy rule 8 and will either hallucinate node names or omit the line entirely regardless of what was actually skipped. This is a logic bug: the array is dead code.

**Fix:**
```typescript
// After rule 8 in the prompt array, append the actual list:
`8. End with: Not recorded this shift: [list unrecorded node names, comma-separated]. If all nodes were recorded, omit this line entirely.`,
// ADD these lines:
``,
unrecordedNodes.length > 0
  ? `NODES NOT RECORDED THIS SHIFT: ${unrecordedNodes.join(', ')}`
  : `ALL NODES WERE RECORDED THIS SHIFT (omit the "Not recorded" line).`,
```

The data must be in the prompt body, not just described as a rule, because the model cannot infer which nodes were skipped from the transcript alone.

---

### CR-02: `shiftType` injected into system prompt without newline sanitization — prompt injection

**File:** `lib/report-prompt.ts:47, 54`

**Issue:** `personName` is sanitized (`replace(/[\r\n]/g, ' ')`), but `shiftType` is injected raw in two places:

```
`Shift type: ${shiftType}.`          // line 47
`5. Begin with: ${safeName} — ${shiftType}, [today's date]`  // line 54
```

A `shiftType` value containing `\n` characters will insert new lines directly into the numbered-rule section of the system prompt, potentially overriding downstream instructions. The Zod schema only enforces `.max(120)` — no newline rejection. While this is a demo, the same API surface receives values from a client-side text field with no server-side newline stripping.

**Fix:**
```typescript
const safeName = personName.replace(/[\r\n]/g, ' ').trim();
const safeShift = shiftType.replace(/[\r\n]/g, ' ').trim();   // ADD

// Then use safeShift everywhere shiftType was used:
`Shift type: ${safeShift}.`
`5. Begin with: ${safeName} — ${safeShift}, [today's date]`
```

---

### CR-03: `handoverAnswer` injected into system prompt with no length cap or sanitization

**File:** `lib/report-prompt.ts:41-43` / `app/api/report/route.ts:20`

**Issue:** `handoverAnswer` is inserted raw:
```typescript
`HANDOVER NOTE FROM WORKER: ${handoverAnswer}`
```

The Zod schema is `z.string().nullable()` with no `.max()`. The `HandoverScreen` textarea has no `maxLength` attribute. A worker (or a crafted request) can send an arbitrarily long string or one containing newlines and prompt-control phrases, which are injected verbatim into the system prompt after all the formatting rules — the classic "ignore previous instructions" position.

**Fix:**
```typescript
// In route.ts schema:
handoverAnswer: z.string().max(500).nullable(),

// In report-prompt.ts:
const safeHandover = handoverAnswer?.replace(/[\r\n]/g, ' ').trim() ?? null;
const handoverSection = safeHandover
  ? `HANDOVER NOTE FROM WORKER: ${safeHandover}`
  : 'No handover note provided.';
```

Also add `maxLength={500}` to the `<textarea>` in `HandoverScreen`.

---

### CR-04: `/api/report` has no rate limiting — unbounded paid API calls

**File:** `app/api/report/route.ts:23-58`

**Issue:** `/api/chat` checks `checkAndIncrement()` and returns 429 when the daily limit is hit. `/api/report` has no equivalent guard. Any caller can POST to `/api/report` repeatedly, each time triggering a full GPT-4o generation (150-500 words), bypassing the session gate entirely. The rate limit exists to contain token spend; this route defeats it.

**Fix:**
```typescript
import { checkAndIncrement } from '@/lib/rate-limit';

export async function POST(req: Request): Promise<Response> {
  // Rate-limit every report generation (one per session is expected).
  const { allowed } = checkAndIncrement();
  if (!allowed) {
    return new Response("Today's demo limit has been reached. Please try again tomorrow.", {
      status: 429,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  }
  // ... rest of handler
```

If the intent is to share a single counter across both routes (50 combined), `checkAndIncrement` can be called here without change. If separate limits are desired, extract a `checkAndIncrementReport()` with its own counter.

---

## Warnings

### WR-01: `status === 'error'` set but never rendered — user sees a blank card with no message

**File:** `components/note-screen.tsx:6, 34, 82-85, 103-125`

**Issue:** `NoteStatus` includes `'error'` and `setStatus('error')` is called in two places (lines 34, 85). The JSX renders a spinner message for `'generating'` (line 115) but has no branch for `'error'`. When generation fails, the spinner disappears and the user is left with an empty white card and no indication of what went wrong. The Copy button also becomes enabled (see WR-02).

**Fix:**
```tsx
{status === 'generating' && (
  <p className="mt-2 font-sans text-sm font-normal text-stone">
    Generating your note...
  </p>
)}
{status === 'error' && (
  <p className="mt-2 font-sans text-sm font-normal text-muted-red" role="alert">
    Could not generate note. Please go back and try again.
  </p>
)}
```

---

### WR-02: Copy button enabled when `status === 'error'` — copies empty string silently

**File:** `components/note-screen.tsx:101`

**Issue:** `copyDisabled` is `status === 'generating'`. When status is `'error'`, the button is enabled and `noteText` is `''` (or partial). Tapping Copy writes an empty string to the clipboard with no feedback to the user.

**Fix:**
```typescript
const copyDisabled = status === 'generating' || status === 'error';
```

---

### WR-03: `navigator.clipboard.writeText` has no `.catch()` — silent failure on non-HTTPS or denied permission

**File:** `components/note-screen.tsx:95-98`

**Issue:**
```typescript
navigator.clipboard.writeText(noteText).then(() => {
  setShowToast(true);
  setTimeout(() => setShowToast(false), 2500);
});
```
`navigator.clipboard` is `undefined` on non-secure contexts (HTTP) and `.writeText()` rejects if the user denies the Clipboard Write permission. There is no `.catch()`. An unhandled promise rejection is thrown silently — the worker sees no feedback and does not know the copy failed.

**Fix:**
```typescript
navigator.clipboard.writeText(noteText).then(() => {
  setShowToast(true);
  setTimeout(() => setShowToast(false), 2500);
}).catch(() => {
  // Clipboard unavailable — surface a user-visible error
  alert('Could not copy to clipboard. Please select and copy the text manually.');
});
```

---

### WR-04: Node with messages but zero text parts produces a header-only transcript section

**File:** `lib/report-prompt.ts:27-38`

**Issue:** The early-exit check at line 23 is `if (!messages || messages.length === 0)`. A node that has messages whose parts are exclusively `data-node-status` parts (no `text` parts) passes this check and reaches line 27. `lines` is initialized with the section header, but the inner loop skips every message (`text.length === 0`), so `transcriptSections` receives only `"--- Personal Care ---"` with no conversation content. The model sees the section header, infers the node was visited, and will attempt to write something about it — but has no actual data to use. The node is also not added to `unrecordedNodes`.

**Fix:**
```typescript
const lines: string[] = [`--- ${NODE_LABELS[nodeId]} ---`];
for (const m of messages) {
  // ... existing text extraction
  if (text.length === 0) continue;
  const prefix = m.role === 'user' ? 'Worker' : 'AI';
  lines.push(`${prefix}: ${text}`);
}

// Only include the section if there is actual conversation content:
if (lines.length > 1) {
  transcriptSections.push(lines.join('\n'));
} else {
  unrecordedNodes.push(NODE_LABELS[nodeId]);
}
```

---

### WR-05: Missing final `TextDecoder.decode()` flush — multi-byte sequences at chunk boundaries truncated

**File:** `components/note-screen.tsx:40, 47`

**Issue:** The decoder is created at line 40 and used with `{ stream: true }` inside the loop, which is correct for incremental decoding. However, after `done === true` breaks the loop, there is no final `decoder.decode()` call (without `stream: true`) to flush any internally buffered bytes. If the last chunk ends mid-way through a multi-byte UTF-8 character (e.g., an em dash `—`, a degree symbol, or any non-ASCII character), the final character will be silently dropped. Care notes may contain names or terms with accented characters.

**Fix:**
```typescript
while (true) {
  const { done, value } = await reader.read();
  if (done) break;
  buffer += decoder.decode(value, { stream: true });
  // ... process lines
}
// Flush any remaining bytes in the decoder:
buffer += decoder.decode(); // no args = flush mode
// Process remaining buffer content...
if (buffer.startsWith('0:')) { ... }
```

---

_Reviewed: 2026-05-11_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
