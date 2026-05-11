# Phase 6: Per-Node Conversation Model - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-05-11
**Phase:** 06-per-node-conversation-model
**Areas discussed:** Stage framing, Domain depth per node, Uncertainty probe trigger, Opening question redesign

---

## Stage Framing

*(Captured from prior session checkpoint — 2026-05-11)*

| Option | Description | Selected |
|--------|-------------|----------|
| Full arc + current stage | Describe all 5 stages, dynamically inject which stage AI is in based on exchangeNumber | ✓ |
| Summary only | Describe only what the current stage needs without the full arc context | |
| Stage list without labels | Show all stages but don't label the current one | |

**User's choice:** Full arc + current stage

---

| Option | Description | Selected |
|--------|-------------|----------|
| Named stage label | e.g. "CURRENT STAGE: Stage 2 — What Did You Notice?" | ✓ |
| Number only | e.g. "Stage 2 of 5" | |
| No label | Stage progression invisible even in the prompt | |

**User's choice:** Named stage label

---

| Option | Description | Selected |
|--------|-------------|----------|
| Always cover all 5 stages | Even on a quiet shift — trust the process every time | ✓ |
| Skip stages if nothing to say | AI can skip interpretation stage if shift was uneventful | |
| Short-circuit on quiet shift | 2–3 exchanges max, skip remaining stages | |

**User's choice:** Always cover all 5 stages

---

| Option | Description | Selected |
|--------|-------------|----------|
| Invisible (internal only) | No stage labels shown to worker; progression is internal only | ✓ |
| Explicit transitions | AI announces moving to next stage | |

**User's choice:** Invisible

---

## Domain Depth per Node

*(Captured from prior session checkpoint — 2026-05-11)*

| Option | Description | Selected |
|--------|-------------|----------|
| Schema field names + what they capture | Name specific domains and their targets | ✓ |
| High-level domain descriptions only | Tell AI what area to probe without naming schema fields | |
| Generic depth instructions | Same instructions for all nodes, no schema mapping | |

**User's choice:** Schema field names + what they capture

---

| Option | Description | Selected |
|--------|-------------|----------|
| Stage-integrated | Each stage description tells AI which schema fields to probe at that stage | ✓ |
| Separate list | Schema targets listed separately from stage instructions | |

**User's choice:** Stage-integrated

---

| Option | Description | Selected |
|--------|-------------|----------|
| Cover all three Activities domains, weighted by what comes up | Depth follows worker's narrative | ✓ |
| Pick the most relevant domain per conversation | AI chooses one domain to focus on | |
| Fixed order | Always cover in the same sequence | |

**User's choice:** Cover all three, weighted by what comes up

---

| Option | Description | Selected |
|--------|-------------|----------|
| Priority override — health signals jump the queue | AI pauses stage arc to probe health/safety threads fully | ✓ |
| No special treatment | Health signals handled as part of normal stage arc | |

**User's choice:** Priority override

---

## Uncertainty Probe Trigger

*(Captured from prior session checkpoint — 2026-05-11)*

| Option | Description | Selected |
|--------|-------------|----------|
| Principle + trigger word examples | "When worker uses uncertain language" + examples like 'seemed', 'not sure', 'a bit' | ✓ |
| Principle only | Generic instruction without specific trigger words | |
| Trigger word list only | List hedge words without explaining the underlying principle | |

**User's choice:** Both — principle + trigger word examples

**Notes:** Specific trigger words: 'seemed', 'not sure', 'a bit', 'usually', 'different than usual', 'I think', 'concerned'

---

| Option | Description | Selected |
|--------|-------------|----------|
| Echo + expand | AI echoes the specific hedge word/phrase and asks to expand | ✓ |
| Generic probe | AI asks a follow-up without referencing the hedge word | |
| Direct question | AI asks for clarification without any reflection | |

**User's choice:** Echo + expand — mirror worker's own language

---

| Option | Description | Selected |
|--------|-------------|----------|
| One clear chance + transparent explanation | AI explains why it's asking (adapted to specific hedge), gives one chance, moves on gracefully | ✓ |
| Two probes maximum | Probe twice before moving on | |
| Probe until resolved | Keep probing hedge until worker gives a clear answer | |

**User's choice:** One clear chance with transparent, hedge-specific explanation

---

| Option | Description | Selected |
|--------|-------------|----------|
| Adapted to specific hedge | Transparency note references the exact hedge word/phrase | ✓ |
| Generic disclaimer | Same explanation regardless of which hedge word was used | |

**User's choice:** Adapted to the specific hedge

---

## Opening Question Redesign

*(Captured this session — 2026-05-11)*

| Option | Description | Selected |
|--------|-------------|----------|
| Name the sub-domain (Recommended) | Each question references the specific care territory | ✓ |
| Name the setting (where) | Each question asks where the activity took place first | |
| Time-anchored only | Keep current time anchors but make question more directive | |

**User's choice:** Name the sub-domain

---

| Option | Description | Selected |
|--------|-------------|----------|
| Sub-domain + antecedent in one (Recommended) | Names the care territory AND invites the worker to say what they started with or what set the tone | ✓ |
| Sub-domain only | Opening anchors to care territory; AI follows up on antecedent next turn | |
| Antecedent-led | Opening asks about worker's starting context or person's state before the activity | |

**User's choice:** Sub-domain + antecedent in one

---

| Option | Description | Selected |
|--------|-------------|----------|
| "Walk me through..." (Recommended) | Narrative invitation — feels conversational, gives worker permission to tell a story | ✓ |
| Direct compound question | Two questions joined — more explicit, slightly more formal | |
| Single open directive | "Tell me about..." — simplest, lowest cognitive load | |

**User's choice:** "Walk me through..." format

---

| Option | Description | Selected |
|--------|-------------|----------|
| Lock in draft questions as presented | Personal Care / Meals / Activities drafts accepted as written | ✓ |
| Personal Care needs adjusting | | |
| Meals needs adjusting | | |
| Activities needs adjusting | | |

**User's choice:** Lock them in

**Locked drafts:**
- Personal Care: "Walk me through {name}'s personal care — what did you help with and how were they when you started?"
- Meals: "Walk me through mealtimes with {name} — what did they have, and how were they with eating?"
- Activities: "Walk me through what {name} got up to today — what were they doing and where were they based?"

---

## Claude's Discretion

- Exact wording of stage label headers (as long as stage number + named description is included)
- Boundary between stages 3 and 4 when conversations run long
- Whether `lib/report-prompt.ts` needs a Phase 6 change or can wait for Phase 7

## Deferred Ideas

- Quiet-shift "nothing to report" explicit worker button — v2 (no UI changes in v1.1)
- Visible five-stage progress indicator — v2
- Per-node report prompt changes (REPT-01–03) — Phase 7 scope
