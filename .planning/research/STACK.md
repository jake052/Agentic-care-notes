# Stack Research

**Project:** PHP Agentic Care Notes
**Researched:** 2026-05-11

---

## Recommended Packages & Versions

Confirmed from npm registry (live, not assumed):

| Package | Version | Purpose |
|---------|---------|---------|
| `ai` | `^6.0.177` | Core SDK — streamText, createUIMessageStream, UIMessage types |
| `@ai-sdk/react` | `^3.0.179` | React bindings — useChat hook |
| `@ai-sdk/anthropic` | `^3.0.76` | Anthropic provider — claude-sonnet-4-6 |
| `zod` | `^3.x` | Schema validation for structured output |
| `next` | `15.x` | App Router framework |

**Note on versioning:** The major version split (ai@6, @ai-sdk/*@3) is intentional and correct. The `@ai-sdk/` provider packages track their own semver independently from the `ai` core package. This is not a mismatch.

Install:
```bash
npm install ai @ai-sdk/react @ai-sdk/anthropic zod
```

---

## Key API Patterns

### 1. API Route Handler — `app/api/chat/route.ts`

The canonical v5/v6 pattern uses `convertToModelMessages` (async), `UIMessage` types, and `toUIMessageStreamResponse()`:

```typescript
import { anthropic } from '@ai-sdk/anthropic';
import { convertToModelMessages, streamText, UIMessage } from 'ai';

export const maxDuration = 30; // Required — see Vercel timeout section below

export async function POST(req: Request) {
  const { messages }: { messages: UIMessage[] } = await req.json();

  const result = streamText({
    model: anthropic('claude-sonnet-4-6'),
    system: 'You are a care note assistant...', // 'system' still works in v6
    messages: await convertToModelMessages(messages), // async in v5+
  });

  return result.toUIMessageStreamResponse();
}
```

**Model string confirmed:** `'claude-sonnet-4-6'` — dateless format, pinned snapshot, not an alias.

### 2. useChat Hook — `app/page.tsx` (or any client component)

The v5+ hook API is significantly different from v3/v4. Key changes:
- `sendMessage()` replaces `handleSubmit` + `append`
- `input` state is **not managed by the hook** — must be manual
- `messages[n].parts` array replaces `messages[n].content` string
- `DefaultChatTransport` replaces direct `api` string (though `api` shorthand still works for simple cases)
- `status` replaces `isLoading` boolean

```typescript
'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { useState } from 'react';

export default function ChatPage() {
  const [input, setInput] = useState('');

  const { messages, sendMessage, status, stop } = useChat({
    transport: new DefaultChatTransport({ api: '/api/chat' }),
  });

  return (
    <>
      {messages.map(message => (
        <div key={message.id}>
          <strong>{message.role === 'user' ? 'You' : 'AI'}:</strong>
          {message.parts.map((part, i) =>
            part.type === 'text' ? <span key={i}>{part.text}</span> : null
          )}
        </div>
      ))}

      {status === 'streaming' && (
        <button onClick={stop}>Stop</button>
      )}

      <form onSubmit={e => {
        e.preventDefault();
        if (input.trim()) {
          sendMessage({ text: input });
          setInput('');
        }
      }}>
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          disabled={status !== 'ready'}
        />
        <button type="submit" disabled={status !== 'ready'}>Send</button>
      </form>
    </>
  );
}
```

**`status` values:** `'ready'` | `'streaming'` | `'submitted'` | `'error'`

### 3. Injecting JSON Alongside Streamed Text (node_complete signal)

This is the correct v5/v6 approach for the node_complete pattern. The old `StreamData` class is **removed** — use `createUIMessageStream` with typed `data-*` parts.

**Server — `app/api/chat/route.ts`:**

```typescript
import { anthropic } from '@ai-sdk/anthropic';
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  createUIMessageStream,
  streamText,
  UIMessage,
} from 'ai';

export const maxDuration = 30;

export async function POST(req: Request) {
  const { messages }: { messages: UIMessage[] } = await req.json();

  const stream = createUIMessageStream({
    execute: async ({ writer }) => {
      const result = streamText({
        model: anthropic('claude-sonnet-4-6'),
        system: 'You are a care note assistant...',
        messages: await convertToModelMessages(messages),
        onFinish: async ({ text }) => {
          // Detect node completion from the full response text
          // and write a typed data part into the same stream
          if (text.includes('"node_complete":true')) {
            writer.write({
              type: 'data-nodeComplete',
              data: { nodeId: 'personal-care', complete: true },
            });
          }
        },
      });

      writer.merge(result.toUIMessageStream());
    },
  });

  return createUIMessageStreamResponse({ stream });
}
```

**Client — receiving the signal:**

Two options. Option A — `onData` callback (for transient signals, not stored in message history):

```typescript
const { messages, sendMessage } = useChat({
  transport: new DefaultChatTransport({ api: '/api/chat' }),
  onData: (dataPart) => {
    if (dataPart.type === 'data-nodeComplete') {
      // dataPart.data = { nodeId: 'personal-care', complete: true }
      markNodeComplete(dataPart.data.nodeId);
    }
  },
});
```

Option B — persist in message parts (accessible via `message.parts`). Use `transient: true` on the `writer.write()` call to suppress persistence when you only need the event.

**Recommendation for this project:** Use `transient: true` + `onData` callback. The node_complete signal is a side-effect event, not message content — it shouldn't clutter the message history.

### 4. Anthropic Provider Setup

Simple usage (reads `ANTHROPIC_API_KEY` env var automatically):

```typescript
import { anthropic } from '@ai-sdk/anthropic';

const model = anthropic('claude-sonnet-4-6');
```

Custom configuration (if needed — e.g., custom baseURL, explicit API key):

```typescript
import { createAnthropic } from '@ai-sdk/anthropic';

const anthropic = createAnthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

const model = anthropic('claude-sonnet-4-6');
```

`.env.local`:
```
ANTHROPIC_API_KEY=sk-ant-...
```

---

## Breaking Changes / Gotchas

### From v3/v4 to v5/v6 (the big migration)

The v5 release was the major breaking change generation. v6 added relatively minor changes on top. If any tutorial, blog post, or StackOverflow answer uses these patterns, it is **outdated**:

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

**`maxDuration` is mandatory for streaming on Vercel.** Without it, the default function timeout applies, and long LLM responses will be cut off mid-stream.

```typescript
// Every route handler doing AI streaming needs this
export const maxDuration = 30;
```

**Vercel free tier (Hobby) limits:**
- Max function duration: 300 seconds (configurable up to 300s on Hobby)
- `maxDuration = 30` is safe and appropriate for this app (responses are short by spec)
- Memory: 2 GB / 1 vCPU — not a concern for this app
- I/O wait (waiting for Anthropic API) does **not** count against active CPU billing

**Runtime choice — use Node.js runtime, not Edge:**
- Do not add `export const runtime = 'edge'` to the route handler
- Edge runtime has a 25-second response-start deadline and ~25 MB memory ceiling
- Node.js runtime is the default and correct choice here
- All AI SDK streaming works natively with Node.js runtime + standard fetch

**App Router `'use client'` boundary:**
- `useChat` is a client hook — any component using it must have `'use client'` at the top
- The API route (`app/api/chat/route.ts`) is server-only — no `'use client'` there

**Request body size limit:** Vercel enforces a 4.5 MB limit on function request/response bodies. For a demo with 7 exchanges per node × 3 nodes × short messages, this is not a concern, but worth knowing.

**In-memory rate limiting** (50 sessions/day in spec) must live in a module-level variable in the route handler. This works on Vercel but resets on cold starts and does not persist across function instances. Acceptable for a controlled demo environment.

### System Prompt Naming

Context7 docs show a v7 migration guide that renames `system` to `instructions` in `streamText`. This is a **v7 change, not v6**. In v6, `system` is still the correct parameter name. Do not use `instructions` yet.

---

## Confidence Notes

| Claim | Confidence | Source |
|-------|------------|--------|
| Package versions (`ai@6.0.177`, `@ai-sdk/react@3.0.179`, `@ai-sdk/anthropic@3.0.76`) | HIGH | npm registry live check |
| Model string `claude-sonnet-4-6` | HIGH | Anthropic official docs (platform.claude.com) |
| `useChat` API (sendMessage, parts, status, transport) | HIGH | Context7 / vercel/ai repo docs |
| `convertToModelMessages` is async in v5+ | HIGH | Official migration guide |
| `StreamData` removed in v5 | HIGH | Official v5 migration guide |
| `createUIMessageStream` + `writer.write` for JSON injection | HIGH | Context7 / vercel/ai repo docs |
| `onData` callback for transient data parts in `useChat` | HIGH | Context7 / vercel/ai repo docs |
| Vercel Hobby max duration 300s | HIGH | Vercel official docs (vercel.com/docs/functions/limitations) |
| `system` param still valid in v6 (not renamed to `instructions` yet) | MEDIUM | v7 migration guide implies v6 still uses `system`; v6 migration guide confirms no such rename |
| In-memory rate limiting behaviour across cold starts | MEDIUM | Standard Vercel/serverless platform behaviour, not explicitly tested |
| No edge runtime gotchas beyond documented limits | MEDIUM | Vercel docs + WebSearch; recommendation to use Node.js runtime is well-supported |

---

## Sources

- [Vercel AI SDK — Context7 docs](https://context7.com/vercel/ai) (live docs from vercel/ai repo)
- [AI SDK v6 Migration Guide](https://ai-sdk.dev/docs/migration-guides/migration-guide-6-0)
- [AI SDK v5 Migration Guide](https://ai-sdk.dev/docs/migration-guides/migration-guide-5-0)
- [AI SDK v6 Blog Post — Vercel](https://vercel.com/blog/ai-sdk-6)
- [Anthropic Models Overview](https://platform.claude.com/docs/en/about-claude/models/overview)
- [Vercel Functions Limits](https://vercel.com/docs/functions/limitations)
- [AI SDK Getting Started — Next.js App Router](https://ai-sdk.dev/docs/getting-started/nextjs-app-router)
