<!-- GSD:project-start source:PROJECT.md -->
## Project

**PHP — Agentic Care Notes**

A demo app for support workers to record daily care notes through short, guided AI conversations — one activity at a time. The worker taps an activity node, answers AI follow-up questions, and the system generates a single unified care note from all conversations. Built for People Helping People (PHP) as an investor pitch and proof-of-concept to validate the hypothesis that guided note-taking produces better care documentation.

**Core Value:** A support worker can complete a full shift's care note in a few minutes of natural conversation — and the output is dramatically better than what they'd write unaided.

### Constraints

- **Tech stack**: Next.js 15, Vercel AI SDK v6 (`useChat`), OpenAI GPT-4o via `@ai-sdk/openai`, Tailwind CSS, Zod — fixed per spec
- **Hosting**: Vercel free tier
- **No persistence**: React state only — no database, no local storage required
- **LLM responses**: Under 60 words per message
- **Node cap**: Hard limit of 7 exchanges per node
- **Rate limit**: 50 sessions/day via in-memory counter
- **Demo context**: Controlled environment — no need to survive page refresh
<!-- GSD:project-end -->

## Reference documents

Two specs in the workspace-level `PHP-Docs/Technical/` describe this module in depth — read before substantial work:

- **`../PHP-Docs/Technical/php_care_notes_and_plan_ingestion_spec.md`** — full spec for the agentic care notes system (and the related plan ingestion design). Covers user flow, architecture, prompts, schema.
- **`../PHP-Docs/Technical/php_node_architecture_spec.md`** — the node-based recording system in depth (timetable, node types, shift-type variations, mapping to the person schema).

Cross-cutting refs (technical architecture, fusion model, UI spec) are listed in the workspace-level `../CLAUDE.md` § Reference documents.

<!-- GSD:stack-start source:research/STACK.md -->
## Technology Stack

## Recommended Packages & Versions
| Package | Version | Purpose |
|---------|---------|---------|
| `ai` | `^6.0.177` | Core SDK — streamText, createUIMessageStream, UIMessage types |
| `@ai-sdk/react` | `^3.0.179` | React bindings — useChat hook |
| `@ai-sdk/openai` | `^3.0.63` | OpenAI provider — gpt-4o |
| `zod` | `^3.x` | Schema validation for structured output |
| `next` | `15.x` | App Router framework |
## Key API Patterns
### 1. API Route Handler — `app/api/chat/route.ts`
### 2. useChat Hook — `app/page.tsx` (or any client component)
- `sendMessage()` replaces `handleSubmit` + `append`
- `input` state is **not managed by the hook** — must be manual
- `messages[n].parts` array replaces `messages[n].content` string
- `DefaultChatTransport` replaces direct `api` string (though `api` shorthand still works for simple cases)
- `status` replaces `isLoading` boolean
### 3. Injecting JSON Alongside Streamed Text (node_complete signal)
### 4. OpenAI Provider Setup
## Breaking Changes / Gotchas
### From v3/v4 to v5/v6 (the big migration)
| Old (v3/v4) | New (v5/v6) | Notes |
|-------------|-------------|-------|
| `useChat({ api: '/api/chat' })` | `useChat({ transport: new DefaultChatTransport({ api: '/api/chat' }) })` | `api` shorthand still works as sugar but transport is the canonical approach |
| `const { input, handleInputChange, handleSubmit } = useChat()` | Input state is **manual** — `useState('')` + `sendMessage({ text: input })` | Hook no longer manages input |
| `append({ role: 'user', content: '...' })` | `sendMessage({ text: '...' })` | `append` removed |
| `message.content` (string) | `message.parts` (array of typed parts) | Flat string is gone |
| `isLoading` boolean | `status === 'streaming'` | Status is a string enum |
| `StreamData` class | `createUIMessageStream` + `writer.write({ type: 'data-*' })` | StreamData completely removed |
| `CoreMessage` type | `ModelMessage` type | Renamed |
| `convertToCoreMessages()` | `convertToModelMessages()` — now async, must be awaited | Async in v5+ |
| `generateObject` / `streamObject` | `streamText` with `Output.object()` | Deprecated in v6 |
| `writeData()` / `writeMessageAnnotation()` | Removed entirely | Use custom data parts |
### v6-specific changes on top of v5
- `Experimental_Agent` replaced by `ToolLoopAgent`
- Tool helpers renamed: `isToolUIPart()` → `isStaticToolUIPart()`, etc. (unlikely to affect this project)
- `generateObject`/`streamObject` deprecated (use `streamText` + `Output.object()` instead)
- Provider packages bumped to `@ai-sdk/*@^3.0.0` alongside `ai@^6.0.0`
### Next.js 15 App Router Specifics
- Max function duration: 300 seconds (configurable up to 300s on Hobby)
- `maxDuration = 30` is safe and appropriate for this app (responses are short by spec)
- Memory: 2 GB / 1 vCPU — not a concern for this app
- I/O wait (waiting for OpenAI API) does **not** count against active CPU billing
- Do not add `export const runtime = 'edge'` to the route handler
- Edge runtime has a 25-second response-start deadline and ~25 MB memory ceiling
- Node.js runtime is the default and correct choice here
- All AI SDK streaming works natively with Node.js runtime + standard fetch
- `useChat` is a client hook — any component using it must have `'use client'` at the top
- The API route (`app/api/chat/route.ts`) is server-only — no `'use client'` there
### System Prompt Naming
## Confidence Notes
| Claim | Confidence | Source |
|-------|------------|--------|
| Package versions (`ai@6.0.177`, `@ai-sdk/react@3.0.179`, `@ai-sdk/openai@3.0.63`) | HIGH | package.json |
| Model string `gpt-4o` | HIGH | OpenAI official docs (platform.openai.com) |
| `useChat` API (sendMessage, parts, status, transport) | HIGH | Context7 / vercel/ai repo docs |
| `convertToModelMessages` is async in v5+ | HIGH | Official migration guide |
| `StreamData` removed in v5 | HIGH | Official v5 migration guide |
| `createUIMessageStream` + `writer.write` for JSON injection | HIGH | Context7 / vercel/ai repo docs |
| `onData` callback for transient data parts in `useChat` | HIGH | Context7 / vercel/ai repo docs |
| Vercel Hobby max duration 300s | HIGH | Vercel official docs (vercel.com/docs/functions/limitations) |
| `system` param still valid in v6 (not renamed to `instructions` yet) | MEDIUM | v7 migration guide implies v6 still uses `system`; v6 migration guide confirms no such rename |
| In-memory rate limiting behaviour across cold starts | MEDIUM | Standard Vercel/serverless platform behaviour, not explicitly tested |
| No edge runtime gotchas beyond documented limits | MEDIUM | Vercel docs + WebSearch; recommendation to use Node.js runtime is well-supported |
## Sources
- [Vercel AI SDK — Context7 docs](https://context7.com/vercel/ai) (live docs from vercel/ai repo)
- [AI SDK v6 Migration Guide](https://ai-sdk.dev/docs/migration-guides/migration-guide-6-0)
- [AI SDK v5 Migration Guide](https://ai-sdk.dev/docs/migration-guides/migration-guide-5-0)
- [AI SDK v6 Blog Post — Vercel](https://vercel.com/blog/ai-sdk-6)
- [OpenAI Models Overview](https://platform.openai.com/docs/models)
- [Vercel Functions Limits](https://vercel.com/docs/functions/limitations)
- [AI SDK Getting Started — Next.js App Router](https://ai-sdk.dev/docs/getting-started/nextjs-app-router)
<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->
## Conventions

Conventions not yet established. Will populate as patterns emerge during development.
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->
## Architecture

Architecture not yet mapped. Follow existing patterns found in the codebase.
<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->
## Project Skills

No project skills found. Add skills to any of: `.claude/skills/`, `.agents/skills/`, `.cursor/skills/`, `.github/skills/`, or `.codex/skills/` with a `SKILL.md` index file.
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->
## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->



<!-- GSD:profile-start -->
## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
