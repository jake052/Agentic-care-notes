# Pitfalls Research

**Project:** PHP Agentic Care Notes
**Researched:** 2026-05-11
**Overall confidence:** HIGH (verified against official Vercel docs, AI SDK migration guides, and multiple corroborating sources)

---

## Vercel AI SDK v6 + Streaming

### Pitfall 1: JSON Completion Signal Gets Swallowed by the Stream

**Risk:** The app signals node completion by embedding JSON in the LLM's text response alongside conversational text. If you use `streamText` with `useChat` and the JSON appears mid-stream, the client receives raw text chunks with no type information — the JSON is just string content. If you then try to parse every incoming chunk looking for a JSON blob, you will fire false positives on partial chunks (e.g. the fragment `{"done":t` before the stream finishes), triggering premature node completion.

**Warning signs:** Node flips to "done" state mid-stream while the AI is still typing. Or the node never completes because the JSON parse was attempted on a partial chunk and threw, silently eating the completion event.

**Prevention:** Parse the JSON signal only from `onFinish` (the complete message), not from streaming chunks. Accumulate the full `content` string in `onFinish`, then extract JSON from it with a regex or a try/catch `JSON.parse`. Never parse chunks in-flight for structured signals. Alternatively, use AI SDK's `experimental_output` / tool-calling to emit the completion signal as a structured side-channel rather than embedded in text — this separates the signal from the prose cleanly.

**Which phase:** Phase 1 (node conversation implementation). This is the highest-risk architectural decision in the project.

---

### Pitfall 2: `CoreMessage` / `convertToCoreMessages` Removed in v6

**Risk:** AI SDK v6 removed the `CoreMessage` type and `convertToCoreMessages()` function. Code copied from any pre-v6 tutorial, blog post, or Stack Overflow answer will import these and fail at runtime with a cryptic "is not a function" error. The replacements are `ModelMessage` and `convertToModelMessages()`, and the latter is now async (requires `await`).

**Warning signs:** Build passes but the API route throws at runtime. The error mentions `convertToCoreMessages` or `CoreMessage` not being exported from `ai`.

**Prevention:** Use the official v6 migration codemod (`npx @ai-sdk/codemod v6`) immediately after installing. Pin the exact SDK version in `package.json` (e.g. `"ai": "6.x.x"`) so a minor version bump doesn't re-introduce drift. When reading any AI SDK documentation, check the version selector — the default shown may be v4 or v5.

**Which phase:** Phase 1 setup. Run the codemod once after initial install, before writing any business logic.

---

### Pitfall 3: `streamObject` Deprecated — `streamText` + `output` Is the New Pattern

**Risk:** In v6, `streamObject` is deprecated in favour of `streamText` with an `output` config. Using `streamObject` still works temporarily but triggers deprecation warnings and the API will differ from docs. More importantly, `partialObjectStream` is replaced by `partialOutputStream` — code using the old property name silently returns `undefined`, not an error.

**Warning signs:** Structured output stream yields nothing despite the request completing without error.

**Prevention:** Use `streamText` with `output: schema` configuration from the start. Do not scaffold from v4/v5 examples that use `streamObject`.

**Which phase:** Phase 1. Only relevant if using structured output via SDK primitives rather than the embedded-JSON approach.

---

### Pitfall 4: Entire Message History Sent on Every Request

**Risk:** `useChat` sends the full `messages` array to the API route on every new message. With the depth-adaptive model (up to 7 exchanges per node, 3 nodes, plus handover), a late-session note generation request could send 20+ messages. The Vercel free tier has a **4.5 MB request body limit**. With LLM responses capped at 60 words each, this won't hit the size limit, but it does inflate token costs and latency. The bigger risk: the system prompt is re-sent each time, and if the system prompt includes the full context of all previous nodes, it grows with each node completion.

**Warning signs:** Latency increases noticeably between node 1 and node 3. Generation costs track higher than expected per session.

**Prevention:** Each node's API route should only receive that node's messages plus a compact system prompt. Completed node transcripts sent to the note-generation step should be passed as a separate `context` parameter, not stuffed into the `messages` array. Keep system prompts under 500 tokens.

**Which phase:** Phase 1 architecture. Decide the per-node vs. global message strategy before building the first node.

---

### Pitfall 5: Errors Are Swallowed — The Stream Just Stops

**Risk:** When the Anthropic API returns an error (429 rate limit, 529 overloaded, network drop), the AI SDK encodes the error as a stream data part. If `useChat`'s `onError` handler is not configured, the UI shows nothing — the loading indicator disappears, the input re-enables, and the user has no idea what happened. During a live demo this looks like the app froze.

**Warning signs:** The AI "stops typing" with no user feedback. The browser console shows the error but the UI is silent.

**Prevention:** Always configure `onError` in `useChat`. For demo context, show a simple inline error message with a retry button (the `reload` function from `useChat`). Keep the error UI prominent enough to be visible to an investor watching the phone screen.

**Which phase:** Phase 1 (implement alongside the first working node, not as a later polish step).

---

## Mobile Chat UI

### Pitfall 6: iOS Safari Virtual Keyboard Covers the Input

**Risk:** `position: fixed` on the chat input bar does not behave correctly in iOS Safari when the virtual keyboard appears. Safari does not resize the viewport to account for the keyboard — the keyboard overlays the page. Fixed-positioned elements can scroll off-screen when an input is focused. This is the most commonly reported mobile chat UI bug and it will be immediately visible during any demo on an iPhone.

**Warning signs:** Tapping the input causes the message history to scroll but the input itself is obscured by the keyboard. The user cannot see what they are typing.

**Prevention:** Use `position: sticky` at the bottom of a flex column, not `position: fixed`. Structure the layout as: `<main style="display:flex; flex-direction:column; height:100dvh">` → scrollable message area (`flex: 1; overflow-y: auto`) → sticky input. Use `100dvh` (dynamic viewport height) not `100vh` — `100vh` does not account for the iOS browser chrome and produces a white gap at the bottom. Listen to `visualViewport resize` events and adjust the container height dynamically if sticky alone is insufficient.

**Which phase:** Phase 1. This is a layout-level decision. Retrofitting it breaks the entire scroll architecture.

---

### Pitfall 7: Auto-Scroll Fights the User Mid-Stream

**Risk:** Naively scrolling to the bottom on every chunk renders the message list unusable if the user tries to scroll up while the AI is still responding. The `useEffect` fires dozens of times per second during streaming, forcing the scroll position back down each time.

**Warning signs:** User cannot scroll up during streaming. Scroll position "snaps" back to bottom on every chunk.

**Prevention:** Track whether the user has manually scrolled up. Only auto-scroll when the user is already at the bottom (or within ~50px of it). On new outgoing messages (user sends), always scroll to bottom. On incoming stream chunks, only scroll if `isAtBottom` is true. Implement with a `useRef` on the scroll container and a scroll event listener.

**Which phase:** Phase 1. Simple to implement correctly from the start; painful to fix after the rest of the UI is built.

---

### Pitfall 8: 44px Tap Target Failures on Small Phones

**Risk:** The activity nodes (Personal Care, Meals, Activities) and any inline UI controls need 44px minimum tap targets per Apple HIG / WCAG 2.5.5. On a 375px-wide phone with three nodes displayed, it is easy to make cards too small to tap reliably, especially for workers in gloves or under stress.

**Warning signs:** During testing on a real device, you miss the tap target on the first attempt regularly.

**Prevention:** Set `min-height: 44px; min-width: 44px` on all interactive elements. Prefer full-width tap areas. Test on an actual phone, not just browser DevTools device simulation.

**Which phase:** Phase 1 (non-negotiable for mobile-first).

---

## LLM Prompt Engineering

### Pitfall 9: AI Asks Multiple Questions Per Turn

**Risk:** Without explicit instruction, Claude will ask compound questions ("How did the meal go, and did Marcus have any difficulty eating or need assistance?"). The worker must answer both parts or the conversation becomes incoherent. Compound questions also increase response length, which conflicts with the 60-word cap and the observation-before-interpretation model.

**Warning signs:** Pilot users answer only one part of a compound question; the AI then asks the second part again, making the exchange feel repetitive and longer than expected.

**Prevention:** Add an explicit rule to the system prompt: "Ask only one question per response. Never combine questions with 'and' or 'or'." Test this with adversarial prompts where the preceding user answer is vague (AI is most likely to ask compound questions when it needs more information).

**Which phase:** Phase 1 (prompt definition). Re-test every time the system prompt changes.

---

### Pitfall 10: Unreliable Completion Signalling

**Risk:** The AI must signal node completion via JSON embedded in its response. Two failure modes: (a) the AI includes the JSON on exchanges 2 or 3 because the conversation feels "done enough", cutting the depth-adaptive model short on noteworthy events; (b) the AI never includes the JSON because it keeps finding more to ask, ignoring the 7-exchange hard cap.

**Warning signs:** Nodes complete after one or two questions regardless of shift type. Or nodes never complete without hitting the hard cap, always requiring the client-side force-quit.

**Prevention:** In the system prompt, define completion criteria explicitly (e.g. "include the completion signal ONLY when you have at least one specific observation for each of: what happened, how the person responded, any concerns or positives worth noting"). Use the hard 7-exchange cap as a client-enforced safety net, not the primary completion mechanism. Test with both a quiet shift scenario and a noteworthy event scenario.

**Which phase:** Phase 1 (prompt), but treat the client-side cap as Phase 1 infrastructure to implement immediately.

---

### Pitfall 11: AI Invents or Misremembers the Person's Name

**Risk:** If the person's name ("Marcus") is provided once in the initial session setup and then referenced in multiple node conversations, the AI may corrupt the name (e.g. "Marcus" becomes "Mark" or "Martin") or drop it entirely and use "the client" or "the person". This looks unprofessional during an investor demo and undermines the core thesis that AI-guided notes are high quality.

**Warning signs:** Generated note uses a different name variant than entered. AI uses generic pronouns instead of the provided name mid-conversation.

**Prevention:** Include the name in every node's system prompt, not just the session-level context. Repeat it in a structured field: `Person's name: {{name}}. Always use this exact name in responses and in the completion JSON.` Do not rely on the AI to "remember" the name from the message history — inject it in the system prompt for every request.

**Which phase:** Phase 1 (system prompt design).

---

### Pitfall 12: AI Interprets Instead of Observing

**Risk:** The app's value proposition is the observation-before-interpretation model. Without strong prompt constraints, Claude will collapse observations and interpretations into single statements ("Marcus seemed happy at lunch" instead of "Marcus ate all of his lunch and smiled when offered dessert — worker noted this as a positive mood indicator"). During a demo, this looks like standard AI output rather than superior documentation.

**Warning signs:** Generated notes contain words like "seemed", "appeared", "was happy/sad/tired" without behavioural anchors. Investor asks "how is this different from what I'd get from ChatGPT?"

**Prevention:** Define the questioning model in the system prompt with examples. Include a negative example ("Do NOT write: 'Marcus seemed tired.' DO write: 'Marcus declined the afternoon activity and sat quietly — worker noted he may have been fatigued.'"). Generate a few test notes before the demo and check for interpretation-only language.

**Which phase:** Phase 1 (prompt), with a pre-demo validation checklist.

---

## Demo Reliability

### Pitfall 13: Anthropic API Rate Limits Hit During Demo

**Risk:** Anthropic enforces rate limits per API key (tokens-per-minute and requests-per-minute). On a new or low-usage API key, limits are lower. If the demo is preceded by heavy testing on the same key, the key may be throttled. A 429 response during the demo shows an error state to investors.

**Warning signs:** 429 errors appearing in testing in the hour before the demo. Responses taking noticeably longer as limits approach.

**Prevention:** Use a dedicated API key for the demo, separate from any development/testing key. Check Anthropic Console for current usage against limits before the demo. Have a pre-warmed "canned demo" recording ready as a fallback if live API fails. Implement the in-memory 50-session/day rate limit as a secondary guard to prevent accidental exhaustion during demo setup.

**Which phase:** Pre-demo operational checklist. Implement the error state (Pitfall 5) early so investors see a graceful message, not a crash.

---

### Pitfall 14: SSE Stream Silently Stalls on Mobile Networks

**Risk:** On 3G/4G, SSE connections can silently drop mid-stream. The Claude API does not send heartbeats during generation. The Anthropic SDK has a known issue (confirmed in open GitHub issues) where a stalled stream hangs indefinitely — the client never receives an error event, the loading spinner just runs forever.

**Warning signs:** During testing on mobile (not WiFi), occasional "infinite loading" states. The issue is intermittent and may not appear on office WiFi but surfaces on cellular.

**Prevention:** Implement a client-side stream timeout: if no new chunk arrives within 15 seconds, abort the stream and show a retry option. In `useChat`, use the `onError` handler and set an `AbortController` timeout. For the demo, use WiFi rather than cellular whenever possible — brief the demo runner on this.

**Which phase:** Phase 1 (implement alongside the first working node). This is especially important given workers are on 3G/4G in the field.

---

### Pitfall 15: Cold Start Adds Visible Latency on First Request

**Risk:** The Vercel Hobby tier functions cold-start when not recently invoked. With Fluid Compute enabled (the current default), this is improved — Vercel reports 99.37% zero-cold-start coverage. However, if the function hasn't been called for some time, the first request of the demo may take 2-4 seconds before streaming begins, which looks broken to an observer expecting instant response.

**Warning signs:** First message in a fresh demo takes noticeably longer than subsequent messages.

**Prevention:** Make a "warm-up" request to the API route before the demo starts (e.g. a dummy message 2-3 minutes before presenting). Ensure Fluid Compute is enabled in the Vercel project settings. Keep the API route's dependency bundle small — startup time correlates with bundle size. Do not import large libraries at the route level that are only needed conditionally.

**Which phase:** Pre-demo operational checklist. Bundle size is a Phase 1 concern.

---

### Pitfall 16: No Error Recovery State for Investors

**Risk:** If any error occurs during the demo (network, timeout, rate limit), and the only UI feedback is a browser console log or a silent stop, the presenter must either refresh (losing all session state) or awkwardly explain the failure. Either outcome damages credibility.

**Warning signs:** Error states were never designed or tested.

**Prevention:** Every error path must show a visible, dismissible error message with a "Try again" button that calls `reload()`. The message should be friendly and brief ("Something went wrong — tap to retry"). Test the error state deliberately before the demo by temporarily using an invalid API key. Never let the error state be invisible.

**Which phase:** Phase 1 (implement alongside the first API call).

---

## Vercel Free Tier Constraints

### Pitfall 17: Function Timeout Misunderstanding

**Risk:** Vercel Hobby tier with Fluid Compute enabled supports up to **300 seconds** (5 minutes) maximum duration — this is not a risk for this app since Claude responses are short and under 60 words. However, without Fluid Compute, older documentation cites a 10-second timeout. If a developer references outdated docs, they may waste time adding timeout workarounds that are no longer necessary, or conversely assume 300s and not enable Fluid Compute, running on the old 10s default.

**Warning signs:** 504 errors on first deployment. Function timeout errors that don't appear in local development.

**Prevention:** Verify Fluid Compute is enabled in the Vercel dashboard for the project. Check the Vercel Functions Limitations page (updated February 2026) for current limits. The 4.5 MB request body limit is the more realistic constraint — ensure the message history + system prompt stays well under this.

**Which phase:** Deployment phase (final phase). Verify during initial Vercel project setup.

---

### Pitfall 18: In-Memory Rate Limit Resets on Every Cold Start

**Risk:** The 50-session/day in-memory counter (required by spec) will reset every time a new function instance spins up. On the free tier, with serverless (not persistent) function instances, this could reset multiple times per day if the function goes cold between requests. The rate limit provides no real protection.

**Warning signs:** More than 50 sessions occur in testing without hitting the limit.

**Prevention:** Accept this limitation explicitly — the in-memory counter is demo-adequate (controlled environment, single demo session) but not production-grade. Document this in code comments. If the demo requires the counter to persist, use a Vercel KV store (free tier available) or just reset expectations about what the limit guarantees.

**Which phase:** Phase 1 (implement the counter, document the limitation immediately).

---

## Next.js 15 App Router

### Pitfall 19: Caching Defaults Changed — Fetch Requests Are No Longer Cached

**Risk:** Next.js 15 changed the default caching behaviour: `fetch()` requests, GET Route Handlers, and client navigations are **no longer cached by default**. Code copied from Next.js 13/14 tutorials that relies on implicit caching will behave differently. For this app (no database, no static data fetching), this is mostly a non-issue — but if anyone adds a GET route expecting it to be cached at the edge, it won't be.

**Warning signs:** Unexpected re-fetching of data that should be static. Confusion when Next.js 14 examples don't behave as documented.

**Prevention:** Be explicit about caching intent. For the AI streaming route (POST), caching is irrelevant. For any GET routes added later, use `export const dynamic = 'force-static'` or `cache: 'force-cache'` explicitly if caching is desired.

**Which phase:** Phase 1. Low risk for this app's current scope.

---

### Pitfall 20: `params` and `searchParams` Are Now Promises

**Risk:** In Next.js 15, `params` and `searchParams` in page and layout components are Promises, not plain objects. Code like `const { id } = params` will return `undefined`. The error message is not always obvious.

**Warning signs:** Dynamic route segments return `undefined`. TypeScript doesn't catch it if types are loosely defined.

**Prevention:** Always `await params` and `await searchParams` in server components. Use TypeScript strictly — the correct type is `Promise<{ id: string }>`.

**Which phase:** Phase 1. Only relevant if dynamic routes are used (e.g. `/sessions/[id]`). This app likely won't need dynamic routes in the demo scope.

---

### Pitfall 21: Route Handler Streaming Must Return a Proper `Response`

**Risk:** The AI SDK's `toDataStreamResponse()` must be returned from the Route Handler, not just called. A common mistake is calling it and assigning the result to a variable but returning `NextResponse.json(...)` instead, or returning the stream inside a try/catch that swallows it. The client receives a non-streaming response with empty content.

**Warning signs:** `useChat` receives an immediate empty response rather than a stream. Browser Network tab shows the request completing instantly with a 200 but no streaming chunks.

**Prevention:** The Route Handler must `return result.toDataStreamResponse()` as its final statement. Wrap the entire handler body in a try/catch that catches errors before the stream starts, but ensure the success path always returns the data stream response directly.

**Which phase:** Phase 1 (first API route implementation).

---

## Phase-Specific Warning Summary

| Phase Topic | Likely Pitfall | Mitigation |
|---|---|---|
| First node conversation | JSON signal parsed from chunks (Pitfall 1) | Parse only from `onFinish` |
| First node conversation | SDK v6 API mismatch (Pitfall 2) | Run codemod at setup |
| System prompt design | Compound questions (Pitfall 9) | One question per turn rule |
| System prompt design | Name hallucination (Pitfall 11) | Inject name in every system prompt |
| System prompt design | Interpretation not observation (Pitfall 12) | Negative examples in prompt |
| Completion logic | Unreliable JSON signal (Pitfall 10) | Hard 7-cap as client safety net |
| Mobile layout | Keyboard covering input (Pitfall 6) | `dvh` + sticky, not fixed |
| Mobile layout | Auto-scroll fighting user (Pitfall 7) | isAtBottom guard |
| Error handling | Silent stream errors (Pitfall 5, 16) | `onError` with retry UI |
| Mobile network | Silent stream stall (Pitfall 14) | 15s client-side abort |
| Deployment | Cold start latency (Pitfall 15) | Warm-up request pre-demo |
| Deployment | Fluid Compute not enabled (Pitfall 17) | Verify in dashboard |
| Deployment | In-memory counter resets (Pitfall 18) | Document limitation |

---

## Sources

- [Vercel AI SDK useChat in Production — DEV Community](https://dev.to/whoffagents/vercel-ai-sdk-usechat-in-production-streaming-errors-and-the-patterns-nobody-writes-about-4ecf)
- [Migrate AI SDK 5.x to 6.0 — Official Migration Guide](https://ai-sdk.dev/docs/migration-guides/migration-guide-6-0)
- [AI SDK 6 Release — Vercel Blog](https://vercel.com/blog/ai-sdk-6)
- [streamText + structured output discussion — vercel/ai GitHub](https://github.com/vercel/ai/discussions/4207)
- [Vercel Functions Limitations — Official Docs (updated 2026-02-24)](https://vercel.com/docs/functions/limitations)
- [Vercel Functions Timeout KB — Vercel Knowledge Base](https://vercel.com/kb/guide/what-can-i-do-about-vercel-serverless-functions-timing-out)
- [Cold Start Performance — Vercel Knowledge Base](https://vercel.com/kb/guide/how-can-i-improve-serverless-function-lambda-cold-start-performance-on-vercel)
- [Taming the iOS Keyboard in React — Medium](https://medium.com/@ivangrsk.it/taming-the-ios-keyboard-in-react-how-to-make-inputs-feel-native-2b8838e04da4)
- [iOS Safari Virtual Keyboard — saricden.com](https://saricden.com/how-to-make-fixed-elements-respect-the-virtual-keyboard-on-ios)
- [Debugging Virtual Keyboard Bug in Mobile Safari — Medium](https://imeugenia.medium.com/debugging-is-thinking-the-story-of-virtual-keyboard-bug-in-mobile-safari-1623c878660e)
- [SSE Stream Stalls Indefinitely — anthropic-sdk-typescript GitHub Issue #867](https://github.com/anthropics/anthropic-sdk-typescript/issues/867)
- [Claude API Streaming Errors — Anthropic Docs](https://docs.anthropic.com/en/api/errors)
- [Next.js 15 Release Blog](https://nextjs.org/blog/next-15)
