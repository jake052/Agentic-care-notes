# Features Research

**Project:** PHP — Agentic Care Notes
**Domain:** AI-guided care documentation, mobile-first, investor demo
**Researched:** 2026-05-11 (v1.1 update — reflective interviewing system prompts)
**Overall confidence:** HIGH (NDIS standards, MI chatbot research), MEDIUM (prompt pattern translation)

---

## v1.1 Milestone: Reflective Interviewing System Prompts

This section documents research into best practices for encoding a multi-stage reflective interviewing model into LLM system prompts for care/social work contexts.

---

## Summary

Four research findings dominate this domain:

1. **Stage-gating works best as explicit prompt rules, not implicit conversation flow.** The LLM will not naturally progress through reflective stages — it needs to be told what the current stage is, what triggers advancement, and what blocks it. Academic MI chatbot research confirms this: systems that relied on implicit progression failed; systems with explicit stage logic (even if injected dynamically) performed reliably.

2. **Uncertainty signal detection requires a named hedge-word list and an explicit do-not-advance rule.** LLMs struggle with hedging language by default — a 2024 paper on cognitive restructuring chatbots found that "maybe" was interpreted as agreement rather than hesitation. The fix is to enumerate hedge words in the prompt and specify the consequence: "If the worker uses any of these words, ask one focused clarifying question before advancing."

3. **Verbatim word-mirroring is a proven MI technique and prompts can enforce it.** The backward-looking complex reflection (BLCR) research established that the most effective prompt constraint was "must incorporate terms from the client's latest statement." This translates directly: instruct the model to quote a specific word or phrase the worker just used in its next question.

4. **Observation vs. interpretation separation maps cleanly to two distinct question types.** SOAP/DAP documentation frameworks and social work best practice both use the same split: factual observation (what happened, what was seen) versus clinical assessment (what it means). This is an established documentation standard, not a novel AI concept. The prompt needs to name the two types and sequence them.

---

## Reflective framework encoding

### The PHP five-stage model as a prompt state machine

The project uses a five-stage depth model: (1) what happened, (2) what noticed, (3) what done, (4) what it means, (5) what should change. Encoding this into a system prompt requires treating it as a state machine, not a guidelines list.

**What does not work:** Listing the five stages as bullet points and hoping the model self-manages progression. Research on multi-stage AI conversations consistently shows that LLMs will conflate stages, skip stages, or revisit earlier stages if the current state is not explicitly injected. (Source: GitHub community discussion on multi-stage conversation state; PromptLayer multi-turn chat documentation.)

**What works:** Injecting the current stage into the system prompt on each turn, alongside explicit advancement criteria. The current app already injects `exchangeNumber` and `maxExchanges` — the same mechanism can carry `currentStage`.

**Concrete prompt structure for stage management:**

```
CURRENT STAGE: [Stage name + one-line description]
STAGE RULES:
- Stay in this stage until the worker has given a concrete, specific answer.
- If the worker's answer is vague or hedged, ask one focused follow-up in this stage before advancing.
- Do NOT advance to the next stage until this stage is satisfied.
NEXT STAGE: [Stage name] — you will move there when this stage is complete.
```

This pattern is drawn from the "dynamic state injection" approach recommended for multi-stage AI conversations: inject current state explicitly rather than relying on the model to track it implicitly.

**Stage-to-question mapping for care notes:**

| Stage | Goal | Question type | Example |
|-------|------|---------------|---------|
| 1 — What happened | Establish factual setting and activity | Open, scene-setting | "How did [name]'s morning routine go today?" |
| 2 — What noticed | Surface observable specifics | Concrete sensory | "What did you notice about [name]'s mood or energy?" |
| 3 — What done | Capture worker action and level of assist | Action-specific | "What support did you provide — verbal prompts, physical help, or was [name] independent?" |
| 4 — What it means | Worker's assessment, flagged as interpretation | Explicitly interpretive | "What's your read on how [name] is tracking this week?" |
| 5 — What should change | Handover-relevant information | Forward-looking | "Anything the next worker should know?" |

Stage 4 is the only stage where interpretation is elicited. All prior stages remain in the observation domain. This maps to the schema's `is_interpretation` field: content from stages 1–3 populates factual fields; content from stage 4 populates interpreted/assessed fields.

**Adaptation from Gibbs reflective cycle:**

Gibbs' six-stage model (description → feelings → evaluation → analysis → conclusion → action plan) is the most widely used reflective framework in healthcare and social work education. The PHP five-stage model is a streamlined, action-oriented adaptation appropriate for end-of-shift documentation rather than deep personal reflection. The key mapping: Gibbs' "evaluation" and "analysis" collapse into stage 4 (what it means); feelings are captured as observable behaviour in stage 2 rather than asked about directly (avoids therapy-speak, which the existing prompt already prohibits).

**Confidence:** MEDIUM-HIGH. The stage mapping from research to prompt design involves a translation step not directly tested in published literature, but the constituent elements (stage injection, advancement criteria, explicit state management) are individually supported by multiple sources.

---

## Uncertainty signal detection

### The core problem

LLMs default to treating hedged answers as complete answers and advancing the conversation. A 2024 study evaluating an LLM-powered cognitive restructuring chatbot (Baumel et al., arXiv:2501.15599) documented this failure directly: when users said "maybe," the chatbot interpreted it as agreement and moved forward. Clinicians rated this as a significant quality failure.

The same paper found the chatbot "mechanically progressed through stages regardless of user readiness or disengagement" — exactly the failure mode this feature is designed to prevent.

### Hedge word taxonomy for care worker context

Care workers on mobile devices use a predictable set of hedge words when they are uncertain, guessing, or haven't paid close enough attention to something:

**Uncertainty hedges:** "I think," "I'm not sure," "maybe," "probably," "I guess," "seemed like," "sort of," "kind of," "a bit"

**Recall gaps:** "I can't remember exactly," "I think it was," "something like that," "roughly," "around"

**Minimising hedges:** "not really," "nothing much," "it was fine," "same as usual," "normal"

**Interpretation-as-observation errors:** "He seemed fine" (this is an interpretation, not an observation), "She was in a good mood" (inferred state, not observed behaviour)

### Prompt instruction pattern

The prompt must do three things:
1. Name the hedge words explicitly.
2. Define the consequence: one probe question, not advancement.
3. Specify what the probe question targets: the specific thing that was hedged.

**Concrete prompt language:**

```
UNCERTAINTY DETECTION
If the worker uses any of these words or phrases: "I think," "I'm not sure,"
"maybe," "probably," "seemed," "sort of," "kind of," "a bit," "roughly,"
"I think it was," "nothing much," "it was fine," "same as usual" —
DO NOT advance to the next question or next stage.
Instead, ask ONE focused follow-up that clarifies the specific thing they were
uncertain about. Use their exact hedge phrase: "You mentioned [name] 'seemed'
tired — what did you observe that made you think that?"
Only advance when the worker has given a concrete, specific answer.
```

**Why enumerating hedge words matters:** Research on LLM uncertainty expression (Kadavath et al., arXiv 2022; ACL 2024 paper on verbalized uncertainty) shows that models do not reliably detect hedging in input text — they are calibrated for their own output uncertainty, not for recognising it in user input. Explicit enumeration removes the classification task from the model's internals and makes it a rule-following task, which LLMs handle reliably.

**The minimising hedge ("it was fine") is the most important to catch.** In care work, "fine" and "same as usual" are the highest-risk documentation patterns — they are the entries that get flagged in NDIS audits as non-specific. The prompt must treat "fine" as an incomplete answer requiring a follow-through, not a satisfactory response.

**Confidence:** HIGH for the hedge word list (domain-specific, grounded in care documentation standards). MEDIUM for the prompt pattern (translated from MI/cognitive restructuring research, not directly tested in this exact context).

---

## Context-aware follow-ups

### The technique: verbatim word-mirroring

Motivational interviewing research on LLM-based chatbots (JMIR Mental Health, backward-looking complex reflection study, PMC11448290) established that the most effective follow-up questions incorporated the client's exact words. The paper's binding prompt constraint was: "Must incorporate only terms from the client's latest statement and must use what the client said in the last statement."

This technique does three things in a care worker context:
1. Signals to the worker that the system heard them specifically, not generically.
2. Grounds the follow-up in the actual situation rather than a template question.
3. Produces transcripts that feel like a real conversation, which improves the quality of information elicited.

**Opposite failure mode documented:** The same cognitive restructuring chatbot study found the model sometimes paraphrased rather than mirrored — replacing "embarrassed" with "tough." Workers may not correct this substitution, and the information that enters the care note is then the AI's reframing, not the worker's actual observation. This is a documentation accuracy failure.

### Prompt instruction pattern

```
CONTEXTUAL GROUNDING
When asking a follow-up question, incorporate a specific word or phrase the
worker just used. Do not paraphrase or interpret their words — quote them
directly. Example: if the worker said "[name] was a bit slow this morning,"
your follow-up should reference "slow" rather than substituting "sluggish"
or "low energy."
```

This instruction can be layered with the uncertainty detection rule: the probe question triggered by a hedge should quote the exact hedge phrase, as shown in the uncertainty detection example above ("You mentioned [name] 'seemed' tired...").

### Per-node example follow-up patterns

These illustrate what context-grounded follow-ups look like in practice across the three nodes. They are model examples, not scripted outputs.

**Personal Care node:**
- Worker: "He needed a bit of help with his hair."
- Good follow-up: "When you say 'a bit of help' — did Jordan need you to guide his hands, or was it more verbal prompts like reminding him of the steps?"
- Bad follow-up (generic): "What level of assistance did Jordan require?" (correct information target, but loses the worker's words)

**Meals node:**
- Worker: "She ate most of her lunch, I think."
- Good follow-up: "You mentioned 'I think' — was there something about her eating that you weren't sure about?"
- Bad follow-up: "How much did she eat?" (advances past the uncertainty signal)

**Activities node:**
- Worker: "He seemed to enjoy the activity."
- Good follow-up: "What did you notice that made you think he was enjoying it?" (catches the interpretation-as-observation pattern in "seemed to enjoy")
- Bad follow-up: "Great — did he participate for the full session?" (accepts the interpretation and advances)

**Confidence:** HIGH. This technique is directly supported by published MI chatbot research with explicit prompt constraints documented.

---

## Observation vs. interpretation separation

### Why this matters for care documentation

SOAP and DAP notes — the two dominant documentation frameworks in social work and healthcare — both use the same split: objective observations (what was directly seen or heard) versus clinical assessment or interpretation (what the clinician thinks it means). NDIS auditors specifically look for this distinction, and conflating observation with interpretation is one of the most common compliance failures in support worker documentation.

The existing system prompt already instructs: "Ask what happened (observation) BEFORE asking what the worker thinks it means (interpretation)." The v1.1 milestone makes this structural rather than positional — the five-stage model enforces it at the stage level.

### The two question types

**Observation questions** target things the worker directly perceived:
- Physical appearance ("What did his skin look like?")
- Measurable behaviour ("Did she eat all of her meal, most of it, or just a few bites?")
- Verbal communication ("What did she say?")
- Physical actions ("Did he start the task independently or wait for prompting?")
- Time and duration ("How long did the activity run?")

The test: could a video camera have captured it? If yes, it is an observation. If not, it is an interpretation.

**Interpretation questions** target the worker's assessment, and should be explicitly framed as such in the question:
- "In your professional view, how do you think Jordan is tracking with this goal?"
- "Based on what you saw today, is there anything you'd flag as a concern?"
- "What does [name]'s behaviour suggest to you about how they're feeling?"

The framing ("in your view," "based on what you saw," "what does it suggest to you") signals to the worker — and to the note generation prompt — that what follows is the worker's interpretation, not a fact.

### Prompt instruction pattern

```
OBSERVATION vs. INTERPRETATION SEPARATION
Stages 1, 2, and 3 are OBSERVATION stages. Only ask questions that target
things the worker directly saw, heard, or measured. Do not ask what the
worker thinks it means.

Stage 4 is the INTERPRETATION stage. Explicitly frame interpretation
questions as the worker's professional assessment: "In your view...",
"Based on what you saw...", "What does this suggest to you?"

If a worker offers an interpretation during an observation stage (e.g.,
"he seemed happy"), ask a follow-up that grounds it in observable behaviour:
"What did you see that made you think he was happy?"
```

### Output-side separation

The observation/interpretation split must carry through to the note generation prompt, not just the interview prompt. The note generator should tag content from stages 1–3 as factual observation and content from stage 4 as worker assessment. The existing FEATURES.md documents this: "Worker notes are explicitly framed as such ('Worker noted that...', 'In the worker's assessment...')."

**Confidence:** HIGH. This is an established social work documentation standard with direct NDIS compliance implications, not a novel AI pattern.

---

## Prompt patterns to avoid

These are documented failure modes from research on AI-guided interviews in care and health contexts.

### 1. Stage lists without explicit current state

**What it looks like:** "Guide the conversation through these stages: (1) what happened, (2) what you noticed..." listed as guidelines rather than injected as current state.

**Why it fails:** The model reads the full list but has no anchor for where it currently is. It conflates stages, re-asks questions already answered, or skips stages when the worker's answers are broad enough to superficially satisfy multiple stages at once.

**Fix:** Inject `CURRENT STAGE: [name and description]` on every turn. Dynamic injection, not static guidelines.

### 2. Treating "fine" and "same as usual" as complete answers

**What it looks like:** Worker says "it was a pretty normal shift," model says "sounds good, that covers the meals activity" and calls `completeNode`.

**Why it fails:** In NDIS documentation, "normal" has no evidentiary value. An auditor cannot determine from "normal shift" whether appropriate care was provided, how much assistance was needed, or whether any concerns arose. "Fine" is the enemy of compliant documentation.

**Fix:** Treat "fine," "normal," "same as usual," "nothing to report," and equivalents as uncertainty signals that trigger a grounding follow-up, not as satisfactory answers that permit stage advancement.

### 3. Paraphrasing the worker's words instead of quoting them

**What it looks like:** Worker says "she was a bit unsettled," model asks "What made her anxious?" — substituting "anxious" for "unsettled."

**Why it fails:** The substitution reframes the worker's observation with the model's interpretation. The word the worker chose may be clinically significant ("unsettled" vs "anxious" has different implications in a care context). The note that gets generated will contain the model's terminology, not the worker's observation.

**Fix:** Quote the worker's exact words in follow-up questions. Instruct the model explicitly: "do not paraphrase or substitute the worker's words."

### 4. Asking interpretation questions during observation stages

**What it looks like:** During stage 2 (what noticed), model asks "What do you think caused that?"

**Why it fails:** The worker answers with a theory, not an observation. The theory gets embedded in the note as fact. This is the classic documentation quality failure that leads to "Jordan was stressed" appearing in a care note when the actual observation was "Jordan paced the room and refused to start the activity."

**Fix:** Observation stages must have explicit instruction: "Do NOT ask what the worker thinks caused it or what it means. Only ask what they saw, heard, or measured."

### 5. Advancing on low-confidence answers to fill the exchange quota

**What it looks like:** As `exchangeNumber` approaches `maxExchanges`, the model starts wrapping up stages more quickly — accepting thin answers it would have probed at exchange 2.

**Why it fails:** The exchange limit creates an implicit pressure that degrades quality in the final exchanges. The model is being subtly instructed to finish, and it resolves that pressure by accepting incomplete information.

**Fix:** The `maxExchanges` rule should be a hard backstop, not a target. The prompt should not communicate "you should be finishing soon" — only "you must call `completeNode` by exchange N at the latest." The model should not be counting down. Confidence on this: MEDIUM (inferred from how LLMs respond to countdown-style instructions; not directly tested in this codebase).

### 6. Therapy-speak and clinical jargon

**What it looks like:** "How did that make you feel?" / "It sounds like Jordan experienced some distress." / "Can you reflect on..."

**Why it fails:** The existing system prompt already prohibits therapy-speak — this is correct. Support workers are not therapists, and the interaction is documentation, not counselling. Workers who feel they are being psychoanalysed will disengage. The tone must remain "note-taking partner," as the existing prompt specifies. Any reflective framework encoding must not introduce language from Gibbs, Kolb, or MI that reads as clinical or therapeutic.

---

## Table stakes vs. differentiators for v1.1

### Table stakes (missing = the reflective model doesn't work)

| Feature | Why required |
|---------|--------------|
| Current-stage injection on every turn | Without it, the model does not reliably stay in stage |
| Hedge-word probe rule | Without it, thin answers advance the conversation |
| `completeNode` called only when stages are satisfied | Without it, depth-adaptive model can short-circuit |
| Observation questions before interpretation questions | NDIS compliance requirement, already in existing prompt |

### Differentiators (present = the demo is meaningfully better)

| Feature | Why it impresses |
|---------|-----------------|
| Verbatim word-mirroring in follow-ups | Feels like genuine listening, produces better transcripts |
| "Seemed" and "fine" caught and probed | Demonstrates the AI understands documentation quality, not just conversation |
| Stage 4 questions explicitly framed as worker's assessment | Generates a note that correctly separates fact from interpretation |
| Per-node opening questions targeting setting and antecedent | Each node conversation starts with the right contextual anchoring |

---

## v1.0 Features (from original phase research)

### Table Stakes (must have or demo looks broken)

**Streaming token output** — The AI response must appear word-by-word, not as a single block after a delay. Vercel AI SDK's `useChat` gives this for free. Confidence: HIGH.

**Typing indicator while AI is generating** — A three-dot animation must appear between the user's send and the first token appearing. Without it, the gap reads as a crash or network error. Confidence: HIGH.

**Auto-scroll to latest message** — The viewport must follow new messages during streaming. Confidence: HIGH.

**Lock send during generation** — Send button and input must be disabled while the AI is responding. Confidence: HIGH.

**Keyboard push-up handled correctly** — On iOS and Android, the message input must remain visible above the keyboard. Non-trivial on iOS Safari. Confidence: HIGH.

**44px minimum tap targets** — All interactive elements must meet Apple HIG and WCAG 2.5.5 minimum touch target size. Confidence: HIGH.

**Node completion state is visible** — Completed nodes must show a clear done/tick state on the timetable. Confidence: HIGH.

**Plain-text note output with no markdown** — The generated care note must paste cleanly into any external field. Confidence: HIGH.

**Copy to clipboard that works on iOS Safari** — Must be triggered synchronously within a tap handler. `writeText()` called inside an async chain will fail silently with `NotAllowedError`. Confidence: HIGH.

**Visual confirmation of copy** — Button state change ("Copied!") for 2–3 seconds after clipboard write. Confidence: HIGH.

### Differentiators (make the demo impressive)

**Depth-adaptive questioning visible to the observer** — Routine nodes wrap in 2–3 exchanges; noteworthy events run to 6–7. The variation must be legible to the investor.

**Observation-before-interpretation framing in AI questions** — Questions demonstrably elicit objective facts before asking for assessment.

**The generated note reads professionally** — Person-centred language, participant named throughout, observation/interpretation separated, single cohesive shift note.

**Handover question integration** — Clearly delineated handover section at the end of the note.

**Smooth node-to-node transition** — Visual progress (2 of 3 done), no blank screens between nodes.

**Generated note is immediate** — Final note streams into view rather than appearing as a spinner-then-block.

### Anti-features

**User accounts / login** — Adds friction, out of scope per PROJECT.md.

**Persistent storage / history** — Session-only state is correct for a demo; persistence raises compliance questions.

**Markdown formatting in care notes** — Never include markdown in generated note output.

**Multiple AI providers / model selection** — Not relevant for a demo.

**Voice input** — Too many failure modes in a live pitch environment.

**Edit / redo a node** — Opens state management complexity with no demo payoff.

**Offline mode / PWA** — Not required; Vercel-hosted Next.js is correct.

### Care Documentation Standards

The TARP framework (Time, Activity, Response, Progress/Plan) and DARE (Description, Action, Response, Evaluation) define what good NDIS care notes look like. Key principles: person-centred language (name, not "the client"), specificity of level of assist, objective vs. subjective separation, no copy-paste templating, and contemporaneous recording.

---

## Sources

- [A Motivational Interviewing Chatbot With Generative Reflections — PMC10618902](https://pmc.ncbi.nlm.nih.gov/articles/PMC10618902/)
- [Generation of Backward-Looking Complex Reflections for MI Chatbot Using GPT-4 — PMC11448290](https://pmc.ncbi.nlm.nih.gov/articles/PMC11448290/)
- [Evaluating an LLM-Powered Chatbot for Cognitive Restructuring — arXiv:2501.15599](https://arxiv.org/html/2501.15599v1)
- [Gibbs' Reflective Cycle — University of Edinburgh Reflection Toolkit](https://reflection.ed.ac.uk/reflectors-toolkit/reflecting-on-experience/gibbs-reflective-cycle)
- [Reflecting with AI — Stanford d.school](https://dschool.stanford.edu/stories/reflecting-with-ai)
- [How to Write the Best Case Notes: SOAP, DAP, BIRP & GIRP — Social Work Portal](https://www.socialworkportal.com/social-work-case-notes/)
- [SOAP vs DAP Notes — GetFreed](https://www.getfreed.ai/resources/soap-vs-dap-notes)
- [LLM-based conversational agents for behaviour change — ScienceDirect](https://www.sciencedirect.com/science/article/pii/S1071581925000710)
- [Can LLMs Express Their Uncertainty? — arXiv:2306.13063](https://arxiv.org/pdf/2306.13063)
- [Prompt Patterns: What They Are and 16 You Should Know — PromptHub](https://www.prompthub.us/blog/prompt-patterns-what-they-are-and-16-you-should-know)
- [NDIS Practice Standards — NDIS Quality and Safeguards Commission](https://www.ndiscommission.gov.au/rules-and-standards/ndis-practice-standards)
- [How to Write Great NDIS Progress Notes — Brevity Care Software](https://www.brevity.com.au/blog/how-to-write-great-ndis-progress-notes-sometimes-called-care-notes-or-shift-notes/)
