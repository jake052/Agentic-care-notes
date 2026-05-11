# Architecture Research

**Scope:** Refactoring `lib/system-prompt.ts` from a single shared function to separate per-node prompts for Personal Care, Meals, and Activities nodes.
**Researched:** 2026-05-11
**Confidence:** HIGH — based on direct code inspection of all affected files.

---

## Summary

`buildSystemPrompt` already acts as a factory — `nodeId` is its only node-varying input, and the current variation is thin: the node label appears in two generic sentences. The function signature, the call site in `route.ts`, and the `SystemPromptInput` type are all correct and should not change.

The refactor's job is to add genuine per-node instruction content that surfaces domain-specific details a care note needs (hygiene/dignity signals for Personal Care, intake/texture/assistance for Meals, engagement/refusal/choice for Activities). The cleanest implementation is a `NODE_INSTRUCTIONS: Record<NodeId, string>` constant added to `system-prompt.ts`, with the existing function body splicing in the right block. This mirrors the pattern already established by `OPENING_QUESTION_TEMPLATES` in `opening-questions.ts`.

For `report-prompt.ts`, adding structured metadata from the conversation (per-turn observation vs. interpretation tags) is not warranted. The transcript already carries sufficient signal, and the prompt already handles interpretation labelling via the `Worker's assessment:` rule. What is warranted is a `NODE_SYNTHESIS_NOTES: Record<NodeId, string>` constant — one-line domain hints injected above each transcript section — telling the report LLM what signals to look for per domain.

`NODE_LABELS` is currently duplicated between `system-prompt.ts` and `types.ts`. The refactor is the right moment to remove the copy in `system-prompt.ts` and import from `types.ts` as the single source.

---

## Proposed file structure

### `lib/system-prompt.ts` — primary change

**What changes:**
- Add `NODE_INSTRUCTIONS: Record<NodeId, string>` constant with a per-node instruction block for each of the three nodes.
- Replace the current generic "help recall what happened" sentence in the builder body with `NODE_INSTRUCTIONS[nodeId]`.
- Remove the local `NODE_LABELS` export — import it from `lib/types.ts` instead.
- `SystemPromptInput` type: unchanged.
- `buildSystemPrompt` function signature: unchanged.

**Per-node instruction blocks** should contain domain-specific prompting guidance: what details to surface, in what order, and what signals warrant deeper follow-up. The `{name}` placeholder (already used in `opening-questions.ts`) is the right approach — write per-node strings with `{name}`, replace with `safeName` once inside `buildSystemPrompt`.

Example constant shape:

```typescript
const NODE_INSTRUCTIONS: Record<NodeId, string> = {
  'personal-care': `Help the worker recall what happened during personal care with {name}. Cover: mood and cooperation, any preferences {name} expressed, physical observations (skin, mobility, discomfort), and whether extra support was needed beyond usual. Surface these one question at a time.`,
  meals: `Help the worker recall how {name} went with meals. Cover: appetite and intake (full, partial, or refused), any foods or textures declined, level of assistance needed, and any comments {name} made about food or eating.`,
  activities: `Help the worker recall what activities {name} took part in. Cover: which activities, level of engagement or interest, any refusals or withdrawals, interactions with others, and any moments of notable enjoyment or distress.`,
};
```

Exchange-number and max-exchanges context stays in the shared wrapper — these are runtime values, not static node content.

---

### `lib/report-prompt.ts` — targeted addition

**What changes:**
- Add `NODE_SYNTHESIS_NOTES: Record<NodeId, string>` constant with a short domain hint per node for the report LLM.
- In the transcript loop (the `for (const nodeId of NODE_IDS)` block), prepend the relevant synthesis note as an instruction comment line above each `--- Node Label ---` section heading.
- `ReportPromptInput` type: unchanged.
- `buildReportPrompt` function signature: unchanged.
- Call site in the UI: no change.

**Synthesis note shape:**

```typescript
const NODE_SYNTHESIS_NOTES: Record<NodeId, string> = {
  'personal-care': '[Synthesis note: flag skin concerns, mobility changes, pain signals, or expressed preferences. Mark any worker interpretation with the "Worker\'s assessment:" prefix.]',
  meals: '[Synthesis note: quantify intake where mentioned (e.g. "ate most of", "refused breakfast"). Note texture/food preferences and level of assistance.]',
  activities: '[Synthesis note: note engagement level and any refusals or withdrawals. Highlight mood-relevant moments and social interactions.]',
};
```

These are injected only into the prompt sent to the report LLM — they do not appear in the generated note.

---

### Files unchanged

| File | Reason |
|------|--------|
| `lib/types.ts` | `NODE_LABELS` already lives here — single source of truth, no change |
| `lib/opening-questions.ts` | Already per-node, no change needed |
| `app/api/chat/route.ts` | `buildSystemPrompt` call signature is unchanged |
| All UI components | No change — system prompt and report prompt are server-side concerns |

---

## Integration points

| Caller | Called | Current signature | After refactor |
|--------|--------|-------------------|----------------|
| `app/api/chat/route.ts` | `buildSystemPrompt` | `({ personName, nodeId, exchangeNumber, maxExchanges })` | Identical — no change |
| `system-prompt.ts` | `types.ts` | Imports `NodeId`; re-exports its own `NODE_LABELS` | Import `NodeId` and `NODE_LABELS` from `types.ts`; remove local `NODE_LABELS` |
| UI (NoteScreen or equivalent) | `buildReportPrompt` | `({ personName, shiftType, nodeMessages, handoverAnswer })` | Identical — no change |
| `report-prompt.ts` | `types.ts` | Imports `NODE_IDS`, `NODE_LABELS`, `AppUIMessage`, `NodeId` | Same imports — no change |

One import path changes in `system-prompt.ts` (add `NODE_LABELS` to the import from `@/lib/types`) and the local `NODE_LABELS` declaration is removed. That is the full set of interface changes.

---

## Shared context handling

Runtime values (`personName`, `exchangeNumber`, `maxExchanges`) are never embedded in the static `NODE_INSTRUCTIONS` strings. They belong only in the `buildSystemPrompt` function body, in the shared wrapper surrounding the node block. Reasons:

- One sanitisation pass (`replace(/[\r\n]/g, ' ').trim()`) and one `{name}` substitution covers all three nodes — no duplication.
- Per-node instruction strings remain static constants: readable, editable without touching function logic, and testable in isolation.
- The `{name}` placeholder approach is already established in `opening-questions.ts` and is consistent to follow here.

The replacement in `buildSystemPrompt`:

```typescript
const nodeBlock = NODE_INSTRUCTIONS[nodeId].replaceAll('{name}', safeName);
```

This is the single point where the per-node static content meets the runtime context values.

---

## Report prompt metadata

Do not add structured metadata from the conversation (tagging turns as "observation" vs. "interpretation" or "health alert" etc.).

Reasons:

1. **Latency and complexity:** The chat LLM would need to emit structured output per turn alongside the streamed text. In AI SDK v6, this means `streamText` with `Output.object()` or a tool call per turn — added round-trips in a system already constrained to 7 exchanges.
2. **Already handled:** `buildReportPrompt` already instructs the report LLM to prefix interpretations with `Worker's assessment:`. The report LLM is the right place for synthesis — it has the full transcript and can distinguish observation from interpretation from context.
3. **Sufficient signal in raw transcript:** The transcript carries the actual content. Per-turn metadata would be redundant for a report LLM that can read the conversation.

What the report prompt currently lacks — and what `NODE_SYNTHESIS_NOTES` addresses — is domain-specific guidance: what signals matter per activity type. The report LLM currently receives undifferentiated transcripts with no hint that "refused breakfast" is more significant in the Meals section than "ate most of it", or that a skin observation in Personal Care warrants specific language. `NODE_SYNTHESIS_NOTES` adds that guidance as a light-touch prompt annotation, with zero impact on the conversation flow or types.

Structured metadata is a valid future enhancement if the note output needs per-section flags (e.g., an automatic "Health alert" callout when the chat LLM flags a concern). That should not block this refactor.

---

## Build order

Steps 1 and 2 are independent of each other — either can be done first or in parallel.

**Step 1 — `lib/system-prompt.ts`**
- Add `NODE_INSTRUCTIONS` constant with per-node blocks
- Update `buildSystemPrompt` body to splice `NODE_INSTRUCTIONS[nodeId]` in place of the generic sentence
- Add `NODE_LABELS` to the import from `@/lib/types`
- Remove the local `NODE_LABELS` declaration
- No changes to any other file

**Step 2 — `lib/report-prompt.ts`**
- Add `NODE_SYNTHESIS_NOTES` constant
- Update the transcript loop to prepend the synthesis note above each section heading
- No changes to any other file

**Step 3 — Verify `app/api/chat/route.ts`**
- Confirm `buildSystemPrompt` call still compiles without edits (expected: no changes needed)
- TypeScript build check is sufficient

**Step 4 — Smoke test**
- Run each node through a conversation
- Confirm per-node system prompt content is visible in the network request body (devtools)
- Confirm generated note has domain-appropriate detail in each section
- Confirm `completeNode` tool behaviour is unaffected
