# Phase 4: Note Generation - Context

**Gathered:** 2026-05-11
**Status:** Ready for planning

<domain>
## Phase Boundary

Build the /api/report route and NoteScreen, replacing the Phase 3 placeholder. The worker triggers note generation from the handover screen, the API compiles all node transcripts + handover answer into a system prompt, and the LLM streams a plain-text care note. The worker sees the note stream in progressively, then copies it to clipboard with one tap.

Requirements in scope: NOTE-01, NOTE-02, NOTE-03, NOTE-04, NOTE-05, NOTE-06, NOTE-07, NOTE-08, NOTE-09.
Not in scope: error states / retry (Phase 5), deployment (Phase 5).

</domain>

<decisions>
## Implementation Decisions

### /api/report Route

- **New route** at `app/api/report/route.ts`. Streams plain-text care note via AI SDK v6.
- Accepts POST with: `personName`, `shiftType`, `nodeMessages` (all 3 nodes), `handoverAnswer` (string | null).
- Uses `streamText` + `createUIMessageStreamResponse` — same pattern as /api/chat but simpler (no tools, no completeNode).
- System prompt instructs the AI to produce TARP-structured plain text: Time, Activity, Response, Progress for each recorded node, then Handover section.
- System prompt constraints: person's name throughout (never "client"/"resident"), worker assessments marked as "Worker's assessment:", unrecorded nodes as "Not recorded this shift:", plain text only (no markdown, no asterisks, no headers), 150-300 words quiet shift / 300-500 busy.
- `maxDuration = 30` (same as /api/chat).
- No rate limit increment on report generation — session already counted.

### NoteScreen Component

- **Replace** `components/placeholder-note-screen.tsx` with real `components/note-screen.tsx`.
- Uses `useChat` or raw `fetch` with streaming to call /api/report. Since this is a one-shot generation (not a conversation), a raw fetch + ReadableStream may be simpler than useChat.
- Decision: Use raw `fetch` + stream reader for the one-shot note generation. No conversation state needed — just accumulate text.
- Note text streams in progressively — each chunk appended to displayed text.
- "Copy" button: synchronous clipboard write on tap. Pattern: `navigator.clipboard.writeText(noteText)` called directly in the click handler — NO await before writeText (iOS Safari constraint per CLAUDE.md).
- "Copied!" toast: visible for 2-3 seconds after successful copy.
- "Back to timetable" secondary button.
- "Start new session" link.

### Streaming Approach

- Use `fetch('/api/report', { method: 'POST', body: ... })` then `response.body.getReader()` + `TextDecoder` to read chunks.
- Accumulate chunks into a `noteText` state variable.
- Display `noteText` as it grows — progressive streaming visible to user.
- Status states: 'generating' (stream in progress), 'done' (stream finished), 'error' (fetch failed).

### Copy to Clipboard (iOS Safari Constraint)

- The `navigator.clipboard.writeText()` call MUST be synchronous from the tap event — no `await` before it.
- Pattern: `function handleCopy() { navigator.clipboard.writeText(noteText).then(() => setShowToast(true)); }`
- The `.then()` is fine; what matters is that `writeText` is called synchronously in the click handler.
- Toast: `setTimeout(() => setShowToast(false), 2500)` for 2.5s display.

### TARP Note Structure

The system prompt should instruct the AI to produce a note following this structure:

```
[Person's name] — [Shift type], [Date]

Personal Care
[Observations and worker's responses from the personal-care conversation]
Worker's assessment: [any interpretive statements]

Meals
[Observations and worker's responses from the meals conversation]
Worker's assessment: [any interpretive statements]

Activities
[Observations and worker's responses from the activities conversation]
Worker's assessment: [any interpretive statements]

Handover
[Handover notes if provided]

Not recorded this shift: [list any nodes that were not completed]
```

### Claude's Discretion

- NoteScreen layout: follow the app name + heading + card pattern from other screens.
- Whether to show word count or estimated completeness during streaming.
- How to format the "Copied!" toast (likely a small pill near the copy button).
- Whether to disable the copy button during streaming.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `app/api/chat/route.ts` — Pattern for streaming API route with `streamText`, `createUIMessageStream`, `createUIMessageStreamResponse`
- `lib/session-context.tsx` — `useSession()` with all node messages, handover answer, person name, shift type
- `lib/types.ts` — `NodeId`, `NODE_IDS`, `NODE_LABELS`, `AppUIMessage`, `ScreenName` (includes 'note')
- `lib/system-prompt.ts` — Pattern for building system prompts with template literals
- `components/placeholder-note-screen.tsx` — Will be replaced by real NoteScreen
- `app/page.tsx` — HomeRouter already has 'note' branch pointing to PlaceholderNoteScreen

### Established Patterns
- Client components use `'use client'` at the top
- State via `useSession()` — no prop drilling
- Screen components live in `components/` directory
- 44px minimum tap targets (TECH-04)
- Mobile-first: max-w-sm mx-auto containers
- Brand fonts: Alegreya serif for headings, DM Sans for body
- API routes: Zod validation, `maxDuration = 30`, Node.js runtime

### Integration Points
- `app/api/report/route.ts` — New file
- `lib/report-prompt.ts` — New file for report system prompt builder
- `components/note-screen.tsx` — New file replacing placeholder
- `app/page.tsx` — Update import from PlaceholderNoteScreen to NoteScreen

</code_context>

<specifics>
## Specific Ideas

- The /api/report route is simpler than /api/chat — no tools, no multi-turn, no completeNode. Just a single streamText call with a system prompt that includes all transcripts.
- For the NoteScreen streaming, consider using the AI SDK's `useCompletion` hook or raw fetch. Raw fetch gives more control for this one-shot pattern.
- The copy button should be disabled while the note is still generating to avoid partial copies.
- Session context already has `handoverAnswer: string | null` — no changes needed.
- The NODE_LABELS constant should be used in the report prompt to label sections.

</specifics>

<deferred>
## Deferred Ideas

- Error states, retry buttons — Phase 5
- Vercel deployment — Phase 5
- Mobile abort/retry on stalled stream — Phase 5

</deferred>
