# Phase 6: Per-Node Conversation Model - Context

**Gathered:** 2026-05-11
**Status:** Ready for planning

<domain>
## Phase Boundary

Replace the current single generic system prompt with three schema-aware, per-node system prompts (Personal Care, Meals, Activities) that guide workers through the PHP five-stage depth model — with dynamic stage injection, uncertainty probing, and new opening questions that orient to setting and antecedent.

Only `lib/system-prompt.ts`, `lib/opening-questions.ts`, and (if needed for per-node report targeting) `lib/report-prompt.ts` change. No UI changes. No new screens. No API route changes. The `buildSystemPrompt()` call site in `route.ts` is unchanged.

</domain>

<decisions>
## Implementation Decisions

### Stage Framing
- **D-01:** System prompt communicates the full five-stage arc with dynamic stage injection — describe all 5 stages (what happened → what did you notice → what did you do → what does that tell us → what should change), then inject the current stage with a named label. Example: `CURRENT STAGE: Stage 2 — What Did You Notice?`
- **D-02:** Stage progression is invisible to the worker — no stage labels in AI messages, internal only.
- **D-03:** `exchangeNumber` is the stage proxy (no new state machinery needed). Default mapping: exchanges 1–2 = Stage 1, 3–4 = Stage 2, 5 = Stage 3, 6 = Stage 4, 7 = Stage 5. This should be validated against gpt-4o behaviour during execution.
- **D-04:** Always cover all 5 stages even on a quiet shift — there is always information worth capturing; follow and trust the process every time.

### Domain Depth per Node
- **D-05:** Node-specific instructions name schema field domains and what they target — e.g., "Personal Care: probe `level_of_support` (what help was given), `choices_offered` (decisions the worker offered), `what_helped` (what made it work)."
- **D-06:** Schema field targets are stage-integrated — each stage description tells the AI which schema fields to probe at that stage (not a separate list).
- **D-07:** Activities node covers all three schema domains (`activities_and_hobbies`, `community_access`, `what_matters`) weighted by what comes up — depth follows the worker's narrative, not a fixed order.
- **D-08:** Meals health/safety signals are a priority override — if the worker mentions a dietary flag, refusal, or health signal, the AI pauses the stage arc and probes the health/safety thread fully before continuing.

### Uncertainty Probe Trigger
- **D-09:** Hedge detection is instructed via principle + trigger word examples. Principle: "when the worker uses uncertain, hedging, or qualified language." Example trigger words: 'seemed', 'not sure', 'a bit', 'usually', 'different than usual', 'I think', 'concerned'.
- **D-10:** Probe form is echo + expand — AI echoes the specific hedge word/phrase and asks the worker to expand, mirroring their own language back to them.
- **D-11:** Probe limit is one clear chance: AI briefly explains why it's asking (adapted to the specific hedge — not a generic disclaimer), gives the worker one clear chance to elaborate, then moves on gracefully with no animosity if no more detail comes.

### Opening Question Redesign
- **D-12:** Each opening question names the sub-domain (specific care territory) and pulls in the antecedent (what the worker started with or what set the tone) in a single "Walk me through..." prompt.
- **D-13:** Locked draft questions:
  - **Personal Care:** `"Walk me through {name}'s personal care — what did you help with and how were they when you started?"`
  - **Meals:** `"Walk me through mealtimes with {name} — what did they have, and how were they with eating?"`
  - **Activities:** `"Walk me through what {name} got up to today — what were they doing and where were they based?"`
- **D-14:** The `{name}` placeholder interpolation pattern from the existing `OPENING_QUESTION_TEMPLATES` record is preserved — only the question strings change.

### Claude's Discretion
- The exact wording of each stage label in the injected `CURRENT STAGE:` header (as long as it includes the stage number and a named description matching the five-stage arc).
- The boundary between stage 3 and stage 4 when conversations run long — AI should use judgment to consolidate if needed before hitting the exchange cap.
- Whether `lib/report-prompt.ts` needs a corresponding change in Phase 6 or can wait for Phase 7 — planner should check and decide.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Phase scope and requirements
- `.planning/ROADMAP.md` §Phase 6 — goal, success criteria, and phase boundary
- `.planning/REQUIREMENTS.md` §CONV-01 through CONV-08 — all eight conversation-quality requirements for this phase

### Architectural decisions
- `.planning/STATE.md` §Accumulated Context → Decisions — v1.1 architectural decisions: `exchangeNumber` as implicit stage proxy, `NODE_LABELS` deduplication, `buildSystemPrompt` call site unchanged

### Files to modify
- `lib/system-prompt.ts` — current single generic prompt; must become per-node with stage injection
- `lib/opening-questions.ts` — current generic opening questions; must be replaced with D-13 locked drafts
- `lib/types.ts` — `NodeId` union type; read before touching either file above

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `OPENING_QUESTION_TEMPLATES: Record<NodeId, string>` with `{name}` interpolation — same data structure, just new string values (D-14)
- `buildSystemPrompt({ personName, nodeId, exchangeNumber, maxExchanges })` — all four parameters are already available; `nodeId` enables the per-node dispatch and `exchangeNumber` enables the stage proxy (D-03)
- `NODE_LABELS: Record<NodeId, string>` in `lib/system-prompt.ts` — used for the `CURRENT ACTIVITY:` header; should be imported from `lib/types.ts` to avoid duplication (STATE.md architectural decision)

### Established Patterns
- System prompt is built as a joined string array — new per-node sections slot in between existing RULES items
- Stage injection: insert a `CURRENT STAGE:` block after `CURRENT ACTIVITY:` using `exchangeNumber` range switch/if-else
- The `buildSystemPrompt` function signature is unchanged — the call site in `route.ts` must not be modified

### Integration Points
- `app/api/chat/route.ts` calls `buildSystemPrompt(...)` — read this file to confirm the signature before changing `lib/system-prompt.ts`

</code_context>

<specifics>
## Specific Ideas

- Stage labels format: `CURRENT STAGE: Stage N — [Stage Name]` (e.g., "Stage 2 — What Did You Notice?")
- Hedge transparency example: if worker says "seemed okay", AI says something like "You said 'seemed' — is there anything specific that made you unsure?" (adapted, not generic)
- The five stage names: (1) What Happened, (2) What Did You Notice, (3) What Did You Do, (4) What Does That Tell Us, (5) What Should Change

</specifics>

<deferred>
## Deferred Ideas

- Quiet-shift "nothing to report" explicit worker button — deferred to v2 (no UI changes in v1.1)
- Visible five-stage progress indicator for the worker — deferred to v2
- Per-node report prompt changes (REPT-01, REPT-02, REPT-03) — Phase 7 scope

</deferred>

---

*Phase: 06-per-node-conversation-model*
*Context gathered: 2026-05-11*
