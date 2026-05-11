---
phase: 01-scaffold-ai-backbone
type: walking-skeleton
created: 2026-05-11
---

# Walking Skeleton — Phase 1

## Purpose

Establish the thinnest possible end-to-end working slice that proves the architecture works. After this phase, every subsequent phase only needs to add features on top of a known-good foundation — never to renegotiate Next.js setup, Tailwind tokens, the AI streaming pattern, or the SessionContext shape.

## Scope (the slice)

The skeleton scaffolds project + routing + one real API call + one real UI interaction:

1. **Next.js 15 App Router project** initialised with TypeScript and the exact dependency versions from CLAUDE.md (`ai@^6.0.177`, `@ai-sdk/react@^3.0.179`, `@ai-sdk/anthropic@^3.0.76`, `zod@^3.x`, `next@15.x`).
2. **Tailwind CSS** configured with the PHP brand kit v2 tokens (Cream/Sage/Bark/Walnut/Stone/Pampas + Alegreya/DM Sans).
3. **Alegreya + DM Sans** loaded via `next/font/google` and applied through `tailwind.config.ts` font families.
4. **`/api/chat` route** that streams a real Claude Sonnet 4.6 response using `streamText` + `createUIMessageStream`, exposes the `completeNode` tool that emits a `data-node-status` typed part, and enforces in-memory rate limiting on the `newSession: true` flag (50/day, UTC reset, 429 on overflow).
5. **Start screen** rendered at `/` showing the pre-populated form (Sarah Mitchell + Morning shift) with the brand-kit visual contract.
6. **One real interaction**: tapping "Start session" persists the form values into SessionContext and sends a single `newSession: true` POST to `/api/chat`, proving the round trip works end-to-end.

## Architectural Decisions Locked Here

These decisions are inherited by every subsequent phase. Do not renegotiate:

| Area | Decision | Source |
|------|----------|--------|
| Framework | Next.js 15 App Router, Node.js runtime only | CLAUDE.md |
| AI SDK | `ai@^6.0.177` + `@ai-sdk/react@^3.0.179` + `@ai-sdk/anthropic@^3.0.76` | CLAUDE.md |
| Model | `claude-sonnet-4-6` via `@ai-sdk/anthropic` | CLAUDE.md |
| Streaming | `streamText` + `createUIMessageStream` + `writer.write({ type: 'data-*' })` | CLAUDE.md (StreamData removed in v5) |
| Completion signal | AI calls `completeNode()` tool → server writes `data-node-status` typed part | CONTEXT.md D-05, requirement NODE-11 |
| Message type | `AppUIMessage = UIMessage & { parts: (UIMessage['parts'][number] \| DataNodeStatusPart)[] }` | CONTEXT.md D-09 |
| Session state | Single React Context holding `{ personName, shiftType, nodeStatuses, nodeMessages, handoverAnswer }` | CONTEXT.md D-07/D-08 |
| Rate limit | In-memory counter, UTC-day reset, 429 on overflow, increments on `newSession: true` first message | CONTEXT.md D-01/D-02/D-03, requirement TECH-05 |
| Styling | Tailwind utility-first, custom brand tokens in `tailwind.config.ts` (no shadcn in Phase 1) | UI-SPEC.md |
| Fonts | Alegreya (serif) + DM Sans (sans) via `next/font/google` | UI-SPEC.md |
| Route handler config | `export const maxDuration = 30` on `/api/chat`, no `runtime = 'edge'` | CLAUDE.md |
| Persistence | None — React state only | PROJECT.md constraints |

## Directory Layout (locked)

```
/
├── app/
│   ├── api/
│   │   └── chat/
│   │       └── route.ts          # streamText + tool + rate limit
│   ├── globals.css                # Tailwind directives + font CSS vars
│   ├── layout.tsx                 # Root layout, fonts, SessionProvider
│   └── page.tsx                   # Start screen (client component)
├── lib/
│   ├── types.ts                   # AppUIMessage, DataNodeStatusPart, NodeId, SessionState
│   ├── session-context.tsx       # SessionContext + SessionProvider + useSession hook
│   ├── system-prompt.ts           # buildSystemPrompt({ personName, nodeType, exchangeNumber, maxExchanges })
│   └── rate-limit.ts              # checkAndIncrement(): boolean, UTC-day in-memory counter
├── tailwind.config.ts             # Brand tokens (sage, cream, bark, walnut, stone, pampas, fonts)
├── postcss.config.mjs             # Tailwind + autoprefixer
├── tsconfig.json                  # strict: true, paths { "@/*": ["./*"] }
├── next.config.ts                 # Default Next.js 15 config
├── package.json                   # Pinned dependency versions
├── .env.local.example             # ANTHROPIC_API_KEY placeholder
└── .gitignore                     # node_modules, .next, .env*.local
```

## Proof-of-Life Test

Local dev:

```bash
npm run dev
```

Curl test (proves /api/chat streams a real AI response with the typed data part):

```bash
curl -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [
      {"id":"1","role":"user","parts":[{"type":"text","text":"Hello"}]}
    ],
    "newSession": true,
    "nodeId": "personal-care",
    "personName": "Sarah Mitchell",
    "exchangeNumber": 1
  }'
```

**Expected:** HTTP 200, content-type `text/event-stream` (or AI SDK's UI message stream format), streaming text chunks from Claude Sonnet 4.6. After the model completes, no additional output (the `completeNode` tool only fires when the model decides to end — which it likely won't on a single "Hello"). A repeated POST after exhausting the 50-message-per-UTC-day budget returns HTTP 429.

UI test (proves start screen → API round trip):

1. Visit `http://localhost:3000/`
2. See pre-populated form: "Sarah Mitchell" / "Morning shift"
3. Tap "Start session"
4. Network tab shows a single POST to `/api/chat` with `newSession: true` in the body
5. Browser console / SessionContext shows `personName: "Sarah Mitchell"`, `shiftType: "Morning shift"` after submit

## What This Skeleton Deliberately Does NOT Include

To preserve Phase 1's "AI backbone testable with curl before any chat UI" boundary:

- No NodeChatScreen / chat UI for messages (Phase 2)
- No timetable, no node cards (Phase 3)
- No /api/report, no NoteScreen (Phase 4)
- No iOS keyboard fix in chat (Phase 2)
- No error toasts / retry logic (Phase 5)
- No Vercel deployment (Phase 5)

The Start-screen-to-/api/chat round trip is the smallest interaction that proves the architecture works. The streamed response is not rendered to the user in Phase 1 — that is Phase 2's first task.

## Walking Skeleton Owners

| Layer | Plan |
|-------|------|
| Project + types + Tailwind + fonts | `01-01-PLAN.md` |
| `/api/chat` + rate limit + system prompt + tool | `01-02-PLAN.md` |
| SessionContext + Start screen + first POST | `01-03-PLAN.md` |
