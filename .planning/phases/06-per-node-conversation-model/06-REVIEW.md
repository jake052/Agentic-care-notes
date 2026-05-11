---
phase: 06-per-node-conversation-model
reviewed: 2026-05-11T00:00:00Z
depth: standard
files_reviewed: 2
files_reviewed_list:
  - lib/system-prompt.ts
  - lib/opening-questions.ts
findings:
  critical: 0
  warning: 3
  info: 2
  total: 5
status: issues_found
---

# Phase 06: Code Review Report

**Reviewed:** 2026-05-11
**Depth:** standard
**Files Reviewed:** 2
**Status:** issues_found

## Summary

Two files reviewed: `lib/system-prompt.ts` (builds per-node LLM system prompts) and `lib/opening-questions.ts` (locked synthetic opening messages). No critical security vulnerabilities or data-loss risks found. Three warnings identified: a hardcoded exchange number that creates an internal inconsistency in the prompt when `maxExchanges` changes, an unsanitized `personName` passed through to the opening question template, and a single-replacement pattern that silently fails if a template ever gains a second `{name}`. Two info items: the exported raw template map enables callers to bypass name substitution, and a minor inconsistency in sanitization scope between the two files.

---

## Warnings

### WR-01: Hardcoded "exchange 7" in prompt body contradicts `maxExchanges` parameter

**File:** `lib/system-prompt.ts:100`

**Issue:** The static string `"Stage 5 must be reached by exchange 7"` is written literally in the prompt body, while the surrounding rules correctly use the `maxExchanges` parameter (lines 120, 122). If `MAX_EXCHANGES_PER_NODE` is ever changed from 7 (or a caller passes a different `maxExchanges`), the prompt will give the LLM contradictory instructions: rule 7 will say "by exchange N" but the arc description will still say "by exchange 7". The LLM is sensitive to internal prompt contradictions.

**Fix:**

```typescript
// Replace the static string on line 100 with a template expression:
`- Stage 5 must be reached by exchange ${maxExchanges}. Consolidate if needed.`,
```

---

### WR-02: `getOpeningQuestion` passes `personName` to template without any sanitization

**File:** `lib/opening-questions.ts:20`

**Issue:** `getOpeningQuestion` interpolates `personName` directly via `String.replace` with no trimming, newline removal, or length check. The `buildSystemPrompt` counterpart (system-prompt.ts:84) applies `replace(/[\r\n]/g, ' ').trim()` before interpolation. A name containing a newline will produce a broken synthetic message displayed to the worker — e.g., a two-line string would render as `"Walk me through\n's personal care..."`.

In the current client flow, `personName` originates from a controlled form field, so the practical risk is low today. However, it is a latent bug: if the name value ever comes from a stored or external source, or if the component re-renders with a modified name, the raw value reaches the output.

**Fix:**

```typescript
export function getOpeningQuestion(nodeId: NodeId, personName: string): string {
  const safeName = personName.replace(/[\r\n]/g, ' ').trim();
  return OPENING_QUESTION_TEMPLATES[nodeId].replace(/{name}/g, safeName);
}
```

---

### WR-03: `String.replace` with a string literal only substitutes the first occurrence

**File:** `lib/opening-questions.ts:20`

**Issue:** `OPENING_QUESTION_TEMPLATES[nodeId].replace('{name}', personName)` uses a plain string as the search pattern. `String.prototype.replace` with a string replaces only the **first** match. Each current template contains exactly one `{name}`, so this does not cause a visible bug today. However:

1. If any template is extended to reference the person's name twice (a natural authoring choice), the second `{name}` will be emitted literally to the user.
2. The parallel code in `buildSystemPrompt` (system-prompt.ts:86) uses the correct regex `/({name})/g` with the global flag — the inconsistency suggests this was an oversight.

**Fix:**

```typescript
export function getOpeningQuestion(nodeId: NodeId, personName: string): string {
  return OPENING_QUESTION_TEMPLATES[nodeId].replace(/{name}/g, personName);
}
```

(Combined with WR-02 fix: apply `safeName` first, then use the global regex.)

---

## Info

### IN-01: `OPENING_QUESTION_TEMPLATES` export exposes un-substituted `{name}` placeholder

**File:** `lib/opening-questions.ts:13`

**Issue:** `OPENING_QUESTION_TEMPLATES` is a named export, making the raw templates (containing literal `{name}`) publicly accessible. Any future caller that reads a template directly — bypassing `getOpeningQuestion` — will display the placeholder literally. The export is used in tests (`opening-questions.test.ts:26`) to verify template completeness, but direct access to the raw map is otherwise unnecessary.

**Fix:** If the test-coverage goal is to verify all `NodeId` keys are present, the test can call `getOpeningQuestion` for each `NodeId` instead. If the raw export must remain, add a JSDoc comment warning consumers not to use the templates directly.

```typescript
/**
 * Raw templates — DO NOT use directly. Call {@link getOpeningQuestion} to get
 * a rendered string with {name} substituted.
 */
export const OPENING_QUESTION_TEMPLATES: Record<NodeId, string> = { ... };
```

---

### IN-02: `safeName` in `buildSystemPrompt` strips only `\r\n` — other control characters pass through

**File:** `lib/system-prompt.ts:84`

**Issue:** `personName.replace(/[\r\n]/g, ' ').trim()` removes CR and LF characters before interpolation into the system prompt, which is the most dangerous class. However, other ASCII control characters (e.g., `\t`, `\x00`–`\x1f`) pass through unmodified. For an LLM system prompt, these are unlikely to cause harm in practice since the Anthropic/OpenAI APIs normalize or ignore them. This is a belt-and-suspenders concern rather than an active bug.

**Fix:** Extend the character class if stricter sanitization is desired:

```typescript
const safeName = personName.replace(/[\r\n\t\x00-\x1f]/g, ' ').trim();
```

---

_Reviewed: 2026-05-11_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
