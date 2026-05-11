# Phase 1: Scaffold + AI Backbone - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-05-11
**Phase:** 1-Scaffold + AI Backbone
**Areas discussed:** Rate limit trigger, Completion signal logic, Per-node conversation state

---

## Rate Limit Trigger

| Option | Description | Selected |
|--------|-------------|----------|
| On first /api/chat message | Client passes newSession flag on first turn; /api/chat increments on that flag. No extra endpoint. | ✓ |
| Dedicated /api/session/start endpoint | Client calls this on 'Start session' tap and gets a session token. /api/chat validates the token. | |

**User's choice:** On first /api/chat message

---

| Option | Description | Selected |
|--------|-------------|----------|
| HTTP 429 with plain error message | API returns 429; client shows a visible error. | ✓ |
| Silently reject after limit | API returns 200 but streams nothing. | |
| You decide | Let the planner pick the standard approach. | |

**User's choice:** HTTP 429 with plain error message

---

| Option | Description | Selected |
|--------|-------------|----------|
| UTC midnight (auto-reset) | Counter tracks today's UTC date; resets automatically on new day. | ✓ |
| Manual / server restart only | Counter resets only on cold start or server restart. | |

**User's choice:** UTC midnight auto-reset

---

## Completion Signal Logic

| Option | Description | Selected |
|--------|-------------|----------|
| Hybrid: counter as hint + AI decides | System prompt includes exchange count and max (7). AI concludes early if satisfied, auto-wraps at max. | ✓ |
| Exchange counter drives it | Server counts exchanges and appends the signal after a threshold. AI never decides. | |
| AI decides freely | System prompt instructs AI to emit signal when it has enough info. No counter. | |

**User's choice:** Hybrid

---

| Option | Description | Selected |
|--------|-------------|----------|
| AI calls a completeNode() tool | AI calls a no-op tool; server handles tool call and writes the data-node-status part via createUIMessageStream. | ✓ |
| Server infers from exchange count | Server appends data-node-status after a count threshold, regardless of AI intent. | |
| You decide | Tool-based is the cleanest approach. | |

**User's choice:** AI calls completeNode() tool

---

| Option | Description | Selected |
|--------|-------------|----------|
| Exchange count + max + node type | System prompt includes: current exchange number, max (7), node name, and person name. | ✓ |
| Node type + person name only | No exchange tracking in prompt. AI decides purely from conversation quality. | |
| You decide | Exchange count + max is the right call. | |

**User's choice:** Exchange count + max + node type + person name

---

## Per-Node Conversation State

| Option | Description | Selected |
|--------|-------------|----------|
| Messages array per node in SessionContext | SessionContext holds { messages: UIMessage[] } per node. Single useChat initialised from active node's messages on open. | ✓ |
| One useChat per node (3 instances) | Three separate useChat hooks, one per node. | |
| Shared useChat, reset between nodes | One instance reset when switching nodes; transcripts saved manually on exit. | |

**User's choice:** Messages array per node in SessionContext

---

| Option | Description | Selected |
|--------|-------------|----------|
| Full session shape (Recommended) | personName, shiftType, nodeStatuses, nodeMessages, handoverAnswer — everything Phases 3–4 need. | ✓ |
| Just node messages + completion flags | Minimal: nodeMessages per node + isComplete per node. Name/shift type held locally. | |
| You decide | Fuller context shape avoids prop-drilling. | |

**User's choice:** Full session shape

---

| Option | Description | Selected |
|--------|-------------|----------|
| Custom UIMessage with data-node-status part | Extend UIMessage to include DataNodeStatusPart type. SessionContext uses AppUIMessage throughout. | ✓ |
| Store completion state separately | Don't extend UIMessage. Track completion only in nodeStatuses; data-node-status part is untyped. | |
| You decide | Typed extension is cleaner. | |

**User's choice:** Custom UIMessage extension (AppUIMessage)

---

## Claude's Discretion

- Demo pre-population defaults (person name and shift type on start screen)
- Exact `completeNode` tool schema (parameter names, return shape)

## Deferred Ideas

None — discussion stayed within phase scope.
