---
phase: 01-scaffold-ai-backbone
plan: 02
subsystem: ai-backbone
tags: [api, streaming, rate-limit, system-prompt, claude, ai-sdk-v6]
dependency_graph:
  requires: [01-01]
  provides: [/api/chat POST handler, rate-limiter, system-prompt-builder]
  affects: [01-03, phase-02, phase-03]
tech_stack:
  added: [ai@6.0.177, @ai-sdk/anthropic@3.0.76, zod@3.23.8]
  patterns: [createUIMessageStream, convertToModelMessages, UIMessageStream writer.write, completeNode tool]
key_files:
  created:
    - app/api/chat/route.ts
    - lib/rate-limit.ts
    - lib/system-prompt.ts
  modified: []
decisions:
  - "data-node-status typed part uses `data:` field (not `value:`), per AI SDK v6 DataUIPart type: { type: 'data-${NAME}', id?: string, data: DATA_TYPES[NAME] }"
  - "writer.write cast via `as Parameters<typeof writer.write>[0]` to satisfy TypeScript generic constraint on unregistered data part names"
  - "onStepFinish callback on streamText (not createUIMessageStream) is where completeNode invocation is detected"
  - "curl end-to-end test skipped — no ANTHROPIC_API_KEY in .env.local at plan execution time (expected, user adds key at 01-03 checkpoint)"
metrics:
  duration_minutes: 2
  completed_date: "2026-05-11"
  tasks_completed: 3
  files_created: 3
---

# Phase 1 Plan 2: AI Backbone Summary

**One-liner:** Claude Sonnet 4.6 streaming route with completeNode tool, UTC-day rate limiter, and depth-adaptive system prompt builder.

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Build in-memory rate limiter | a9ce656 | lib/rate-limit.ts |
| 2 | Build system prompt builder | 06ea1c3 | lib/system-prompt.ts |
| 3 | Implement /api/chat route | dd72c79 | app/api/chat/route.ts |

## What Was Built

### lib/rate-limit.ts
In-memory UTC-day counter. `checkAndIncrement(now?)` returns `{ allowed, remaining }`. Auto-resets when UTC date changes (keyed by `YYYY-MM-DD`). `__resetForTests()` exported for dev use. Smoke-tested: 50th call allowed, 51st denied, next UTC day resets. `RATE_LIMIT_PER_DAY = 50` exported.

### lib/system-prompt.ts
`buildSystemPrompt({ personName, nodeId, exchangeNumber, maxExchanges })` returns a structured prompt encoding:
- NODE-01: "2–3 exchanges for quiet shifts, up to 7 for noteworthy events"
- NODE-02: observation before interpretation
- NODE-03: exactly one question per response
- NODE-10: use person's name, never "client"/"service user"
- 60-word response limit
- completeNode tool is the ONLY completion signal (no text-embedded JSON)
- `NODE_LABELS` record exported for all three NodeIds

### app/api/chat/route.ts
Full streaming POST handler:
- Validates body with Zod (`ChatRequestSchema`) → 400 on invalid
- Rate-limits on `newSession: true` → 429 with user-facing copy
- Builds system prompt via `buildSystemPrompt` with D-06 context fields
- Streams via `createUIMessageStream` + `streamText` with `anthropic('claude-sonnet-4-6')`
- `convertToModelMessages` is awaited (v5+ async requirement)
- `completeNode` tool defined; `onStepFinish` callback detects invocation and writes `{ type: 'data-node-status', data: { status: 'complete' } }` to the stream writer
- `maxDuration = 30`, Node.js runtime (no edge runtime export)

## API Surface — Confirmed Data Part Field Name

**Field name used:** `data:` (not `value:`)

Per AI SDK v6 `DataUIPart` type definition in `node_modules/ai/dist/index.d.ts`:
```ts
type DataUIPart<DATA_TYPES extends UIDataTypes> = ValueOf<{
  [NAME in keyof DATA_TYPES & string]: {
    type: `data-${NAME}`;
    id?: string;
    data: DATA_TYPES[NAME];  // <-- "data" not "value"
  };
}>;
```

The route writes:
```ts
writer.write({
  type: 'data-node-status',
  data: { status: 'complete' },
} as Parameters<typeof writer.write>[0]);
```

The type cast is needed because `node-status` is not registered in the SDK's generic `UIDataTypes` — the cast is safe at runtime since the protocol is string-typed.

## onStepFinish Callback — API Surface Confirmed

`onStepFinish` is a `streamText` parameter (not a `createUIMessageStream` option). The event type is `OnStepFinishEvent<TOOLS>` which is `StepResult<TOOLS>`, containing `toolCalls: Array<TypedToolCall<TOOLS>>`. The check `toolCalls?.some((c) => c.toolName === 'completeNode')` works correctly with the installed SDK version.

## Curl Test Status

**Not executed** — no `ANTHROPIC_API_KEY` in `.env.local` at plan execution time.

TypeScript compilation (`npx tsc --noEmit`) exits 0 — the route is structurally correct.

The curl test (HTTP 200 with streaming body, 429 after 50 newSession requests) will be validated at the **01-03 checkpoint** after the user adds `ANTHROPIC_API_KEY` to `.env.local`.

## Note for Plan 03 (Client Integration)

- Client MUST send `newSession: true` on the **first `/api/chat` POST** of each new node conversation. Omit it on all continuation messages (subsequent turns in the same node). Omitting on the first turn means the rate-limit counter is NOT incremented.
- The `data-node-status` part arrives as `{ type: 'data-node-status', data: { status: 'complete' } }` in the stream. Client reads it via `useChat`'s `onData` callback or by inspecting `message.parts`.

## Deviations from Plan

### Auto-handled Implementation Adjustments

**1. [Rule 1 - Implementation] TypeScript generic cast for writer.write**
- **Found during:** Task 3
- **Issue:** `writer.write({ type: 'data-node-status', data: { status: 'complete' } })` — TypeScript rejects the unregistered data part name since `UIMessageStreamWriter` is generic over registered `UIDataTypes`
- **Fix:** Added `as Parameters<typeof writer.write>[0]` type cast. Safe at runtime — the protocol is string-typed on the wire. This is the correct approach for unregistered custom data parts.
- **Files modified:** app/api/chat/route.ts
- **Commit:** dd72c79

**2. Curl test skipped (expected)**
- **Found during:** Task 3 verification
- **Issue:** `.env.local` not present — `ANTHROPIC_API_KEY` not available
- **Per plan instructions:** "If the developer has not provided ANTHROPIC_API_KEY in .env.local yet, the curl test will fail at the Anthropic call — that's acceptable"
- **Resolution:** Noted for 01-03 checkpoint. TypeScript compile still passes.
- **Commit:** dd72c79

## Known Stubs

None — all exported functions are fully implemented.

## Threat Surface Scan

All threat mitigations from the plan's `<threat_model>` are implemented:
- T-01-04: `personName` capped at 120 chars in `ChatRequestSchema`
- T-01-05: 429 rate limit response with user-facing copy
- T-01-06: `onError` returns `err.message` only (no API key exposure)
- T-01-07: server computes `exchangeNumber` fallback from `messages.filter(m => m.role === 'user').length`
- T-01-10: `completeNode.execute` is a deliberate no-op; only `onStepFinish` side-effect

No new threat surface introduced beyond what the plan modelled.

## Self-Check: PASSED

- lib/rate-limit.ts: FOUND
- lib/system-prompt.ts: FOUND
- app/api/chat/route.ts: FOUND
- 01-02-SUMMARY.md: FOUND (at .planning/phases/01-scaffold-ai-backbone/)
- smoke test file (lib/rate-limit.smoke.ts): DELETED as required
- curl-test.sh (scripts/): never created (skipped, no API key)
- Commits: a9ce656 (Task 1), 06ea1c3 (Task 2), dd72c79 (Task 3) — all verified in git log
