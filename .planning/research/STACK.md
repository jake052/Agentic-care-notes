# Stack Research

**Project:** PHP Agentic Care Notes — v1.1 Reflective Interviewing
**Milestone:** Per-node system prompt redesign
**Researched:** 2026-05-11
**Scope:** Prompt engineering changes only — existing stack not re-researched

---

## Summary

The redesign from a single `buildSystemPrompt()` to three separate per-node prompt functions is a pure TypeScript refactor. No new runtime packages are required. The existing stack already provides everything needed:

- Next.js 15, Vercel AI SDK v6, `@ai-sdk/openai` (gpt-4o), Zod, Tailwind — all unchanged
- Vitest is already installed and there is a working test suite in `lib/__tests__/`
- `lib/system-prompt.ts` already exports a typed `SystemPromptInput` and `NODE_LABELS` — the refactor splits the single function body into three named functions behind the same dispatcher signature

The only genuine decision is whether to add a prompt evaluation tool. Verdict: use `promptfoo` as an ad hoc CLI via `npx` (never installed as a project dependency). For automated regression testing of prompt text, extend the existing Vitest suite with deterministic string assertions — zero new packages.

---

## New packages needed

**None.**

The `@ai-sdk/openai` package (already in `package.json` as `^3.0.63`) is the live provider. `@ai-sdk/anthropic` appears in CLAUDE.md from prior research but the actual route (`app/api/chat/route.ts`) uses `openai('gpt-4o')`. This is already resolved — no change needed.

### Optional dev tool: promptfoo (via npx, not installed)

| Property | Value |
|----------|-------|
| Package | `promptfoo` |
| Version | `0.121.11` (latest as of research date) |
| Install method | `npx promptfoo@latest` — ad hoc, never added to `package.json` |
| Purpose | YAML-driven CLI for evaluating LLM prompt outputs against test cases with semantic similarity and LLM-graded rubric assertions |
| Why not a dependency | ~50 MB unpacked with a large dependency tree — inappropriate for a demo project |

Usage pattern during prompt iteration:

```bash
# Run ad hoc during prompt development — never in CI
npx promptfoo@latest eval --config promptfoo.yaml
npx promptfoo@latest view  # web UI to compare results
```

A `promptfoo.yaml` eval config can be committed to the repo root for repeatability, or gitignored if it contains API keys in the provider config.

**Confidence:** MEDIUM — package size confirmed via npm info, Vitest integration pattern confirmed via official promptfoo docs. The ~50MB figure is the npm download size, not final disk footprint, which will be similar.

---

## What NOT to add

### Langfuse / OpenTelemetry / SigNoz (observability platforms)

The Vercel AI SDK v6 has a built-in `experimental_telemetry` hook (lifecycle callbacks: `onStart`, `onStepFinish`, `onFinish`) that feeds platforms like Langfuse or SigNoz for production prompt monitoring. This is overkill for a controlled investor demo with no persistent users and no production traffic to monitor. The telemetry hooks are observability tools — they capture what happened, they do not assert whether it was good.

**Confidence:** HIGH — telemetry docs reviewed directly, confirmed the hooks exist and are opt-in, confirmed no built-in evaluation primitives.

### DeepEval / RAGAS / LangSmith evals

Python-native frameworks or additional platform SDKs. Adding a Python toolchain to a pure TypeScript/Node project to evaluate system prompts creates unnecessary complexity for a demo. Vitest already runs with `npm test`; keep prompt assertions in the same runner.

### `@langchain/core` or any prompt-template library

The three system prompts are 15–30 lines of TypeScript string interpolation. Template libraries add abstraction without solving a real problem at this scale. The existing `buildSystemPrompt` pattern (array of strings joined with `\n`) is already readable and sufficient — just split into three functions.

### `generateObject` / `streamObject` for structured prompt output

These are deprecated in AI SDK v6. The existing `completeNode` tool-call pattern for node completion signalling is already the correct v6 approach. No change needed.

---

## Integration notes

### Per-node prompt refactor: zero call-site changes

`/api/chat/route.ts` calls `buildSystemPrompt(input)` at line 83. That call site does not change. The refactor is internal to `lib/system-prompt.ts`:

```typescript
// lib/system-prompt.ts — new shape
export function buildPersonalCarePrompt(input: SystemPromptInput): string { ... }
export function buildMealsPrompt(input: SystemPromptInput): string { ... }
export function buildActivitiesPrompt(input: SystemPromptInput): string { ... }

// Dispatcher — keeps route.ts unchanged
export function buildSystemPrompt(input: SystemPromptInput): string {
  switch (input.nodeId) {
    case 'personal-care': return buildPersonalCarePrompt(input);
    case 'meals':         return buildMealsPrompt(input);
    case 'activities':    return buildActivitiesPrompt(input);
  }
}
```

TypeScript's exhaustive `switch` on the `NodeId` union catches missing branches at compile time. No Zod schema changes needed in `route.ts`.

### Opening questions: same structural pattern

`lib/opening-questions.ts` currently uses a `Record<NodeId, string>` template map. The milestone requires new opening questions targeting setting and antecedent (Layer 1 of the five-stage model). The refactor can replace the shared record with three named constants or a per-node getter. The `getOpeningQuestion(nodeId, personName)` call site on the client does not change.

### Vitest: extend existing suite, no new runner needed

The project has `vitest@^4.1.5` and a working test in `lib/__tests__/opening-questions.test.ts` using `describe`/`it`/`expect`. Add:

- `lib/__tests__/system-prompt.test.ts` — deterministic assertions against the prompt strings from each per-node builder: confirms required rule strings are present (e.g., "ONE question", "60 words", node-specific clinical phrases), confirms `{safeName}` interpolation, confirms the dispatcher routes correctly.

These tests are fast, free (no API calls), and provide regression protection against accidental prompt degradation when iterating on the five-stage depth model wording.

### `SystemPromptInput` type: unchanged

`{ personName, nodeId, exchangeNumber, maxExchanges }` — the per-node functions take the same type and simply ignore `nodeId` internally (the function name encodes the node). No changes to `lib/types.ts`.

### Report prompt: parallel but independent

`lib/report-prompt.ts` is a separate file and function. The milestone scope includes aligning it with the schema (observations vs. assessments vs. next-shift flags, TARP structure). This is a parallel refactor, not dependent on the per-node system prompt split. Tackle them in sequence within the same milestone phase.

---

## Confidence assessment

| Area | Confidence | Notes |
|------|------------|-------|
| No new runtime packages needed | HIGH | Verified against actual `package.json` and `route.ts` |
| Dispatcher pattern + TypeScript exhaustiveness | HIGH | Standard TypeScript pattern, no library needed |
| AI SDK v6 has no built-in eval primitives | HIGH | Telemetry docs reviewed directly |
| promptfoo via npx for ad hoc eval | MEDIUM | Package confirmed on npm, integration pattern confirmed via docs; footprint confirmed as large |
| Vitest sufficient for prompt string assertions | HIGH | Already running in project, existing test reviewed |

---

## Sources

- [Vercel AI SDK — Telemetry docs](https://ai-sdk.dev/docs/ai-sdk-core/telemetry) — no built-in eval confirmed
- [Promptfoo — Jest/Vitest integration guide](https://www.promptfoo.dev/docs/integrations/jest/)
- [Promptfoo on npm](https://www.npmjs.com/package/promptfoo) — version `0.121.11`, ~50 MB footprint
- [Promptfoo GitHub](https://github.com/promptfoo/promptfoo) — actively maintained
- [AI SDK v6 blog post — Vercel](https://vercel.com/blog/ai-sdk-6) — v6 telemetry feature set confirmed
