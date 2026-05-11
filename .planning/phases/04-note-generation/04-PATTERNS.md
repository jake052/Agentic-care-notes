# Phase 4: Note Generation — Pattern Map

**Mapped:** 2026-05-11
**Files analyzed:** 4 new/modified files
**Analogs found:** 4 / 4

---

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `app/api/report/route.ts` | route (API handler) | streaming, request-response | `app/api/chat/route.ts` | exact (same SDK pattern, simpler — no tools) |
| `lib/report-prompt.ts` | utility (prompt builder) | transform | `lib/system-prompt.ts` | exact (same template-literal builder pattern) |
| `components/note-screen.tsx` | component | streaming, event-driven | `components/placeholder-note-screen.tsx` + `app/page.tsx` (StartScreen fetch block) | role-match + streaming pattern from StartScreen |
| `app/page.tsx` (import swap) | route (page) | request-response | `app/page.tsx` itself | exact (one-line import change) |

---

## Pattern Assignments

### `app/api/report/route.ts` (route, streaming)

**Analog:** `app/api/chat/route.ts`

**Imports pattern** (lines 12–29):
```typescript
import {
  streamText,
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  type UIMessage,
} from 'ai';
import { openai } from '@ai-sdk/openai';
import { z } from 'zod';
import { buildReportPrompt } from '@/lib/report-prompt';
import { NODE_IDS, type NodeId } from '@/lib/types';
```

Note: `/api/report` does NOT import `tool`, `checkAndIncrement`, or `buildSystemPrompt`. It drops the tools import entirely (no completeNode) and does not increment the rate limit (session already counted per CONTEXT.md decision).

**maxDuration declaration** (line 31):
```typescript
export const maxDuration = 30;
```

**Zod validation pattern** (lines 38–44 of analog):
```typescript
const ReportRequestSchema = z.object({
  personName: z.string().min(1).max(120),
  shiftType: z.string().min(1).max(120),
  nodeMessages: z.record(z.enum(NODE_IDS as unknown as [NodeId, ...NodeId[]]), z.array(z.any())),
  handoverAnswer: z.string().nullable(),
});
```

**Request parsing + validation block** (lines 46–65 of analog — copy structure verbatim):
```typescript
export async function POST(req: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response('Invalid JSON', { status: 400 });
  }

  const parsed = ReportRequestSchema.safeParse(body);
  if (!parsed.success) {
    return new Response(`Invalid request: ${parsed.error.message}`, { status: 400 });
  }
  const { personName, shiftType, nodeMessages, handoverAnswer } = parsed.data;
```

**Core streaming pattern — simplified (no tools, no onStepFinish)** (lines 106–131 of analog):

The `/api/report` route is simpler than `/api/chat` — same `createUIMessageStream` wrapper but `streamText` has no `tools:` field and no `onStepFinish:`. Copy the wrapper structure and drop both:

```typescript
  const stream = createUIMessageStream({
    execute: async ({ writer }) => {
      const result = streamText({
        model: openai('gpt-4o'),
        system: buildReportPrompt({ personName, shiftType, nodeMessages, handoverAnswer }),
        messages: [], // single-shot generation — no conversation history
      });
      writer.merge(result.toUIMessageStream());
    },
    onError: (err) => {
      console.error('[/api/report] stream error:', err);
      return err instanceof Error ? err.message : 'Stream error';
    },
  });

  return createUIMessageStreamResponse({ stream });
```

**What to omit vs /api/chat:**
- No `tool()` import or `completeNode` definition
- No `tools:` field on `streamText`
- No `onStepFinish` callback
- No `checkAndIncrement()` call (rate limit was incremented on session start)
- No `NodeIdSchema` or `ChatRequestSchema` — use `ReportRequestSchema` instead
- `messages` passed to `streamText` is an empty array (one-shot, not multi-turn)

---

### `lib/report-prompt.ts` (utility, transform)

**Analog:** `lib/system-prompt.ts`

**Imports pattern** (lines 14 of analog):
```typescript
import type { NodeId } from '@/lib/types';
import { NODE_LABELS } from '@/lib/types';
import type { AppUIMessage } from '@/lib/types';
```

Note: `NODE_LABELS` is declared in both `lib/system-prompt.ts` (lines 16–20) and `lib/types.ts` (lines 36–40). In Phase 4, import from `@/lib/types` (the canonical declaration) rather than re-declaring it.

**Input type pattern** (lines 22–26 of analog):
```typescript
export type ReportPromptInput = {
  personName: string;
  shiftType: string;
  nodeMessages: Record<NodeId, AppUIMessage[]>;
  handoverAnswer: string | null;
};
```

**Builder function pattern** (lines 29–57 of analog — copy the join-array structure):
```typescript
export function buildReportPrompt({
  personName,
  shiftType,
  nodeMessages,
  handoverAnswer,
}: ReportPromptInput): string {
  const safeName = personName.replace(/[\r\n]/g, ' ').trim();
  // ... build transcript strings per node using NODE_LABELS ...
  return [
    `You are generating a formal care note for ${safeName}.`,
    ``,
    // ... TARP structure instructions, transcript context ...
  ].join('\n');
}
```

Key detail from analog (line 37): sanitise the person name with `.replace(/[\r\n]/g, ' ').trim()` before injecting into any template literal.

The TARP structure the system prompt must enforce (from CONTEXT.md):
```
[Person's name] — [Shift type], [Date]

Personal Care
[transcript observations]
Worker's assessment: [...]

Meals
[transcript observations]
Worker's assessment: [...]

Activities
[transcript observations]
Worker's assessment: [...]

Handover
[handover notes if provided]

Not recorded this shift: [list any nodes that were not completed]
```

Plain text constraints (from CONTEXT.md):
- Person's name throughout — never "client", "resident", "service user"
- Worker interpretations prefixed: `Worker's assessment:`
- Unrecorded nodes: `Not recorded this shift:`
- No asterisks, no markdown headers, no bullet points
- 150–300 words quiet shift / 300–500 busy shift

---

### `components/note-screen.tsx` (component, streaming + event-driven)

**Analog A (layout/structure):** `components/placeholder-note-screen.tsx`
**Analog B (raw fetch + stream reader):** `app/page.tsx` StartScreen `handleSubmit` function (lines 61–125)

**File header** (line 1 of placeholder-note-screen.tsx):
```typescript
'use client';
```

**Imports pattern** (lines 1–4 of placeholder-note-screen.tsx + StartScreen pattern):
```typescript
'use client';

import { useEffect, useState } from 'react';
import { useSession } from '@/lib/session-context';
import type { NodeId } from '@/lib/types';
import { NODE_IDS } from '@/lib/types';
```

**Layout shell** — copy from `components/placeholder-note-screen.tsx` lines 9–14 exactly:
```tsx
<main className="min-h-screen bg-cream flex flex-col items-center px-6 pt-12">
  <div className="w-full max-w-sm">
    <h1 className="font-serif text-[28px] font-semibold leading-none text-bark">
      PHP Care Notes
    </h1>
    <div className="w-7 h-0.5 bg-sage mt-1" aria-hidden="true" />

    <h2 className="font-serif text-2xl font-semibold leading-tight text-bark mt-8">
      Your care note
    </h2>
```

**Status state machine pattern** — three states matching CONTEXT.md:
```typescript
type NoteStatus = 'generating' | 'done' | 'error';
const [status, setStatus] = useState<NoteStatus>('generating');
const [noteText, setNoteText] = useState('');
```

**Raw fetch + ReadableStream reader** — copy from `app/page.tsx` lines 74–125, adapted for note generation:
```typescript
useEffect(() => {
  const controller = new AbortController();

  async function generate() {
    try {
      const response = await fetch('/api/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          personName: session.personName,
          shiftType: session.shiftType,
          nodeMessages: session.nodeMessages,
          handoverAnswer: session.handoverAnswer,
        }),
        signal: controller.signal,
      });

      if (controller.signal.aborted) return;

      if (!response.ok) {
        setStatus('error');
        return;
      }

      if (response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            setNoteText((prev) => prev + decoder.decode(value, { stream: true }));
          }
        } finally {
          reader.cancel();
        }
      }

      if (controller.signal.aborted) return;
      setStatus('done');
    } catch (err) {
      if (controller.signal.aborted) return;
      setStatus('error');
    }
  }

  generate();
  return () => controller.abort();
}, []); // mount-only — note generation fires once
```

Note: The `AbortController` + cleanup return pattern is copied directly from the StartScreen `abortRef` pattern in `app/page.tsx`. In the component useEffect, use an inline controller with cleanup (`return () => controller.abort()`) rather than a ref.

**Note card** (from UI-SPEC.md):
```tsx
<div className="mt-6 bg-white border border-pampas rounded-2xl p-6 shadow-card">
  <div className="font-sans text-base font-normal leading-normal text-walnut whitespace-pre-wrap">
    {noteText}
  </div>
</div>
```

**Copy button — iOS Safari constraint** (from CONTEXT.md and UI-SPEC.md):
```typescript
function handleCopy() {
  navigator.clipboard.writeText(noteText).then(() => {
    setShowToast(true);
    setTimeout(() => setShowToast(false), 2500);
  });
}
```

The `navigator.clipboard.writeText()` call MUST be synchronous in the tap handler — no `await` before it. The `.then()` is fine.

**Copy button disabled pattern** — copy from `node-chat-screen.tsx` line 258–264 (disabled appearance):
```tsx
<button
  type="button"
  onClick={handleCopy}
  disabled={status === 'generating'}
  className={`w-full h-[52px] rounded-[6px] font-sans text-sm font-normal text-white bg-sage hover:bg-sage-dark active:bg-sage-dark transition-colors duration-150 ${
    status === 'generating' ? 'opacity-50 cursor-not-allowed' : ''
  }`}
>
  Copy note
</button>
```

**Secondary button** — copy from `components/handover-screen.tsx` line 56–63:
```tsx
<button
  type="button"
  onClick={() => session.navigateTo('timetable')}
  className="w-full h-[52px] rounded-[6px] bg-white border border-pampas text-stone font-sans text-sm font-normal hover:border-sage hover:text-bark transition-colors duration-150"
>
  Back to timetable
</button>
```

**Reset link** — copy from `app/page.tsx` lines 199–204:
```tsx
<button
  type="button"
  onClick={() => session.resetSession()}
  className="mt-4 mx-auto block min-h-[44px] px-2 font-sans text-sm text-stone underline hover:text-bark"
>
  Start new session
</button>
```

**Toast** (new pattern per UI-SPEC.md — fixed bottom pill):
```tsx
{showToast && (
  <div
    role="status"
    aria-live="polite"
    className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-bark text-white font-sans text-sm font-normal px-4 py-2 rounded-full shadow-card"
  >
    Copied!
  </div>
)}
```

**Status label** (visible only while `status === 'generating'`):
```tsx
{status === 'generating' && (
  <p className="mt-2 font-sans text-sm font-normal text-stone">
    Generating your note…
  </p>
)}
```

---

### `app/page.tsx` — import swap (page, request-response)

**Analog:** `app/page.tsx` itself (lines 10–11 and line 48)

Change:
```typescript
// Line 10 — remove:
import { PlaceholderNoteScreen } from '@/components/placeholder-note-screen';

// Add:
import { NoteScreen } from '@/components/note-screen';
```

Change:
```tsx
// Line 48 — remove:
return <PlaceholderNoteScreen />;

// Replace:
return <NoteScreen />;
```

No other changes to `app/page.tsx`.

---

## Shared Patterns

### Page layout shell
**Source:** `components/handover-screen.tsx` lines 21–27, `components/placeholder-note-screen.tsx` lines 9–14
**Apply to:** `components/note-screen.tsx`
```tsx
<main className="min-h-screen bg-cream flex flex-col items-center px-6 pt-12">
  <div className="w-full max-w-sm">
    <h1 className="font-serif text-[28px] font-semibold leading-none text-bark">
      PHP Care Notes
    </h1>
    <div className="w-7 h-0.5 bg-sage mt-1" aria-hidden="true" />
```

### White card container
**Source:** `components/handover-screen.tsx` line 32
**Apply to:** Note card in `components/note-screen.tsx`
```tsx
<div className="mt-6 bg-white rounded-2xl p-6 border border-pampas shadow-card">
```

### Primary CTA button (sage)
**Source:** `components/handover-screen.tsx` lines 47–53, `components/node-chat-screen.tsx` lines 222–227
**Apply to:** Copy button in `components/note-screen.tsx`
```tsx
className="w-full h-[52px] rounded-[6px] bg-sage hover:bg-sage-dark active:bg-sage-dark text-white font-sans text-sm font-normal transition-colors duration-150"
```

### Secondary button (white/pampas border)
**Source:** `components/handover-screen.tsx` lines 56–63, `components/placeholder-note-screen.tsx` lines 23–30
**Apply to:** "Back to timetable" in `components/note-screen.tsx`
```tsx
className="w-full h-[52px] rounded-[6px] bg-white border border-pampas text-stone font-sans text-sm font-normal hover:border-sage hover:text-bark transition-colors duration-150"
```

### Disabled button appearance
**Source:** `app/page.tsx` line 192, `components/node-chat-screen.tsx` lines 260–265
**Apply to:** Copy button when `status === 'generating'`
```tsx
// Add to button className when disabled:
'opacity-50 cursor-not-allowed'
// Set attribute:
disabled={status === 'generating'}
```

### Name sanitisation in prompt builders
**Source:** `lib/system-prompt.ts` line 36
**Apply to:** `lib/report-prompt.ts`
```typescript
const safeName = personName.replace(/[\r\n]/g, ' ').trim();
```

### API route error handling + JSON parse guard
**Source:** `app/api/chat/route.ts` lines 47–57
**Apply to:** `app/api/report/route.ts`
```typescript
let body: unknown;
try {
  body = await req.json();
} catch {
  return new Response('Invalid JSON', { status: 400 });
}
const parsed = ReportRequestSchema.safeParse(body);
if (!parsed.success) {
  return new Response(`Invalid request: ${parsed.error.message}`, { status: 400 });
}
```

### AbortController + fetch cleanup
**Source:** `app/page.tsx` lines 74–125 (StartScreen handleSubmit)
**Apply to:** `useEffect` in `components/note-screen.tsx`
```typescript
// Pattern: create controller before fetch, abort in cleanup
const controller = new AbortController();
// ...
signal: controller.signal
// ...
return () => controller.abort();
```

---

## No Analog Found

All four files have analogs. No entries in this section.

---

## Metadata

**Analog search scope:** `app/`, `components/`, `lib/`
**Files scanned:** 10 source files
**Pattern extraction date:** 2026-05-11
