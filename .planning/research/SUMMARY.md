# Research Summary: v1.1 Reflective Interviewing

**Project:** PHP Agentic Care Notes
**Synthesised:** 2026-05-11
**Sources:** STACK.md, FEATURES.md, ARCHITECTURE.md, PITFALLS.md

---

## Executive Summary

v1.1 is a prompt engineering milestone, not a feature milestone. The app already ships with a working conversation loop, node completion signals, and note generation. The gap is that the current prompts treat all nodes identically and do not enforce any structure on question order, depth, or observation/interpretation separation. The goal is to replace the single generic `buildSystemPrompt` with per-node prompts that implement the PHP five-stage depth model (what happened → what noticed → what done → what it means → what changes) and its supporting mechanics: uncertainty probe rules, contextual follow-up language, and observation/interpretation gating.

The key finding from research is that reflective depth models require explicit per-turn state injection, not passive guidelines. An LLM given a list of stages it should "guide the conversation through" will conflate, skip, or collapse stages whenever worker answers are broad enough to superficially satisfy multiple stages at once. This failure is silent — conversations look fine, notes look fine, but the middle stages (what was noticed, what was done) end up empty. The fix is to treat the current `exchangeNumber` as an implicit stage proxy and inject the active stage name and its allowed question types as hard rules on every turn. No new state machinery is needed.

The structural tension in this milestone is brevity vs. depth: 60-word responses and a 7-exchange ceiling are compressive constraints; a five-stage reflective model is an elaborative one. Every significant pitfall in the research flows from resolving this tension badly. The implementation must encode the depth model as a mandatory state machine, include explicit quiet-shift short-circuit logic, and limit uncertainty probing to one follow-up per topic. The test oracle is the generated note, not the conversation — per-node conversations can look fine while producing a note that fails coverage or conflates observation with assessment.

---

## Stack Additions

No new runtime packages are required. The existing stack handles everything.

| Tool | Decision | Rationale |
|------|----------|-----------|
| `promptfoo` | `npx promptfoo@latest` — ad hoc only, never installed | ~50 MB footprint, inappropriate for demo project; use for one-off prompt evaluation during iteration |
| Vitest | Already installed (`^4.1.5`) | Extend existing `lib/__tests__/` suite with deterministic string assertions against prompt constants |
| `@ai-sdk/openai` | Already in `package.json` as `^3.0.63` | App uses gpt-4o, not Claude — no change needed despite CLAUDE.md listing Anthropic |

**Prompt testing approach:** Add `lib/__tests__/system-prompt.test.ts` to assert required rule strings are present in each per-node prompt (stage language, "ONE question", "60 words", node-specific domain phrases). These tests are fast, free, and provide regression protection when iterating on prompt wording.

---

## Feature Table Stakes

These are non-negotiable. Without them the reflective model does not function.

| Feature | Why required |
|---------|--------------|
| Current-stage injection on every turn | LLMs do not self-manage stage progression — they conflate and skip stages without an explicit current-state anchor |
| Exchange-number-to-stage mapping | Maps existing `exchangeNumber` to stage ranges (exchanges 1–2: what happened/noticed; 3–4: what done/what it means; 5–7: what changes) — no new state machinery needed |
| Hedge-word probe rule (contextual, not lexical) | Thin answers ("it was fine", "seemed okay") must trigger one follow-up probe, not advancement — but only when the answer lacks a specific observable detail |
| One-probe-per-topic limit | If a worker's second answer is still vague, accept and advance — prevents exchange budget exhaustion on a single data point |
| `completeNode` called only when depth stages are satisfied | Prevents the model short-circuiting before the five-stage sequence is complete |
| Observation stages (1–3) block interpretation questions | NDIS compliance requirement — interpretation-before-observation is the classic audit failure |
| Quiet-shift short-circuit rule | If the first response signals a routine uneventful shift, permit direct jump to stage 5 in 2–3 exchanges — prevents depth model overhead on simple cases |

---

## Feature Differentiators

Present = the demo is meaningfully better and the quality gap is visible to investors.

| Feature | Why it impresses |
|---------|-----------------|
| Verbatim content anchoring in follow-ups | Reference the specific detail the worker just shared, not a generic probe — feels like genuine listening. Constraint: never begin two consecutive AI turns with "You mentioned" |
| "Seemed" and "fine" caught and probed | Demonstrates the AI understands documentation quality — catches the highest-risk NDIS audit patterns |
| Stage 4 questions explicitly framed as worker's professional assessment | Generates a note where "Worker's assessment:" is genuinely earned by a framed interpretive question, not retrofitted |
| Per-node opening questions targeting setting and antecedent | Each node starts with the right contextual anchor — avoids generic "tell me about the activity" openings |
| Defensive report prompt | If no observable precedes an interpretive claim in the transcript, omit the interpretation and flag it rather than hallucinate a behavioural anchor |

---

## Architecture Decisions

### Primary change: `lib/system-prompt.ts`

The refactor is internal — `buildSystemPrompt(input)` call site in `route.ts` is unchanged.

**Add** `NODE_INSTRUCTIONS: Record<NodeId, string>` — one domain-specific instruction block per node. Each block covers which schema fields to surface, in what order, and what signals warrant deeper follow-up. Use `{name}` placeholder, replaced with `safeName` inside `buildSystemPrompt`.

**Keep** shared rules (brevity cap, one question per turn, five-stage depth model definition, uncertainty probe rules, tone) in the shared wrapper section of `buildSystemPrompt`. Never duplicate shared rules in per-node blocks. When a shared rule changes, it changes once.

**Remove** local `NODE_LABELS` declaration from `system-prompt.ts` and import it from `lib/types.ts` — resolves existing duplication.

### Secondary change: `lib/report-prompt.ts`

**Add** `NODE_SYNTHESIS_NOTES: Record<NodeId, string>` — a short domain hint per node injected above each transcript section in the report prompt. Tells the report LLM what signals to prioritise per domain (e.g. "quantify intake where mentioned", "flag skin concerns or pain signals"). These are prompt-only — they never appear in the generated note.

**Add** defensive instruction: if no observable precedes a worker's interpretive statement in the transcript, omit the interpretation and flag it with `[Worker's assessment without observable basis — omitted]`.

### Opening questions: `lib/opening-questions.ts`

Replace current generic templates with per-node openers targeting setting and antecedent. For Activities specifically, use neutral open framing ("How did [name] spend their time during activities?") — not presupposing a structured activity occurred. For Personal Care and Meals, antecedent framing is safe but keep it open enough that refusals are natural answers.

### Files unchanged

`lib/types.ts`, `app/api/chat/route.ts`, all UI components, `SystemPromptInput` type, `ReportPromptInput` type.

### Build sequence

1. `lib/system-prompt.ts` — add `NODE_INSTRUCTIONS`, update builder body, fix `NODE_LABELS` import
2. `lib/report-prompt.ts` — add `NODE_SYNTHESIS_NOTES`, update transcript loop, add defensive omission rule
3. `lib/opening-questions.ts` — replace templates with setting/antecedent openers
4. `lib/__tests__/system-prompt.test.ts` — string assertions against per-node prompt constants
5. Smoke test: full end-to-end run (all three nodes, same persona) — review the generated note, not just conversations

---

## Critical Pitfalls to Avoid

### 1. Stage collapse under the brevity cap

The 60-word cap combined with the 7-exchange ceiling creates implicit pressure to wrap up. Without explicit stage gating, the model compresses stages — asking handover questions before exchange 4, collapsing stages 2 and 5 into one question. The note looks fine but the clinical middle (what was noticed, what was done) is empty.

**Prevention:** Map exchange ranges to stages explicitly in the prompt. State it as a hard rule, not a guideline. Inject the current stage name and what question types are permitted on each turn. Test with a "cooperative but sparse" worker who gives short factually complete answers.

### 2. Hedge-word false positives consuming the exchange budget

A lexical hedge-word list ("if the worker says 'seemed', probe further") fires on confident, well-evidenced answers — "he seemed happy, he was smiling and asked for more" triggers a redundant probe. Two consecutive probes on the same topic exhaust the exchange budget before the activity is covered.

**Prevention:** Define uncertainty detection as contextual: a hedge only signals uncertainty when the answer lacks a specific observable detail. Give a false-positive example directly in the prompt. Enforce the one-probe-per-topic limit — if the second answer is still vague, accept and advance.

### 3. Mechanical mirroring that erodes trust

"You mentioned [X] — can you tell me more about [X]?" is a recognisable template by the third exchange. Workers notice it and give briefer answers in later exchanges. The technique intended to surface depth actively suppresses it.

**Prevention:** Anchor in the specific content the worker shared, not their phrasing. Prohibit two consecutive AI turns beginning with "You mentioned". Include a positive example of content-anchored follow-up vs. a verbatim echo in the STYLE block.

### 4. The quiet shift regression — better prompts hurting the common case

The depth model adds overhead to routine shifts. A worker reporting "everything was fine" may now receive 2–3 probing questions the current prompt would not have asked — producing a longer conversation with no materially better note. The quiet shift is the majority case.

**Prevention:** Encode an explicit short-circuit condition: if the first response indicates a routine uneventful activity, permit direct advancement to stage 5. Test at least three quiet shift scenarios before deploying. If they run longer than the current prompt without producing better notes, tighten the short-circuit condition.

---

## Open Questions That Affect Scope

| Question | Impact | Recommended resolution |
|----------|--------|----------------------|
| How should `exchangeNumber` map to stage ranges? | Determines whether the stage proxy approach is viable or whether a `currentStage` parameter is genuinely needed | Default: exchanges 1–2 = stages 1–2, 3–4 = stages 3–4, 5–7 = stage 5. Add `currentStage` only if test conversations show the mapping breaks down in practice |
| Should the quiet-shift short-circuit be content-detected or worker-triggered? | Determines whether logic belongs in the prompt vs. the UI | Prompt-only for v1.1 — first-response content detection is sufficient for a demo; an explicit "nothing to report" button is a v2 UI concern |
| Does the report prompt need structural changes beyond `NODE_SYNTHESIS_NOTES` and the defensive omission rule? | Could expand scope if the existing TARP/DARE structure needs a full rewrite | Research says no — the existing prompt already handles observation/interpretation separation with "Worker's assessment:". The synthesis notes and defensive rule are additive, not replacements |
| How many test scenarios are required before the feature branch merges? | Planning and time budget | Minimum: quiet uneventful shift, one noteworthy event, one refusal, one health concern — for each of the three nodes (12 scripted conversations). Review generated notes, not just conversations |
| Does the five-stage model need to be visible to the worker? | UI scope creep risk | Internal only for v1.1 — the depth model is an interview technique, not a progress indicator. No UI changes required |

---

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| No new runtime packages needed | HIGH | Verified against actual `package.json` and `route.ts` |
| Five-stage depth model requires explicit state injection | HIGH | Supported by MI chatbot research and multi-stage conversation literature |
| Hedge-word detection must be contextual, not lexical | HIGH | Probing-based detection false positive rates well-documented (Yan et al. 2025) |
| Verbatim mirroring failure mode | HIGH | Documented in LLM conversational AI research (LLMentalist Effect, clinical AI chatbot evaluations) |
| Exchange-number as stage proxy — no new state machinery | MEDIUM | Logical inference from existing architecture; not directly validated against gpt-4o behaviour |
| Quiet-shift short-circuit effectiveness | MEDIUM | Inferred from "when better prompts hurt" research; specific condition wording requires iteration |
| Per-node instruction content (domain clinical detail) | MEDIUM | Based on NDIS standards and care documentation frameworks — not tested against real worker behaviour |

**Overall: MEDIUM-HIGH.** Structural prompt patterns are well-grounded in published research. Specific wording of stage rules, probe conditions, and short-circuit triggers requires empirical iteration against gpt-4o — cannot be fully specified upfront.

---

## Sources

- [Generation of Backward-Looking Complex Reflections for MI Chatbot — PMC11448290](https://pmc.ncbi.nlm.nih.gov/articles/PMC11448290/)
- [Evaluating an LLM-Powered Chatbot for Cognitive Restructuring — arXiv:2501.15599](https://arxiv.org/html/2501.15599v1)
- [When "Better" Prompts Hurt — Lam et al. 2025, arXiv:2601.22025](https://arxiv.org/html/2601.22025v1)
- [False Sense of Security: Probing-based Detection Fails — Yan et al. 2025, arXiv:2509.03888](https://arxiv.org/html/2509.03888)
- [Why Do Multi-Agent LLM Systems Fail — FutureAGI 2026](https://futureagi.substack.com/p/why-do-multi-agent-llm-systems-fail)
- [NDIS Practice Standards — NDIS Quality and Safeguards Commission](https://www.ndiscommission.gov.au/rules-and-standards/ndis-practice-standards)
- [How to Write Great NDIS Progress Notes — Brevity Care Software](https://www.brevity.com.au/blog/how-to-write-great-ndis-progress-notes-sometimes-called-care-notes-or-shift-notes/)
- [Reflective Interviewing: A Guide to Theory and Practice — Roulston 2010](https://methods.sagepub.com/book/mono/preview/reflective-interviewing.pdf)
- [Promptfoo on npm](https://www.npmjs.com/package/promptfoo)
- [Vercel AI SDK — Telemetry docs](https://ai-sdk.dev/docs/ai-sdk-core/telemetry)
