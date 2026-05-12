# PHP — Agentic Care Notes

## What This Is

A demo app for support workers to record daily care notes through short, guided AI conversations — one activity at a time. The worker taps an activity node, answers AI follow-up questions, and the system generates a single unified care note from all conversations. Built for People Helping People (PHP) as an investor pitch and proof-of-concept to validate the hypothesis that guided note-taking produces better care documentation.

## Core Value

A support worker can complete a full shift's care note in a few minutes of natural conversation — and the output is dramatically better than what they'd write unaided.

## Current Milestone: v1.1 Reflective Interviewing

**Goal:** Replace the current generic system prompts with the PHP five-stage depth model from the person-centred schema — making each node conversation schema-aware, field-targeted, and clinically meaningful.

**Target features:**
- Separate per-node system prompts (Personal Care, Meals, Activities), each informed by the schema domains they write to
- PHP five-stage depth model as the conversation structure: what happened → what noticed → what done → what it means → what changes
- Structural observation/interpretation separation matching the schema's `is_interpretation` field
- Uncertainty signal detection — hedge words trigger a follow-through probe, not advancement
- Context-aware follow-up questions that use the worker's own words
- Reworked per-node opening questions targeting setting and antecedent (Layer 1)
- Report prompt aligned with schema — synthesises observations vs. assessments vs. next-shift flags distinctly

## Requirements

### Validated

- [x] Each node runs a guided AI conversation following the PHP five-stage depth model — Validated in Phase 6: per-node-conversation-model
- [x] AI follows observation-before-interpretation questioning model — Validated in Phase 6: per-node-conversation-model
- [x] Uncertainty signal detection (hedge words trigger a follow-through probe) — Validated in Phase 6: per-node-conversation-model
- [x] Per-node opening questions targeting setting and antecedent — Validated in Phase 6: per-node-conversation-model

### Active

- [ ] Worker can start a session with person's name and shift type
- [ ] Worker can tap through 3 activity nodes: Personal Care, Meals, Activities
- [ ] Each node runs a guided AI conversation (2–5 exchanges, depth-adaptive)
- [ ] AI follows observation-before-interpretation questioning model
- [ ] AI signals node completion via JSON alongside messages
- [ ] Completed nodes show as done on the timetable
- [ ] Worker can answer one handover question before generating the note
- [ ] System generates a unified plain-text care note from all node transcripts
- [ ] Worker can copy the generated note to clipboard
- [ ] App is deployed to a live Vercel URL
- [ ] Mobile-first UI works on phones (3G/4G, keyboard handling, 44px tap targets)
- [ ] In-memory rate limiting (50 sessions/day)

### Out of Scope

- Database / persistence — demo resets on page close, intentional for v1
- Authentication — no login, no user accounts
- Integration with care systems — note is copy-pasted by the worker
- More than 3 activity nodes — scoped for demo simplicity
- Page refresh persistence — not needed for controlled demo environment

## Context

- **Organisation:** People Helping People (PHP), disability/aged care support sector
- **Audience:** Investor pitch + proof-of-concept validation
- **Hypothesis:** Guided AI questioning produces better care notes than unstructured free-text entry
- **Workers:** Use phones on 3G/4G in the field — mobile-first is non-negotiable
- **Note quality model:** Depth-adaptive (quiet shift = 2–3 exchanges, noteworthy event = up to 7), separates observation from interpretation, marks worker assessments clearly in output

## Constraints

- **Tech stack**: Next.js 15, Vercel AI SDK v6 (`useChat`), Claude Sonnet 4.6 via `@ai-sdk/anthropic`, Tailwind CSS, Zod — fixed per spec
- **Hosting**: Vercel free tier
- **No persistence**: React state only — no database, no local storage required
- **LLM responses**: Under 60 words per message
- **Node cap**: Hard limit of 7 exchanges per node
- **Rate limit**: 50 sessions/day via in-memory counter
- **Demo context**: Controlled environment — no need to survive page refresh

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| No database | Demo scope — keeps stack minimal, avoids auth/data compliance concerns | — Pending |
| Vercel AI SDK v6 with `useChat` | Streaming first-class, minimal boilerplate for chat UI | — Pending |
| Node completion signalled via JSON in LLM response | Avoids a separate API call to determine completion state | — Pending |
| Plain-text note output (no markdown) | Must paste cleanly into any care system or text field | — Pending |
| 3 nodes for demo | Enough to show the concept, not so many it's hard to demo | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-05-12 — Phase 6 complete (per-node conversation model, five-stage arc, hedge detection)*
