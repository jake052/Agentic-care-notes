---
phase: 01-scaffold-ai-backbone
verified: 2026-05-11T14:00:00Z
status: human_needed
score: 4/5 must-haves verified
overrides_applied: 0
gaps: []
human_verification:
  - test: "Verify curl end-to-end — streaming with data-node-status part"
    expected: "POST to /api/chat returns HTTP 200 streaming response with AI text chunks; on a turn where the AI calls completeNode, the stream contains a data-node-status part. Confirm the emitted part shape is { type: 'data-node-status', data: { status: 'complete' } } (nested under data:) — NOT { type: 'data-node-status', status: 'complete' } (top-level status). The DataNodeStatusPart type in lib/types.ts has status at top level, but the route emits status nested under data:. Phase 2 client code that narrows parts by type 'data-node-status' will need to read part.data.status, not part.status."
    why_human: "Curl test was explicitly skipped in Plan 02 (no OPENAI_API_KEY at execution time). The type mismatch between DataNodeStatusPart and the wire format requires a human decision: (a) fix lib/types.ts to add data: { status } nesting, or (b) document that consumers must use the raw SDK DataUIPart shape. Either path is valid but must be decided before Phase 2 wires the client."
  - test: "Confirm OPENAI_API_KEY is configured in .env.local"
    expected: "The .env.local.example now documents OPENAI_API_KEY= (updated after the provider swap to OpenAI). Developer must have OPENAI_API_KEY set for /api/chat to stream real responses."
    why_human: ".env.local is gitignored and cannot be verified programmatically. The plan's user_setup section listed ANTHROPIC_API_KEY; the actual requirement is now OPENAI_API_KEY. Confirm the key is present before Phase 2 begins."
---

# Phase 1: Scaffold + AI Backbone — Verification Report

**Phase Goal:** The project is scaffolded with correct v6 types and the /api/chat route streams a conversation end-to-end — testable with curl before any UI exists.
**Verified:** 2026-05-11
**Status:** human_needed
**Re-verification:** No — initial verification

---

## Goal Achievement

### Observable Truths (Roadmap Success Criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| SC-1 | A curl POST to /api/chat returns a streaming response with AI text chunks and a `data-node-status` part on the final turn — no text-embedded JSON | ? UNCERTAIN | Route is fully implemented: `createUIMessageStream`, `streamText`, `onStepFinish` emits `{ type: 'data-node-status', data: { status: 'complete' } }`. No `StreamData`, no `---JSON---`. TypeScript compiles. Curl test was not run (no API key at plan execution time). Additionally, `DataNodeStatusPart` type in `lib/types.ts` has `status` at the top level, while the wire format nests it under `data:` — this is a type-vs-wire mismatch (CR-01). |
| SC-2 | The SessionContext type compiles cleanly with the custom UIMessage extension for `data-node-status` | ✓ VERIFIED | `npx tsc --noEmit` exits 0. `AppUIMessage = UIMessage & { parts: (UIMessage['parts'][number] \| DataNodeStatusPart)[] }` is in `lib/types.ts` and compiles cleanly. |
| SC-3 | The start screen shows a pre-populated name and shift type that the worker can edit and submit with one tap | ✓ VERIFIED | `app/page.tsx` renders `useState(session.personName)` and `useState(session.shiftType)` (seeded from `DEFAULT_PERSON_NAME = 'Sarah Mitchell'` and `DEFAULT_SHIFT_TYPE = 'Morning shift'`). One-tap `handleSubmit` dispatches a single `fetch('/api/chat', { newSession: true })`. Human checkpoint confirmed APPROVED. |
| SC-4 | "Start new session" clears all context state and returns to the start screen | ✓ VERIFIED | `session.resetSession()` is called in `handleReset()`. `resetSession` in `lib/session-context.tsx` calls `setState(buildInitialState())` which resets all six fields. Button only renders when `session.sessionStarted` is true (SESS-04). |
| SC-5 | The in-memory session counter increments on session start and rejects requests beyond 50/day | ✓ VERIFIED | `lib/rate-limit.ts` exports `checkAndIncrement()` with UTC-day keying (`now.toISOString().slice(0, 10)`). Route calls it only when `newSession === true`. Counter resets on date change. `RATE_LIMIT_PER_DAY = 50`. Returns HTTP 429 with "Today's demo limit has been reached. Please try again tomorrow." |

**Score:** 4/5 truths verified (SC-1 is UNCERTAIN pending curl confirmation and CR-01 resolution)

---

## Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `package.json` | Pinned AI SDK v6 dependencies | ✓ VERIFIED | `ai@^6.0.177`, `@ai-sdk/react@^3.0.179`, `@ai-sdk/anthropic@^3.0.76`, `@ai-sdk/openai@^3.0.63` (added for provider swap), `next@15.5.18`, `tailwindcss@^3.4.14` (v3, not v4) |
| `tailwind.config.ts` | Brand kit v2 tokens | ✓ VERIFIED | Contains `sage: { DEFAULT: '#7A9A7E', dark: '#6B896F' }`, `cream: '#F4F2ED'`, `bark`, `walnut`, `stone`, `pampas`, `muted-red`, `var(--font-serif)`, `var(--font-sans)` |
| `app/layout.tsx` | Root layout with fonts + SessionProvider | ✓ VERIFIED | Imports `Alegreya` and `DM_Sans` from `next/font/google` with CSS variables. Wraps children in `<SessionProvider>`. No `'use client'` — server component. |
| `lib/types.ts` | AppUIMessage, DataNodeStatusPart, NodeId, SessionState | ✓ VERIFIED | All four types exported. Constants: `DEFAULT_PERSON_NAME = 'Sarah Mitchell'`, `DEFAULT_SHIFT_TYPE = 'Morning shift'`, `MAX_EXCHANGES_PER_NODE = 7`, `NODE_IDS as const`. |
| `.env.local.example` | API key placeholder | ⚠️ DEVIATED | File exists but contains `OPENAI_API_KEY=` (updated after provider swap). Plan 01-01 expected `ANTHROPIC_API_KEY=`. Content matches the actual runtime requirement (OpenAI). |
| `app/api/chat/route.ts` | POST handler, streaming, completeNode tool, rate limiting | ✓ VERIFIED | All structural checks pass. See Key Links section. |
| `lib/rate-limit.ts` | UTC-day counter, checkAndIncrement | ✓ VERIFIED | Exports `checkAndIncrement`, `RATE_LIMIT_PER_DAY = 50`, `__resetForTests`. UTC date key via `toISOString().slice(0, 10)`. |
| `lib/system-prompt.ts` | buildSystemPrompt, NODE_LABELS | ✓ VERIFIED | Exports `buildSystemPrompt` and `NODE_LABELS`. Contains all required literals: "Ask exactly ONE question per response", "under 60 words", "completeNode tool", "observation", "interpretation", "2–3 exchanges". |
| `lib/session-context.tsx` | SessionContext, SessionProvider, useSession() | ✓ VERIFIED | Full D-08 shape. `'use client'`. `createContext(null)` + throw-on-missing-provider guard. All 7 actions exported. |
| `app/page.tsx` | Start screen | ✓ VERIFIED | `'use client'`. Pre-populated form, `newSession: true` POST, `resetSession`, `startSession`, `setPersonName`, `setShiftType`. Brand tokens: `bg-cream`, `font-serif`, `bg-sage`, `border-pampas`, `text-muted-red`, `min-h-[44px]`, `h-[52px]`. |

---

## Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `app/layout.tsx` | `lib/session-context.tsx` | `import { SessionProvider }` + `<SessionProvider>{children}</SessionProvider>` | ✓ WIRED | Confirmed in source |
| `app/page.tsx` | `lib/session-context.tsx` | `useSession()` — reads personName/shiftType, calls setPersonName/setShiftType/startSession/resetSession | ✓ WIRED | All 5 actions confirmed in page.tsx |
| `app/page.tsx` | `/api/chat` | `fetch('/api/chat', { newSession: true })` | ✓ WIRED | Line 38, with `newSession: true` at line 49 |
| `app/api/chat/route.ts` | `lib/rate-limit.ts` | `checkAndIncrement()` on `newSession === true` | ✓ WIRED | Line 69 |
| `app/api/chat/route.ts` | `lib/system-prompt.ts` | `buildSystemPrompt({ personName, nodeId, exchangeNumber, maxExchanges })` | ✓ WIRED | Lines 83–88 |
| `app/api/chat/route.ts` | `@ai-sdk/openai` | `openai('gpt-4o')` | ✓ WIRED | Line 109 (OpenAI provider, per user request) |
| `completeNode tool` → client stream | `writer.write` | `onStepFinish` → `{ type: 'data-node-status', data: { status: 'complete' } }` | ✓ WIRED | Lines 114–120 |
| `app/layout.tsx` | `next/font/google` | `import { Alegreya, DM_Sans }` with `variable: '--font-serif'/'--font-sans'` | ✓ WIRED | Lines 2, 6–18 |

---

## Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| `app/page.tsx` | `nameInput`, `shiftInput` | `useState(session.personName)` / `useState(session.shiftType)` seeded from `DEFAULT_PERSON_NAME`/`DEFAULT_SHIFT_TYPE` | Yes — defaults are constants; user edits are controlled inputs | ✓ FLOWING |
| `app/api/chat/route.ts` | `stream` | `streamText({ model: openai('gpt-4o'), ... })` → `createUIMessageStreamResponse` | Yes — real LLM call (requires OPENAI_API_KEY at runtime) | ? UNCERTAIN (API key not verified) |

---

## Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| TypeScript compiles | `npx tsc --noEmit` | exit 0 | ✓ PASS |
| No edge runtime export | `grep -r "runtime = 'edge'"` | no matches | ✓ PASS |
| No StreamData usage | `grep "StreamData" app/api/chat/route.ts` | not present | ✓ PASS |
| No text-embedded JSON completion | `grep "\-\-\-JSON\-\-\-" app/api/chat/route.ts` | not present | ✓ PASS |
| `convertToModelMessages` is awaited | `grep "await convertToModelMessages"` | found at line 111 | ✓ PASS |
| Temp test files deleted | `ls lib/rate-limit.smoke.ts lib/types.test-types.ts lib/session-context.test-types.ts scripts/curl-test.sh` | all absent | ✓ PASS |
| Curl POST to /api/chat streams AI response | requires running server + API key | not run | ? SKIP |

---

## Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| SESS-01 | 01-03 | Pre-populated demo scenario | ✓ SATISFIED | `useState(session.personName)` = 'Sarah Mitchell', `useState(session.shiftType)` = 'Morning shift' in app/page.tsx |
| SESS-02 | 01-03 | Worker can edit name and shift type | ✓ SATISFIED | Controlled inputs, `session.setPersonName` / `session.setShiftType` called on submit |
| SESS-03 | 01-03 | One-tap session start | ✓ SATISFIED | Single `fetch('/api/chat')` call with `newSession: true` in submit handler |
| SESS-04 | 01-03 | Reset clears all state | ✓ SATISFIED | `session.resetSession()` → `setState(buildInitialState())` — all 6 fields reset |
| NODE-01 | 01-02 | Depth-adaptive questioning 2–7 exchanges | ✓ SATISFIED (prompt) | `lib/system-prompt.ts` rules 5 and 7 encode this; AI is the decision-maker |
| NODE-11 | 01-02 | Completion via SDK data parts, not text-embedded JSON | ✓ SATISFIED | `writer.write({ type: 'data-node-status', data: { status: 'complete' } })` via `onStepFinish`; no `---JSON---` |
| TECH-05 | 01-02 | In-memory rate limiting 50 sessions/day | ✓ SATISFIED | `lib/rate-limit.ts` UTC-day counter, HTTP 429 enforced |

---

## Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `lib/types.ts` | 5–8 | `DataNodeStatusPart` has `status` at top level, but route emits `data: { status }` (nested) | ⚠️ Warning | Client code reading parts typed as `DataNodeStatusPart` will look for `part.status` but the wire delivers `part.data.status`. Phase 2 must use the correct access path or the type must be updated. |
| `.env.local.example` | 2 | Contains `OPENAI_API_KEY=` but Plan 01-01 and some SUMMARY references still say `ANTHROPIC_API_KEY` | ℹ️ Info | Post-provider-swap cleanup; no functional impact as long as `OPENAI_API_KEY` is in `.env.local`. |

---

## Type Mismatch Detail (CR-01)

**`DataNodeStatusPart` in `lib/types.ts`:**
```ts
export type DataNodeStatusPart = {
  type: 'data-node-status';
  status: 'complete' | 'in-progress';   // status is a TOP-LEVEL field
};
```

**What the route actually emits in `app/api/chat/route.ts` line 116–119:**
```ts
writer.write({
  type: 'data-node-status',
  data: { status: 'complete' },          // status is NESTED under data:
});
```

The AI SDK v6 `DataUIPart` type definition is `{ type: 'data-${NAME}', id?: string, data: DATA_TYPES[NAME] }` — so the wire format with `data:` nesting is correct per the SDK. The `DataNodeStatusPart` type needs to be updated to match:

```ts
export type DataNodeStatusPart = {
  type: 'data-node-status';
  data: { status: 'complete' | 'in-progress' };
};
```

This does not block Phase 1's observable behavior (the stream still emits the part correctly) but will cause Phase 2 client code to read the wrong property if it types parts as `DataNodeStatusPart`. TypeScript does not catch this today because `AppUIMessage.parts` accepts `DataNodeStatusPart` as a union member but the cast in the route bypasses the type check.

---

## Human Verification Required

### 1. Curl End-to-End Streaming Test

**Test:** With `OPENAI_API_KEY` set in `.env.local` and `npm run dev` running, execute:
```bash
curl -X POST http://localhost:3000/api/chat \
  -H 'Content-Type: application/json' \
  -d '{"messages":[{"id":"1","role":"user","parts":[{"type":"text","text":"Hello"}]}],"newSession":true,"nodeId":"personal-care","personName":"Sarah Mitchell","exchangeNumber":1}'
```
**Expected:** HTTP 200 with a non-empty streaming body (text/event-stream chunks with AI text)

**Test:** Send 51 requests with `newSession: true` on the same UTC day (or use `__resetForTests` then send 50 then 1 more). The 51st returns HTTP 429 with "Today's demo limit has been reached. Please try again tomorrow."

**Why human:** Curl test was explicitly skipped in Plan 02 due to missing API key. Cannot verify real streaming end-to-end without a running server and valid API credentials.

### 2. DataNodeStatusPart Type Fix Decision

**Test:** Decide whether to fix `lib/types.ts` before Phase 2 begins.

**Expected:** `DataNodeStatusPart` updated to `{ type: 'data-node-status'; data: { status: 'complete' | 'in-progress' } }` so it matches the actual wire format. Phase 2 client code can then safely narrow by `part.type === 'data-node-status'` and read `part.data.status`.

**Why human:** This is a design decision — the type can be fixed silently (small change, high value) or documented as a known deviation for Phase 2 to handle. Recommend fixing `lib/types.ts` before Phase 2 planning to avoid encoding the wrong shape into the Phase 2 client contract.

---

## Gaps Summary

No hard blockers were found. All required artifacts exist and are substantively implemented. TypeScript compiles cleanly. The phase goal is functionally achieved in the codebase.

Two items require human resolution before Phase 2 planning:

1. **CR-01 (DataNodeStatusPart type mismatch):** A WARNING — not a blocker for Phase 1 but will actively mislead Phase 2 client code if not corrected. Recommend fixing `lib/types.ts` now (one-line change) rather than deferring.

2. **Curl test (SC-1 uncertain):** The end-to-end streaming round trip was not executed during plan implementation. Human must confirm `OPENAI_API_KEY` is in `.env.local` and run the curl test to mark SC-1 VERIFIED.

---

_Verified: 2026-05-11_
_Verifier: Claude (gsd-verifier)_
