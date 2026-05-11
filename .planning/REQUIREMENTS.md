# Requirements: PHP — Agentic Care Notes

**Defined:** 2026-05-11
**Core Value:** A support worker can complete a full shift's care note in a few minutes of natural conversation — and the output is dramatically better than what they'd write unaided.

## v1 Requirements

### Session

- [ ] **SESS-01**: App displays pre-populated demo scenario (person name + shift type) so demos don't start from a blank state
- [ ] **SESS-02**: Worker can edit person's name and shift type before starting
- [ ] **SESS-03**: Worker can start a session with one tap
- [ ] **SESS-04**: App resets fully on "Start new session" (all state cleared)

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

- [ ] **TECH-01**: App is deployed to a live Vercel URL
- [ ] **TECH-02**: Mobile-first layout — works on phones (3G/4G)
- [ ] **TECH-03**: iOS keyboard does not cover the chat input (position:sticky inside 100dvh flex column)
- [ ] **TECH-04**: Minimum tap target 44×44px across all interactive elements
- [ ] **TECH-05**: In-memory rate limiting — 50 sessions/day per instance
- [ ] **TECH-06**: Visible error state with retry (not silent failure) on API errors
- [ ] **TECH-07**: Client-side 15-second abort with retry for stalled streams on mobile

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

*Populated during roadmap creation.*

| Requirement | Phase | Status |
|-------------|-------|--------|
| SESS-01–04 | TBD | Pending |
| TIME-01–05 | TBD | Pending |
| NODE-01–11 | TBD | Pending |
| HAND-01–03 | TBD | Pending |
| NOTE-01–09 | TBD | Pending |
| TECH-01–07 | TBD | Pending |

**Coverage:**
- v1 requirements: 34 total
- Mapped to phases: 0
- Unmapped: 34 ⚠️ (roadmap pending)

---
*Requirements defined: 2026-05-11*
*Last updated: 2026-05-11 after initial definition*
