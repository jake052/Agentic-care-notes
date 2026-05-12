---
phase: 06-per-node-conversation-model
verified: 2026-05-12T00:00:00Z
status: passed
score: 9/9
overrides_applied: 0
human_verification:
  - test: "Run a Personal Care conversation and confirm the AI asks about what help was given and what choices were offered — not a generic opener"
    expected: "AI opens with the D-13 'Walk me through' question; follow-up questions reference level_of_support, choices_offered, communication_observed fields from the schema — not generic 'how did it go?' probes"
    why_human: "CONV-07: AI follow-up question quality (context-aware vs scripted) cannot be verified by static analysis — requires a live session with the LLM"
  - test: "In a Meals conversation, respond with 'she seemed a bit off her food' and confirm AI echoes the hedge word before advancing"
    expected: "AI echoes 'seemed' or 'a bit', asks worker to expand once, does NOT advance to next stage before receiving the elaboration"
    why_human: "CONV-06: hedge-echo-expand is a prompt instruction — whether the LLM honours it in practice requires a live test"
  - test: "Run an Activities conversation and confirm setting and antecedent appear in AI follow-ups"
    expected: "AI asks where they were based and what they were doing; subsequent questions reference the worker's specific words (e.g., echoes the activity name back)"
    why_human: "CONV-07: context-awareness of follow-up questions is a live LLM behavior"
  - test: "Run exchanges 1-2, then 3-4, then 5, then 6, then 7 in any node and observe AI question framing shift"
    expected: "Exchanges 1-2 are factual/observational; exchanges 5-6 move to worker action and interpretation; exchange 7 is handover-focused — observation precedes interpretation throughout"
    why_human: "CONV-04/CONV-05: five-stage arc progression and observation-before-interpretation ordering are LLM runtime behaviors — the prompt instructs it, but compliance requires live verification"
---

# Phase 6: Per-Node Conversation Model — Verification Report

**Phase Goal:** Replace the single generic system prompt with three schema-aware per-node system prompts that guide workers through the PHP five-stage depth model. Update opening questions to the locked D-13 strings.
**Verified:** 2026-05-12T00:00:00Z
**Status:** human_needed
**Re-verification:** No — initial verification

## Goal Achievement

All 9 must-have truths pass static code verification. The phase goal is structurally achieved — the code is correctly implemented. Human verification is required to confirm LLM runtime compliance with CONV-04, CONV-05, CONV-06, and CONV-07 (behavioral requirements that cannot be confirmed by grep or TypeScript compilation).

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Personal Care conversation probes level_of_support, choices_offered, communication_observed, and what_helped | VERIFIED | All four field names present verbatim in NODE_INSTRUCTIONS['personal-care'] (lines 50-54 of lib/system-prompt.ts) |
| 2 | Meals conversation treats dietary flags and health signals as a PRIORITY OVERRIDE, pausing the stage arc | VERIFIED | "PRIORITY OVERRIDE" text present in NODE_INSTRUCTIONS['meals'] (line 61); dietary_flags, food_choices, eating_support, appetite all present |
| 3 | Activities conversation follows narrative across activities_and_hobbies, community_access, and what_matters without fixed order | VERIFIED | All three schema field names present; "Follow the worker's narrative — depth follows what comes up, not a fixed order" instruction present (line 65) |
| 4 | Every conversation passes through all 5 named stages via the CURRENT STAGE header | VERIFIED | `CURRENT STAGE: ${stageLabel}` injected at line 93; all five stage names appear 26 times across the file; getStageLabel() maps exchanges 1-7 correctly |
| 5 | Factual observation questions appear before interpretive questions | VERIFIED | Rule 4: "Ask what happened (observation) BEFORE asking what the worker thinks it means (interpretation)" (line 119); Stage 1 defined as "Observation only" (line 101) |
| 6 | Hedge language triggers echo-and-expand probe once before advancing | VERIFIED | UNCERTAINTY PROBING section lists 'seemed', 'not sure', 'a bit', 'usually', 'different than usual', 'I think', 'concerned'; "echo the specific hedge word or phrase" instruction present (line 112) |
| 7 | Each opening question names the sub-domain and antecedent in a Walk me through pattern and differs meaningfully | VERIFIED | All 3 D-13 strings present verbatim; Walk me through count = 3 (exactly); each question differs in sub-domain reference and antecedent phrase |
| 8 | buildSystemPrompt function signature is unchanged — call site in route.ts compiles without modification | VERIFIED | Signature `export function buildSystemPrompt({ personName, nodeId, exchangeNumber, maxExchanges }: SystemPromptInput): string` unchanged; call site in route.ts is identical to plan spec; `npx tsc --noEmit` exits 0 with no output |
| 9 | NODE_LABELS is not redeclared in system-prompt.ts — imported from lib/types.ts | VERIFIED | `grep "export const NODE_LABELS" lib/system-prompt.ts` = 0 matches; `import { NODE_LABELS } from '@/lib/types'` present at line 20 |

**Score:** 9/9 truths verified (static analysis)

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `lib/system-prompt.ts` | Per-node system prompt builder with five-stage arc and hedge detection | VERIFIED | 128 lines; contains CURRENT STAGE:, all five stage names, per-node NODE_INSTRUCTIONS, UNCERTAINTY PROBING section, {name}→safeName replacement at build time |
| `lib/opening-questions.ts` | Locked D-13 opening question strings with {name} interpolation | VERIFIED | 22 lines; all 3 D-13 Walk me through strings present verbatim; getOpeningQuestion function signature unchanged |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `lib/system-prompt.ts` | `lib/types.ts` | `import { NODE_LABELS } from '@/lib/types'` | WIRED | Import at line 20; NODE_LABELS used at line 83 in buildSystemPrompt |
| `app/api/chat/route.ts` | `lib/system-prompt.ts` | `buildSystemPrompt({ personName, nodeId, exchangeNumber: effectiveExchange, maxExchanges: MAX_EXCHANGES_PER_NODE })` | WIRED | Import at line 23; call at lines 83-88; signature matches plan spec exactly |

### Data-Flow Trace (Level 4)

Not applicable. Both modified files are prompt-string builders (lib/system-prompt.ts) and a string template record (lib/opening-questions.ts) — they produce strings, not dynamic data rendered from a store or API. The data flow is: route.ts receives request params → passes to buildSystemPrompt → string fed to streamText as system prompt. No empty/disconnected data paths.

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| NODE_LABELS no re-declaration | `grep -v '^//' lib/system-prompt.ts \| grep "export const NODE_LABELS" \| wc -l` | 0 | PASS |
| NODE_LABELS imported from types | `grep "import.*NODE_LABELS.*from.*lib/types" lib/system-prompt.ts` | match at line 20 | PASS |
| CURRENT STAGE injection | `grep "CURRENT STAGE:" lib/system-prompt.ts` | match at line 93 | PASS |
| All five stage names present | `grep -c "What Happened\|What Did You Notice\|What Did You Do\|What Does That Tell Us\|What Should Change" lib/system-prompt.ts` | 26 | PASS |
| Hedge trigger words | `grep "'seemed'" lib/system-prompt.ts` | match | PASS |
| Echo-expand instruction | `grep "echo the specific hedge" lib/system-prompt.ts` | match at line 112 | PASS |
| level_of_support field | `grep "level_of_support" lib/system-prompt.ts` | match at line 50 | PASS |
| dietary_flags + PRIORITY OVERRIDE | `grep "dietary_flags" && grep "PRIORITY OVERRIDE" lib/system-prompt.ts` | both match | PASS |
| community_access field | `grep "community_access" lib/system-prompt.ts` | match at lines 65, 66 | PASS |
| Walk me through count = 3 | `grep -c "Walk me through" lib/opening-questions.ts` | 3 | PASS |
| D-13 personal-care string | verbatim grep | match | PASS |
| D-13 meals string | verbatim grep | match | PASS |
| D-13 activities string | verbatim grep | match | PASS |
| Old generic strings gone | `grep "How did {name}'s personal care go" lib/opening-questions.ts` | 0 matches | PASS |
| TypeScript compile | `npx tsc --noEmit` | exits 0, no output | PASS |
| route.ts unchanged | `grep -A5 "buildSystemPrompt" app/api/chat/route.ts` | identical to plan spec | PASS |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|----------|
| CONV-01 | 06-01 | Personal Care node dedicated system prompt with schema fields | SATISFIED | NODE_INSTRUCTIONS['personal-care'] contains level_of_support, choices_offered, communication_observed, what_helped |
| CONV-02 | 06-01 | Meals node dedicated system prompt with dietary schema fields | SATISFIED | NODE_INSTRUCTIONS['meals'] contains food_choices, eating_support, appetite, dietary_flags; references health_and_safety.dietary_requirements |
| CONV-03 | 06-01 | Activities node dedicated system prompt with three schema domains | SATISFIED | NODE_INSTRUCTIONS['activities'] references activities_and_hobbies, community_access, what_matters; narrative-first instruction present |
| CONV-04 | 06-01 | Five-stage depth model structures each conversation | SATISFIED | All five stages defined; CURRENT STAGE header injected per exchange; getStageLabel maps 1-7 correctly |
| CONV-05 | 06-01 | AI separates observation phase from interpretation phase | SATISFIED | Rule 4 ("observation BEFORE interpretation"); Stage 1 = "Observation only"; Stage 4 = "interpretation, professional judgment" |
| CONV-06 | 06-01 | Hedge language triggers probing not stage advance | SATISFIED (needs human) | UNCERTAINTY PROBING section with all hedge words listed and echo-expand instruction; runtime compliance needs human test |
| CONV-07 | 06-01 | AI follow-up references specific worker words (context-aware) | NEEDS HUMAN | Full conversation history passed via convertToModelMessages; hedge echo-back instruction present; but context-awareness of each follow-up is LLM runtime behavior |
| CONV-08 | 06-01 | Opening question orients to setting and antecedent | SATISFIED | All three D-13 strings capture setting ("where were they based") and antecedent ("how were they when you started"); none are generic "how did it go?" |

**Orphaned requirements check:** CONV-01 through CONV-08 are all declared in the 06-01-PLAN.md `requirements:` frontmatter and all are mapped to Phase 6 in REQUIREMENTS.md traceability table. No orphaned requirements detected.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| lib/opening-questions.ts | 5 | Comment references "{name} placeholder" | Info | Not a stub — the word "placeholder" appears in a doc comment about the interpolation pattern, not in implementation code. Non-issue. |
| lib/system-prompt.ts | 44 | Comment references "{name} as a placeholder" | Info | Same as above — doc comment only. Implementation correctly replaces via `.replace(/{name}/g, safeName)` at line 86. |

No blockers. No stubs. No TODO/FIXME/HACK markers. No hardcoded empty arrays or objects. No return null patterns.

### Human Verification Required

#### 1. CONV-07: Context-Aware Follow-Up Questions

**Test:** Run any node conversation. After the worker gives a specific answer ("Sarah was a bit upset this morning — she didn't want to get dressed"), observe the AI's next question.
**Expected:** AI references specific words from the worker's answer (echoes "a bit" or "upset" or "get dressed") rather than producing a generic follow-up. The AI does not ask a scripted schema-field question that ignores what the worker just said.
**Why human:** This is a live LLM generation behavior. The system prompt instructs hedge-echo-back, and the full conversation history is passed to the model, but whether the model dynamically references specific worker words in general follow-ups cannot be verified from static code.

#### 2. CONV-06: Hedge Detection in Practice

**Test:** In a Meals conversation, enter: "She seemed a bit off her food today." Observe the AI's response.
**Expected:** AI echoes "seemed" or "a bit" back to the worker and asks them to expand — it does NOT move to asking about food choices, eating support, or any Stage 2 question until the hedge thread is resolved.
**Why human:** UNCERTAINTY PROBING is a prompt instruction to the LLM. Compliance is a runtime behavior.

#### 3. CONV-04/CONV-05: Five-Stage Arc Progression and Observation-Before-Interpretation

**Test:** Run a full 7-exchange node conversation. Review whether exchanges 1-2 are factual (what happened), exchanges 3-4 shift to observation (what did you notice), and exchanges 5-6 shift to interpretation (what does that tell us).
**Expected:** AI questions follow the stage arc; interpretation questions (Stage 4) do not appear in exchanges 1-2; factual questions do not persist past exchange 4.
**Why human:** Stage arc compliance depends on CURRENT STAGE injection being correctly acted upon by the LLM — this is a runtime compliance check, not a code check.

### Gaps Summary

No gaps. All 9 must-haves pass static verification. The code is correctly implemented and TypeScript-clean.

The human verification items above are behavioral compliance checks against LLM runtime behavior — they are not code deficiencies. The implementation provides the correct inputs (full history, CURRENT STAGE injection, hedge word list, echo-expand instruction) for the model to comply. Whether it does so in practice is the remaining open question.

---

_Verified: 2026-05-12T00:00:00Z_
_Verifier: Claude (gsd-verifier)_
