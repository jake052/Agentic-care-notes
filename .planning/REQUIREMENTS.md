# Requirements: PHP — Agentic Care Notes

**Defined:** 2026-05-11
**Core Value:** A support worker can complete a full shift's care note in a few minutes of natural conversation — and the output is dramatically better than what they'd write unaided.

## v1 Requirements

### Session

- [x] **SESS-01**: App displays pre-populated demo scenario (person name + shift type) so demos don't start from a blank state
- [x] **SESS-02**: Worker can edit person's name and shift type before starting
- [x] **SESS-03**: Worker can start a session with one tap
- [x] **SESS-04**: App resets fully on "Start new session" (all state cleared)

### Timetable

- [ ] **TIME-01**: Worker sees three activity node cards: Personal Care, Meals, Activities
- [ ] **TIME-02**: Each card shows completion status (incomplete / in-progress / complete)
- [ ] **TIME-03**: Worker can tap a node card to enter the chat view
- [ ] **TIME-04**: Worker can tap a completed node card to view the read-only transcript
- [ ] **TIME-05**: "Generate note" button is visible after at least one node is complete

### Node Chat

- [ ] **NODE-01**: AI uses depth-adaptive questioning — quiet nodes complete in 2–3 exchanges, noteworthy events go up to 7
- [ ] **NODE-02**: AI follows observation-before-interpretation model (separate "what happened?" from "what's your read?")
- [ ] **NODE-03**: AI asks only one question per response
- [ ] **NODE-04**: Hard cap of 7 exchanges per node — AI wraps up automatically
- [ ] **NODE-05**: Pre-loaded opening question appears immediately (not generated) for each node
- [ ] **NODE-06**: Streaming AI responses (text appears as it generates)
- [ ] **NODE-07**: Typing indicator shown while AI is responding
- [ ] **NODE-08**: Worker can tap "Done" to mark a node complete and return to timetable
- [ ] **NODE-09**: Worker can tap "Back" to save partial progress and return to timetable
- [ ] **NODE-10**: AI uses the person's name throughout (injected in every system prompt)
- [ ] **NODE-11**: AI signals node completion via SDK data parts (not embedded JSON text parsing)

### Handover

- [ ] **HAND-01**: Handover screen shown when "Generate note" is tapped
- [ ] **HAND-02**: Single question: "What does the next person need to know?"
- [ ] **HAND-03**: Worker can submit the handover answer or skip it

### Note Generation

- [ ] **NOTE-01**: System generates a unified plain-text care note from all node transcripts + handover
- [ ] **NOTE-02**: Note follows TARP structure (Time, Activity, Response, Progress) + Handover section
- [ ] **NOTE-03**: Note uses the person's name throughout — never "service user," "client," or "resident"
- [ ] **NOTE-04**: Worker interpretations marked as "Worker's assessment: ..."
- [ ] **NOTE-05**: Unrecorded nodes noted as "Not recorded this shift: ..."
- [ ] **NOTE-06**: Note is 150–300 words for a quiet shift, 300–500 for a busy one
- [ ] **NOTE-07**: Note streams as it generates (not a loading spinner then full text)
- [ ] **NOTE-08**: Worker can copy the note to clipboard with one tap (synchronous on tap — no async before clipboard write)
- [ ] **NOTE-09**: Toast confirms copy success

### Technical

- [x] **TECH-01**: App is deployed to a live Vercel URL
- [ ] **TECH-02**: Mobile-first layout — works on phones (3G/4G)
- [ ] **TECH-03**: iOS keyboard does not cover the chat input (position:sticky inside 100dvh flex column)
- [ ] **TECH-04**: Minimum tap target 44×44px across all interactive elements
- [ ] **TECH-05**: In-memory rate limiting — 50 sessions/day per instance
- [x] **TECH-06**: Visible error state with retry (not silent failure) on API errors
- [x] **TECH-07**: Client-side 15-second abort with retry for stalled streams on mobile

## v1.1 Requirements

*Milestone: Reflective Interviewing — prompt and questioning logic only. No UI changes.*

### Conversation quality (node prompts)

- [ ] **CONV-01**: Personal Care node has its own dedicated system prompt informed by `daily_support.personal_care` schema fields: level of support, choices offered, communication observed, what helped/didn't
- [ ] **CONV-02**: Meals node has its own dedicated system prompt informed by `daily_support.meals` and `health_and_safety.dietary_requirements` schema fields: food choices, eating support, appetite, dietary flags
- [ ] **CONV-03**: Activities node has its own dedicated system prompt informed by `daily_support.activities_and_hobbies`, `daily_support.community_access`, and `what_matters` schema fields: engagement, choices, new interests, goal-relevant observations
- [ ] **CONV-04**: Each node prompt structures the conversation through the PHP five-stage depth model: (1) what happened, (2) what did you notice, (3) what did you do, (4) what does that tell us, (5) what should change
- [ ] **CONV-05**: AI explicitly separates the observation phase from the interpretation phase — factual description comes before the worker's read on what it means, matching the schema's `is_interpretation` distinction
- [ ] **CONV-06**: When a worker uses uncertainty or hedge language ("seemed", "a bit", "usually", "not sure", "different than usual", "concerned"), AI probes that thread rather than advancing to the next stage
- [ ] **CONV-07**: Each AI follow-up question references specific words or observations from the worker's most recent turn (context-aware, not scripted)
- [ ] **CONV-08**: Opening question per node orients the worker to setting and antecedent (depth Layer 1) — not a generic "how did it go?"

### Report quality (note generation)

- [ ] **REPT-01**: Report prompt synthesises worker observations and worker assessments as structurally separate outputs — mirrors schema's `is_interpretation` field in the note structure
- [ ] **REPT-02**: Report prompt explicitly surfaces content mapping to `health_and_safety` or `risks` schema domains (uncertainty signals, health observations, refusals, unusual behaviours) as a distinct "Next shift should know" section
- [ ] **REPT-03**: Report prompt draws on all five depth layers from each node conversation when synthesising the note — not just surface statements

## v2 Requirements

### Persistence

- **PERS-01**: Session survives page refresh (local storage)
- **PERS-02**: Session history viewable after completion

### Additional Nodes

- **NODE-EXT-01**: Medication node
- **NODE-EXT-02**: Health + wellbeing node
- **NODE-EXT-03**: Sleep node

### Authentication & Multi-Tenancy

- **AUTH-01**: Worker login with organisation account
- **AUTH-02**: Notes associated with worker and participant records
- **AUTH-03**: Organisation admin can review notes

### Integration

- **INT-01**: Note exports to care management system (e.g., Careview, Brevity)
- **INT-02**: Note saved to participant record automatically

## Out of Scope

| Feature | Reason |
|---------|--------|
| Database / persistence | Demo scope — page close resets state intentionally |
| Authentication | No login required for investor demo |
| Care system integration | Note is copy-pasted; integration is v2+ |
| More than 3 activity nodes | Scoped for demo clarity |
| Page refresh survival | Controlled demo environment — not needed |
| NDIS plan goal linking | No plan data available in demo |
| Production rate limiting (Redis) | In-memory sufficient for demo |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| SESS-01 | Phase 1 | Complete |
| SESS-02 | Phase 1 | Complete |
| SESS-03 | Phase 1 | Complete |
| SESS-04 | Phase 1 | Complete |
| NODE-01 | Phase 1 | Pending |
| NODE-11 | Phase 1 | Pending |
| TECH-05 | Phase 1 | Pending |
| NODE-02 | Phase 2 | Pending |
| NODE-03 | Phase 2 | Pending |
| NODE-04 | Phase 2 | Pending |
| NODE-05 | Phase 2 | Pending |
| NODE-06 | Phase 2 | Pending |
| NODE-07 | Phase 2 | Pending |
| NODE-08 | Phase 2 | Pending |
| NODE-09 | Phase 2 | Pending |
| NODE-10 | Phase 2 | Pending |
| TECH-02 | Phase 2 | Pending |
| TECH-03 | Phase 2 | Pending |
| TECH-04 | Phase 2 | Pending |
| TIME-01 | Phase 3 | Pending |
| TIME-02 | Phase 3 | Pending |
| TIME-03 | Phase 3 | Pending |
| TIME-04 | Phase 3 | Pending |
| TIME-05 | Phase 3 | Pending |
| HAND-01 | Phase 3 | Pending |
| HAND-02 | Phase 3 | Pending |
| HAND-03 | Phase 3 | Pending |
| NOTE-01 | Phase 4 | Pending |
| NOTE-02 | Phase 4 | Pending |
| NOTE-03 | Phase 4 | Pending |
| NOTE-04 | Phase 4 | Pending |
| NOTE-05 | Phase 4 | Pending |
| NOTE-06 | Phase 4 | Pending |
| NOTE-07 | Phase 4 | Pending |
| NOTE-08 | Phase 4 | Pending |
| NOTE-09 | Phase 4 | Pending |
| TECH-01 | Phase 5 | Complete |
| TECH-06 | Phase 5 | Complete |
| TECH-07 | Phase 5 | Complete |
| CONV-01 | Phase 6 | Pending |
| CONV-02 | Phase 6 | Pending |
| CONV-03 | Phase 6 | Pending |
| CONV-04 | Phase 6 | Pending |
| CONV-05 | Phase 6 | Pending |
| CONV-06 | Phase 6 | Pending |
| CONV-07 | Phase 6 | Pending |
| CONV-08 | Phase 6 | Pending |
| REPT-01 | Phase 7 | Pending |
| REPT-02 | Phase 7 | Pending |
| REPT-03 | Phase 7 | Pending |

**Coverage:**
- v1 requirements: 39 total — all mapped to phases 1–5 ✓
- v1.1 requirements: 11 total (CONV-01–08, REPT-01–03) — all mapped to phases 6–7 ✓

---
*Requirements defined: 2026-05-11*
*Last updated: 2026-05-11 — v1.1 traceability added (Phases 6–7)*
