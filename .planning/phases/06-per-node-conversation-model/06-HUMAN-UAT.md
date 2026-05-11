---
status: partial
phase: 06-per-node-conversation-model
source: [06-VERIFICATION.md]
started: 2026-05-12T00:00:00Z
updated: 2026-05-12T00:00:00Z
---

## Current Test

[awaiting human testing]

## Tests

### 1. Context-aware follow-ups (CONV-07)
expected: AI follow-up questions reference specific words the worker used, not generic scripted questions. E.g., if worker says "she was a bit teary", the AI references "teary" in its next question.
result: [pending]

### 2. Hedge detection in practice (CONV-06)
expected: Enter "she seemed a bit off her food" into the Meals node. The AI should echo "seemed" or "a bit" back to the worker and ask them to expand before advancing to the next stage.
result: [pending]

### 3. Five-stage arc — factual before interpretive (CONV-04, CONV-05)
expected: Run a full 7-exchange Personal Care or Meals conversation. Exchanges 1–4 should ask factual/observational questions (what happened, what did you notice). Exchange 5+ should shift to interpretive questions (what does this tell us, what should change). Observation precedes interpretation.
result: [pending]

### 4. Stage arc doesn't name stages aloud (CONV-04)
expected: Run a full conversation. The AI should NEVER say "we are now in Stage 2" or name a stage label in any response — stage navigation is internal only.
result: [pending]

## Summary

total: 4
passed: 0
issues: 0
pending: 4
skipped: 0
blocked: 0

## Gaps
