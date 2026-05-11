# Pitfalls Research
**Project:** PHP Agentic Care Notes — v1.1 Reflective Interviewing Redesign
**Researched:** 2026-05-11
**Scope:** Prompt engineering pitfalls specific to encoding a multi-stage reflective framework into short-response guided conversations for care documentation.
**Overall confidence:** HIGH for structural pitfalls (grounded in published prompt engineering and clinical AI research); MEDIUM for care-domain specifics (extrapolated from clinical AI scribe research; disability sector-specific studies are sparse).

---

## Summary

The v1.1 redesign introduces four interlocking prompt changes: per-node system prompts, a five-stage depth model, uncertainty signal detection, and context-aware follow-up using the worker's own words. Each change independently introduces a failure mode. Combined, they interact in ways the original single-prompt design avoided.

The core tension is this: a reflective depth model is a sequential, elaborative process. Short responses under 60 words are a compressive, terminative constraint. These are structurally opposed. Every pitfall in this section flows from that opposition or from the downstream effects of resolving it badly.

The most dangerous pitfall is not a crash — it is silent quality degradation: conversations that look fine but produce notes missing critical observations, or notes that mix observation and assessment language without marking the difference. In a demo this is invisible. In production it's a clinical risk.

---

## Brevity vs. Reflective Depth Tension

### Pitfall 1: Stage Collapse — The Model Skips Stages to Fit the Word Limit

**What goes wrong:** The five-stage depth model (what happened → what was noticed → what was done → what it means → what changes) is sequential. Each stage needs at least one exchange to establish before the next stage opens. Under a 60-word response cap with a 7-exchange hard ceiling, Claude will compress: if the worker provides a complete first-stage answer, Claude will attempt to advance two stages in a single question to avoid "wasting" exchanges. The result is questions like "Did you notice anything about how Marcus was feeling, and is there anything the next shift should know?" — which collapses stages 2 and 5 into a single turn. The conversation feels efficient but the note ends up shallow on the middle stages (noticing, doing) where clinical value is highest.

**Why it happens:** LLMs optimise for conversational coherence and task completion. A 60-word cap combined with a hard exchange limit creates implicit pressure to "wrap up". Without explicit stage gating, the model treats the depth framework as advisory, not mandatory.

**Consequences:** Notes lack the "what was noticed" and "what was done" layers. The generated note reads like a summary of what happened and what the next shift should know — exactly what a worker would write unaided. The core value proposition is lost.

**Warning signs:** In test conversations, the AI asks handover-oriented questions ("anything the next shift needs to know?") before exchange 4. Notes contain primarily factual narrative and closing flags with sparse behavioural observation.

**Prevention:**
- Name each stage explicitly in the system prompt and forbid advancement before a threshold is met: "Do not ask a stage-4 or stage-5 question until you have received at least one specific observable detail for stage 2."
- Use exchange number as a stage proxy: stages 1-2 belong to exchanges 1-3; stages 3-4 belong to exchanges 4-5; stage 5 belongs to exchanges 6-7. State this mapping explicitly.
- Test with the "cooperative but sparse" worker: a worker who gives short, factually complete answers but no depth. This is the failure case — the AI must probe deeper, not advance.

**Which phase:** v1.1 prompt redesign. Must be tested before deployment using scripted test conversations, not just exploratory prompting.

**Confidence:** HIGH — this is a documented failure mode of structured multi-stage prompts under token/length constraints. The "invisible trade-offs" finding from Lam et al. (2025) confirms that prompt changes improving one dimension routinely degrade others.

---

### Pitfall 2: The 60-Word Cap Produces Telegraphic Questions That Feel Interrogative

**What goes wrong:** Under 60 words with a single-question rule, Claude must be both warm and specific in very little space. Without explicit tone guidance tied to the brevity constraint, the model defaults to efficiency: short declarative questions ("What did Marcus eat?", "Any concerns?"). These feel more like a form than a conversation. For workers already filling out documentation they resent, this tone actively undermines engagement.

**Why it happens:** Brevity without tone instruction produces neutral-to-formal register. The existing system prompt has a STYLE block ("Warm, plain-spoken"), but reflective depth questions are inherently more probing than the original conversational questions — without counter-pressure, depth and warmth pull in opposite directions.

**Consequences:** Workers give minimum answers. Sparse answers trigger more follow-up questions. More questions feel more like work. Drop-off risk increases.

**Warning signs:** Questions feel like a checklist. "Yes/no" answers appear frequently in test conversations.

**Prevention:**
- Include a positive example of a warm, specific, brief question in the STYLE section: "Good: 'That sounds like a lot to manage — did Marcus need any extra support during it?' Not good: 'Did Marcus need assistance?'"
- Add an explicit instruction: "Even at 60 words, questions should feel collaborative, not interrogative. Lead with acknowledgement before probing."

**Which phase:** v1.1 prompt redesign. Low implementation cost — add to STYLE block.

**Confidence:** MEDIUM — grounded in reflective interviewing theory (Roulston 2010) and clinical AI note research showing worker/clinician satisfaction drops when AI feels like form-completion.

---

## Uncertainty Detection Pitfalls

### Pitfall 3: Hedge Word Detection Produces False Positives on Competent Answers

**What goes wrong:** Workers use hedge words ("I think", "seemed like", "probably") as a normal part of professional speech, not as signals of uncertainty. A worker saying "Marcus seemed to enjoy lunch — he ate everything and asked for more" is expressing a confident, well-evidenced assessment. If the system treats "seemed" as an uncertainty signal and probes further ("What made you think he was enjoying it?"), the worker experiences the question as either insulting (they just explained it) or confusing (what more do they want?).

**Why it happens:** Hedge words are a surface-level proxy for uncertainty. They correlate with uncertainty in academic writing but not in care worker speech, where hedging is professional convention. An instruction like "if the worker uses words like 'seemed', 'might', 'I think' — ask a follow-up probe" will fire on confident answers routinely.

**Consequences:** Over-probing. Workers give identical answers. AI asks the same question again. The exchange limit is consumed by redundant probing. Final exchange cap is hit earlier, cutting off genuine depth questions.

**Warning signs:** In test conversations, the AI asks "what made you think that?" immediately after a well-evidenced answer containing "seemed". The same question appears twice in the same conversation.

**Prevention:**
- Specify uncertainty signal detection as contextual, not lexical: "A hedge word only signals uncertainty if the worker's answer lacks a specific observable detail. 'He seemed happy — he was smiling and asked for more' is NOT uncertain. 'He seemed happy' with nothing else IS uncertain."
- Give the model explicit examples of false positive triggers: "Do not probe on 'seemed' if the worker has already provided a behavioural anchor for the claim."
- Avoid listing specific hedge words in the system prompt. A list invites mechanical matching. Describe the pattern instead: "A genuinely uncertain answer is one where the worker expresses a conclusion without describing what they observed that led to it."

**Which phase:** v1.1 prompt redesign. This pitfall directly shapes the uncertainty detection instruction in system-prompt.ts.

**Confidence:** HIGH — the false positive problem with lexical probe triggers is well-established in LLM uncertainty research (probing-based detection shows 40-80% false positive rates in open-world settings, per Yan et al. 2025).

---

### Pitfall 4: Over-Probing Consumes the Exchange Budget Before the Note Has Enough Material

**What goes wrong:** If uncertainty probing fires on exchanges 2 and 3, and the node depth model runs to 7 exchanges, the worker may spend 4 exchanges on a single observed moment (what happened, clarification, another clarification, what it means) — leaving only 3 exchanges to cover the rest of the activity. The note has deep detail on one moment and nothing on the others.

**Why it happens:** Uncertainty probing and depth progression are independent axes in the prompt. Without coordinating them — "if you have probed the same detail twice, advance regardless of whether the answer improved" — the model will probe indefinitely because it is still uncertain.

**Consequences:** Unbalanced notes: one over-documented moment and sparse coverage of the rest of the activity. The report prompt then generates a note that looks disproportionate.

**Warning signs:** In a 7-exchange test conversation, more than two consecutive AI questions focus on the same topic.

**Prevention:**
- Add a "probe limit" rule: "Never probe the same topic more than once. If the worker's second answer is still vague, accept it and advance."
- State this as a priority ordering: depth progression > uncertainty resolution. The conversation must cover the activity, not perfect any single data point.

**Which phase:** v1.1 prompt redesign.

**Confidence:** HIGH — exchange budget exhaustion through repeated probing is a structural consequence of combining probe-on-uncertainty with a hard exchange cap.

---

## Context-Aware Follow-Up Pitfalls

### Pitfall 5: Verbatim Mirroring Becomes Mechanical and Erodes Trust

**What goes wrong:** "Use the worker's exact words in follow-up questions" is a well-intentioned instruction that becomes uncanny when applied literally. If the worker says "He was a bit off today", and the AI responds "You mentioned Marcus was a bit off today — can you tell me more about that?", the echo reads as a technique, not a conversation. Workers notice it. After two or three exchanges it feels like the app is playing back their own words rather than understanding them. This erodes trust and reduces the depth of subsequent answers.

**Why it happens:** Verbatim mirroring is a therapeutic technique designed for trained humans who wrap the echo in natural prosody and appropriate silence. In text, without those cues, the structure is too visible. LLMs implementing it mechanically produce a predictable template: "You mentioned X — can you tell me more about X?" that becomes a recognisable (and annoying) pattern within a single node conversation.

**Consequences:** Workers give briefer answers in later exchanges. The technique intended to surface depth actively suppresses it.

**Warning signs:** In test conversations, every AI follow-up begins with "You mentioned..." The same phrase template appears more than once per node.

**Prevention:**
- Reframe the instruction from "use the worker's exact words" to "anchor your question in the specific detail the worker just shared — not in a generic follow-up." The distinction is: reference the content, not the phrasing.
- Examples: "Good: 'That's a noticeable change from his usual — what do you think was behind it?' Not good: 'You mentioned he was a bit off — can you tell me more about being a bit off?'"
- Add a constraint: "Never begin two consecutive responses with 'You mentioned'."

**Which phase:** v1.1 prompt redesign. Applies to opening-questions.ts and the follow-up instruction in system-prompt.ts.

**Confidence:** HIGH — the mechanical mirroring problem is documented in LLM conversational AI research. The "LLMentalist Effect" describes how visible templating erodes the illusion of engagement (Perrigo 2023). Clinical AI chatbot evaluations cite "excessive use of the same technique" as a top complaint from mental health professionals (arXiv:2501.15599).

---

### Pitfall 6: Setting and Antecedent Opening Questions Presuppose Context the Worker May Not Have

**What goes wrong:** The redesigned opening questions target "setting and antecedent" (Layer 1): where did this happen, what led up to it. This is sound for Personal Care and Meals (workers always know the setting). For Activities, the framing may presuppose that a structured activity occurred, when many shifts involve unstructured time, a refusal, or an unplanned event. An opening question like "What was Marcus working on in activities today?" is confusing if the shift involved nothing planned — it forces the worker to negate the premise before they can answer, adding friction at the worst moment (first question).

**Why it happens:** Opening questions optimised for a prototypical shift fail on atypical shifts. Disability support shifts have high variability: refusals, community outings, health events, days where the person slept most of the shift.

**Consequences:** First exchange is spent on premise correction ("Actually, there weren't any activities — Marcus refused to engage"). This is wasted exchange capacity and sets a friction-first tone.

**Warning signs:** In test scenarios with atypical shifts, the first worker response is a negation or correction of the opening question's premise.

**Prevention:**
- For Activities specifically, use a neutral open framing: "How did Marcus spend his time during activities?" rather than any presupposing frame.
- For Personal Care and Meals, antecedent framing is safe (these activities reliably occur) but keep it open enough that refusals or partial engagement are natural answers: "How did personal care go?" not "What did Marcus need help with during personal care?"
- Test opening questions with refusal and non-event scenarios, not just completed-activity scenarios.

**Which phase:** v1.1 opening-questions.ts redesign.

**Confidence:** MEDIUM — grounded in reflective interviewing theory on non-presupposing question design (Roulston 2010) and clinical AI research showing AI tools fail with atypical presentations while performing well on routine visits.

---

## Production Prompt Regression Risks

### Pitfall 7: The New Prompt Degrades Quiet Shift Conversations While Improving Complex Ones

**What goes wrong:** The existing system prompt handles both quiet shifts (2-3 exchanges) and complex shifts (up to 7 exchanges) with one mechanism: depth adaptation. The five-stage framework adds structure that benefits complex shifts enormously but adds overhead to quiet shifts. A worker reporting "everything was fine, Marcus ate his lunch, no issues" may now receive 2-3 probing questions about stages 2-4 ("what did you notice about how he ate?", "what did you do to support him?") when the previous prompt would have wrapped up in 1-2 exchanges. The note quality improves for complex events; quiet shift conversations get longer without producing materially better notes.

**Why it happens:** A structured depth model optimises for completeness. Quiet shifts have little to be complete about. The framework doesn't know when to stop probing.

**Consequences:** Worker time-on-task increases for routine shifts. This is the most common shift type. The core value proposition ("a few minutes of natural conversation") is undermined for the majority of use cases.

**Warning signs:** Quiet shift test scenarios run 4-5 exchanges on the new prompt versus 2-3 on the old one, with no materially different note output.

**Prevention:**
- Add explicit "quiet shift short-circuit" rules: "If the worker's first response indicates a routine, uneventful activity (all food eaten, no incidents, no refusals, positive mood), you may proceed to stage 5 directly and complete in 2-3 exchanges."
- Test the new prompts on at least three quiet shift scenarios before deployment. If they produce longer conversations without better notes, tighten the short-circuit condition.

**Which phase:** v1.1 — the quiet shift regression is the most likely invisible failure in this redesign. Must be part of the pre-merge test matrix.

**Confidence:** HIGH — the "when better prompts hurt" research (Lam et al. 2025) confirms that structured prompts improving complex cases routinely degrade simple cases. This is the exact trade-off pattern described.

---

### Pitfall 8: Per-Node Prompt Changes Cannot Be Tested Against Each Other in Isolation

**What goes wrong:** Because the final generated note synthesises transcripts from all three nodes, a regression in any single node's prompt is only fully visible in the generated note, not in that node's conversation alone. A change to the Personal Care prompt that causes stage collapse (Pitfall 1) may not be obvious in the Personal Care conversation — the questions look fine. But the note synthesiser receives a shallow Personal Care transcript and produces a note where Personal Care is a thin paragraph compared to Meals and Activities.

**Why it happens:** Each node is tested individually. The integration failure (unbalanced transcripts → unbalanced note) only surfaces when all nodes are run in sequence with the same test persona.

**Consequences:** Pre-deployment testing passes at the node level but fails at the note level. The regression is invisible until a full end-to-end test is run.

**Warning signs:** Individual node conversations look correct in isolation but the generated note is unbalanced in length or detail across sections.

**Prevention:**
- Always test prompt changes with a full end-to-end run: all three nodes, same persona, same scenario. Do not stop at per-node conversation review.
- Maintain a "golden conversation" for each node — a scripted worker input sequence that should reliably produce a transcript with all five depth stages represented. Run these before any prompt change merges.
- The note output is the ground truth, not the conversation. Review notes, not just exchanges.

**Which phase:** v1.1 — applies to all three per-node prompt files and the report prompt.

**Confidence:** HIGH — the multi-agent inconsistency literature confirms that per-component testing misses integration failures, particularly when downstream synthesis depends on heterogeneous upstream outputs.

---

### Pitfall 9: The Report Prompt Inherits Observation/Assessment Confusion from Node Transcripts

**What goes wrong:** The redesigned report prompt separates observations from assessments (schema's `is_interpretation` field) and prefixes worker assessments with "Worker's assessment:". This depends entirely on the node conversations having already separated them. If the node prompts allow the AI to ask interpretation-before-observation questions (stage 4 before stage 2), the transcript will contain worker statements like "I think he was anxious" without a preceding observable anchor. The report synthesiser then has no observable to attach to — it either invents one (hallucination) or elevates the interpretation to a bare assertion in the note.

**Why it happens:** The observation/assessment separation in the report prompt assumes the input transcripts are clean. They will not be clean if the depth model was skipped or collapsed during the conversation phase.

**Consequences:** Notes contain clinical interpretations ("Marcus appeared anxious") as bare facts, not marked as worker assessments. This is exactly the failure mode the design is trying to prevent (Pitfall 12 in the original PITFALLS.md).

**Warning signs:** Generated notes contain interpretation-first sentences without behavioural anchors, even when the report prompt explicitly requires "Worker's assessment:" prefixing.

**Prevention:**
- The report prompt should be defensively written: "If no observable detail precedes a worker's interpretive statement in the transcript, do not include the interpretation in the note. Flag it as: [Worker's assessment without observable basis — omitted]."
- This makes the failure visible rather than silently hallucinating supporting evidence.
- Observation/assessment separation quality in the note is a direct measure of the node prompt quality. Use it as a feedback signal when testing node prompts.

**Which phase:** v1.1 report-prompt.ts redesign. The defensive note applies to the synthesiser; the root fix belongs to the node prompts.

**Confidence:** HIGH — the observation/interpretation conflation is documented in both the existing codebase (Pitfall 12) and clinical AI research, where AI notes "capture actions but omit the why" or inversely state conclusions without grounding them in observed behaviour.

---

## Per-Node Divergence Risks

### Pitfall 10: Per-Node Prompts Develop Inconsistent Depth Calibration Over Time

**What goes wrong:** The three node prompts start at the same depth model specification. Over time, one gets tuned more aggressively than the others — perhaps Personal Care conversations test poorly and get extra probe instructions added, while Meals and Activities are left as-is. The result is that Personal Care conversations become more thorough but longer, while Meals conversations are faster but shallower. The generated note is visibly unbalanced. More insidiously, if this divergence is not tracked, future prompt revisions will start from inconsistent baselines.

**Why it happens:** Per-node prompts are changed independently in response to node-specific test feedback. Without a shared specification file that all three prompts implement, divergence is structurally inevitable.

**Consequences:** Unbalanced notes. The worker's experience differs across nodes (one feels more interrogative than the others). Investors or users notice the inconsistency.

**Prevention:**
- Maintain a single source of truth for shared prompt rules (brevity cap, one question per turn, depth model stages, uncertainty probe rules) as a separate constant that each per-node prompt imports or includes. Never duplicate shared rules across files.
- When any shared rule changes, update the single source — not each file individually.
- In this codebase, this means the five-stage depth model and the uncertainty probe logic belong in a shared section of system-prompt.ts (the existing `buildSystemPrompt` function), with only node-specific content (which schema fields each node targets, node-specific antecedent framing) in per-node configuration.

**Which phase:** v1.1 architecture. The shared-rules-single-source structure should be established before writing any per-node prompts.

**Confidence:** HIGH — multi-agent systems literature identifies "vague role definitions and missing shared specifications" as the primary cause of inter-agent inconsistency (FutureAGI 2026).

---

### Pitfall 11: Conversation Tone Diverges Across Nodes, Making the App Feel Inconsistent

**What goes wrong:** Personal Care conversations involve intimate physical care — the tone must be especially warm and non-clinical. Activities conversations are often lighter in content. If node-specific tone guidance is added to each prompt independently to address these differences, the overall conversational register may diverge enough that switching between nodes feels like switching apps. A worker who has an emotionally attuned conversation in Personal Care and then gets a brief, matter-of-fact conversation in Meals will notice.

**Why it happens:** Tone is harder to specify than structure, so it gets adjusted empirically per node. Small adjustments compound.

**Prevention:**
- Define a single tone specification at the shared level: "Warm, plain-spoken, respectful of the worker's expertise." Apply it uniformly.
- Node-specific adjustments should only address content scope (which schema fields matter), not tone.
- When testing, read all three nodes' test conversations back-to-back as a worker would experience them. If the register shift is noticeable, it needs reconciling.

**Which phase:** v1.1 — a review step, not a coding step. Add to the testing checklist.

**Confidence:** MEDIUM — extrapolated from clinical AI documentation research finding that role- and setting-specific AI training is needed but must be anchored in a consistent institutional voice.

---

## Prevention Strategies

### Strategy 1: Establish a Test Matrix Before Writing Any New Prompts

Write the test matrix first. Four scenarios minimum: quiet uneventful shift, one noteworthy event, one refusal, one health concern. For each scenario, define the expected note output before testing. Test against the expected output, not against "does it seem good?"

The five-stage depth model should be verifiable: you should be able to read a transcript and confirm each stage was reached. If you cannot, the prompt failed.

### Strategy 2: Treat the Generated Note as the Test Oracle, Not the Conversation

Individual node conversations can look fine while producing notes that fail the quality goal. Always test the full pipeline: all three nodes with scripted inputs → full note generation → human review of the note against the quality criteria (observation before interpretation, "Worker's assessment:" only on interpretive claims, balanced coverage across nodes).

### Strategy 3: Encode Shared Rules Once, Per-Node Rules Separately

Structure system-prompt.ts as:
- Shared section: brevity cap, one question per turn, depth model stage definitions, uncertainty probe rules, tone specification
- Per-node section: which schema fields this node targets, node-specific antecedent framing, any node-specific completion criteria

Never duplicate shared rules in per-node configuration. When shared rules change, they change everywhere simultaneously.

### Strategy 4: Version System Prompts Like Code

Before deploying any prompt change:
1. Record the current prompt version and its test results
2. Run the full test matrix on the new prompt
3. Diff the note output from the new prompt against the old prompt for each test scenario
4. If any scenario regresses (note quality decreases), the change does not ship

This is not a CI pipeline (the app is too small for that), but the manual discipline is the same: no prompt deploys without before/after comparison.

### Strategy 5: Use Claude's Verbosity Tendencies as a Calibration Signal

Claude Sonnet 4.6 tends toward completeness when given structured frameworks. If test conversations are longer than expected without producing better notes, the framework is too prescriptive. Dial back: remove stage names from the system prompt and describe the progression behaviourally instead ("start with what happened before asking what it meant"), which is harder to over-apply mechanically.

### Strategy 6: For Production Changes — Swap Prompts on a Feature Branch, Not Main

The existing v1.0 prompts are in production on Vercel. The v1.1 prompts should be developed and tested on a feature branch. The feature branch Vercel preview deployment (triggered automatically by the Vercel GitHub integration) provides a live test URL that can be used for end-to-end testing without touching the production deployment. Merge only when the full test matrix passes.

---

## Phase-Specific Warning Summary

| Phase Topic | Likely Pitfall | Mitigation |
|---|---|---|
| Five-stage depth model | Stage collapse under brevity cap (Pitfall 1) | Explicit stage gating rules in prompt |
| Five-stage depth model | Quiet shift over-probing regression (Pitfall 7) | Quiet shift short-circuit condition |
| Uncertainty detection | Hedge word false positives (Pitfall 3) | Contextual not lexical detection |
| Uncertainty detection | Exchange budget exhaustion (Pitfall 4) | One probe per topic rule |
| Context-aware follow-up | Mechanical mirroring (Pitfall 5) | Reference content not phrasing |
| Opening questions | Presupposition failure on atypical shifts (Pitfall 6) | Open neutral framing for Activities |
| Report prompt redesign | Observation/assessment conflation (Pitfall 9) | Defensive omission, not hallucination |
| Per-node prompts | Integration regression invisible in isolation (Pitfall 8) | Full end-to-end test before merge |
| Per-node prompts | Depth calibration divergence over time (Pitfall 10) | Single shared-rules source |
| Production deployment | "Better" prompts degrading simple cases (Pitfall 7) | Quiet shift scenario in test matrix |

---

## Sources

- [When "Better" Prompts Hurt: Evaluation-Driven Iteration for LLM Applications — Lam et al. 2025 (arXiv:2601.22025)](https://arxiv.org/html/2601.22025v1)
- [Prompt Regression Testing: Preventing Quality Decay — Statsig Perspectives](https://www.statsig.com/perspectives/slug-prompt-regression-testing)
- [Clinicians' Rationale for Editing Ambient AI-Drafted Clinical Notes — medRxiv 2026](https://medrxiv.org/content/10.64898/2026.02.20.26346729v1.full)
- [Assessing the Quality of AI-Generated Clinical Notes — Frontiers in AI 2025](https://www.frontiersin.org/journals/artificial-intelligence/articles/10.3389/frai.2025.1691499/full)
- [False Sense of Security: Why Probing-based Malicious Input Detection Fails to Generalise — Yan et al. 2025 (arXiv:2509.03888)](https://arxiv.org/html/2509.03888)
- [Evaluating an LLM-Powered Chatbot for Cognitive Restructuring — arXiv:2501.15599](https://arxiv.org/html/2501.15599v1)
- [Why Do Multi-Agent LLM Systems Fail — FutureAGI 2026](https://futureagi.substack.com/p/why-do-multi-agent-llm-systems-fail)
- [AI Mirroring: Reclaiming Linguistic Agency in LLM Interactions — The Slow AI](https://theslowai.substack.com/p/ai-mirroring-linguistic-agency)
- [Documentation Excellence in the ED: Balancing AI-Generated Notes with Whole-Patient Thinking — Ventra Health](https://ventrahealth.com/blog/documentation-excellence-in-the-ed-balancing-ai-generated-notes-with-whole-patient-thinking/)
- [Reflective Interviewing: A Guide to Theory and Practice — Roulston 2010 (Sage Research Methods)](https://methods.sagepub.com/book/mono/preview/reflective-interviewing.pdf)
- [Testing LLM Prompts in Production Pipelines — DEV Community](https://dev.to/stuartp/testing-llm-prompts-in-production-pipelines-a-practical-approach-349b)
