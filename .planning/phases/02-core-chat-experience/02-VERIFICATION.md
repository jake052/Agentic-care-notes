---
phase: 02-core-chat-experience
verified: 2026-05-11T15:45:00Z
status: human_needed
score: 5/5 must-haves verified
overrides_applied: 0
human_verification:
  - test: "Open the app on a real iPhone (Safari). Start a session. Tap Open on any node. Verify the chat input bar stays visible above the on-screen keyboard when tapping the textarea."
    expected: "The textarea and Send button remain visible above the keyboard. The message list scrolls up to accommodate. No content is hidden behind the keyboard."
    why_human: "iOS Safari keyboard behavior cannot be verified programmatically -- requires a real device with virtual keyboard active. The CSS pattern (h-[100dvh] + sticky bottom-0) is correct per spec but real-device confirmation is necessary."
  - test: "Start a session and tap Open on Personal Care. Type a response and tap Send. Observe that three bouncing dots appear immediately, then streaming AI text replaces them word-by-word."
    expected: "Typing indicator (three-dot bounce) appears within 200ms of send tap. AI text streams progressively, not all at once. Text appears within 2-3 seconds of sending."
    why_human: "Streaming behavior and timing require a running app with a live API key. Cannot verify streaming UX with static code analysis."
  - test: "Have a conversation with at least 3 exchanges. Verify the AI asks only one question per response, uses the person's name (Sarah Mitchell), and follows an observation-before-interpretation flow."
    expected: "Each AI response contains exactly one question. The person's name appears in AI responses. Early questions ask about what happened; later questions ask about interpretation/assessment."
    why_human: "LLM output behavior depends on runtime inference. The system prompt instructs these patterns but actual compliance requires live testing."
  - test: "Continue the conversation until 7 exchanges or the AI completes. Verify the Conversation complete pill appears, then tap Done. Verify the timetable shows a checkmark on the completed node."
    expected: "After completion, a pill reading 'Conversation complete' appears with Done and Back buttons. Tapping Done navigates to the timetable where the node shows a checkmark suffix."
    why_human: "End-to-end completion flow requires a live API to trigger the completeNode tool call and emit the data-node-status part."
---

# Phase 2: Core Chat Experience Verification Report

**Phase Goal:** A worker can have a complete AI-guided conversation for one node -- streaming responses, typing indicator, iOS keyboard handled, and node completion correctly detected.
**Verified:** 2026-05-11T15:45:00Z
**Status:** human_needed
**Re-verification:** No -- initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Opening question appears instantly (pre-loaded, not generated) when the node chat opens | VERIFIED | `components/node-chat-screen.tsx:43-51`: useMemo seeds initialMessages with synthetic AI message from `getOpeningQuestion(activeNodeId, personName)`. No API call involved. `lib/opening-questions.ts:16-17` returns deterministic template-interpolated strings. Spot-check confirmed: `getOpeningQuestion('personal-care', 'Sarah')` returns "How did Sarah's personal care go this morning?" |
| 2 | AI responses stream word-by-word; typing indicator visible between send and first token | VERIFIED | `components/node-chat-screen.tsx:54-58`: useChat + DefaultChatTransport wired to /api/chat (streaming). Lines 85-93: typing indicator logic checks BOTH `status === 'submitted'` and `status === 'streaming'` with no-text guard. Lines 203-215: three `chat-typing-dot` spans rendered. `app/globals.css:11-40`: @keyframes bounce animation + nth-child delays + reduced-motion fallback. |
| 3 | On a real iPhone, the chat input is visible above the keyboard | VERIFIED | `components/node-chat-screen.tsx:151`: `h-[100dvh]` (not `100vh`). Line 253: `sticky bottom-0` (not `position: fixed`). Zero occurrences of `position: fixed` or `fixed bottom-0` in file. Layout is `flex-col` with `flex-1 overflow-y-auto` for message list. Pattern matches iOS Safari best practice. **Human verification still required for real-device confirmation.** |
| 4 | AI asks one question per turn, uses person's name, follows observation-before-interpretation order | VERIFIED | `components/node-chat-screen.tsx:119-128`: sendMessage body includes `nodeId`, `personName`, `exchangeNumber`. `app/api/chat/route.ts:83-88`: buildSystemPrompt receives all four D-06 fields. `lib/system-prompt.ts` constructs the prompt with these constraints. Server-side enforcement is correctly wired. **Actual LLM compliance needs human verification.** |
| 5 | After 7 exchanges AI wraps up; Done marks complete and returns to timetable; Back saves partial progress | VERIFIED | `components/node-chat-screen.tsx:62-64`: exchangeCount restored from storedMessages on re-entry. Lines 97-103: isNodeComplete detects `data-node-status` part via `.data.status === 'complete'`. Lines 136-140: handleDone writes state BEFORE navigation (setNodeMessages -> setNodeStatus('complete') -> navigateTo('timetable')). Lines 142-148: handleBack calls stop(), saves messages, sets conditional status (in-progress/incomplete), navigates. Lines 217-249: completion UI with "Conversation complete" pill + Done/Back buttons. Line 105: sendDisabled includes isNodeComplete to block further input after completion. `app/api/chat/route.ts:43`: exchangeNumber validated up to MAX_EXCHANGES_PER_NODE (7). |

**Score:** 5/5 truths verified

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `components/node-chat-screen.tsx` | NodeChatScreen client component (min 180 lines) | VERIFIED | 281 lines. Named export `NodeChatScreen`. `'use client'` directive. Streaming chat UI with useChat + DefaultChatTransport, typing indicator, completion detection, Done/Back navigation, iOS keyboard layout. |
| `components/placeholder-timetable-screen.tsx` | Stub timetable for Done/Back navigation testing | VERIFIED | 92 lines. Named export `PlaceholderTimetableScreen`. Iterates NODE_IDS, shows status suffixes, per-node Open buttons call navigateTo('chat', nodeId), reset button calls resetSession(). 44px tap targets. |
| `lib/opening-questions.ts` | Pre-loaded opening questions with {name} interpolation | VERIFIED | 18 lines. Exports OPENING_QUESTION_TEMPLATES (Record<NodeId, string>) and getOpeningQuestion(nodeId, personName). All 3 nodes covered. Spot-check: correct output for all 3 nodes + alternative name. |
| `lib/session-context.tsx` | Extended with currentScreen, activeNodeId, navigateTo | VERIFIED | 113 lines. InitialState includes currentScreen ('start') and activeNodeId (null). navigateTo is a useCallback with single setState (atomic). nodeId ?? null (nullish coalescing). Added to useMemo value + dependency array. resetSession() clears via buildInitialState(). |
| `app/page.tsx` | HomeRouter dispatching on currentScreen | VERIFIED | 181 lines. Default export `HomeRouter`. Chat branch renders `<NodeChatScreen />` (not placeholder). Timetable branch renders `<PlaceholderTimetableScreen />`. StartScreen as local function with full form behavior preserved. navigateTo('timetable') on success path. 429 check precedes navigation (line 70 vs 92). |
| `app/globals.css` | Typing indicator animation + reduced-motion | VERIFIED | 41 lines. @keyframes bounce, .chat-typing-dot base rule (10px, stone #958E85), 3 nth-child delays (0s, 0.2s, 0.4s), prefers-reduced-motion fallback. Brand baseline preserved. |
| `tailwind.config.ts` | sage-tint token + components in content array | VERIFIED | 36 lines. `'sage-tint': '#EEF3EE'` in colors.extend. `'./components/**/*.{ts,tsx}'` in content array (CR-01 fix applied). |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| node-chat-screen.tsx | /api/chat | DefaultChatTransport via useChat | WIRED | Line 54: transport = useMemo(() => new DefaultChatTransport({ api: '/api/chat' }), []). Line 56-58: useChat uses transport. sendMessage at line 119 sends body with nodeId, personName, exchangeNumber. |
| node-chat-screen.tsx | lib/opening-questions.ts | getOpeningQuestion(activeNodeId, personName) | WIRED | Line 15: import. Line 48: called inside useMemo to seed initialMessages. |
| node-chat-screen.tsx | lib/session-context.tsx | useSession() | WIRED | Line 16: import. Lines 26, 37: useSession() called. Uses navigateTo, nodeMessages, nodeStatuses, activeNodeId, personName, setNodeMessages, setNodeStatus. |
| app/page.tsx HomeRouter | node-chat-screen.tsx | Named import + render | WIRED | Line 6: import { NodeChatScreen }. Line 21: return <NodeChatScreen /> in chat branch. |
| placeholder-timetable-screen.tsx | lib/session-context.tsx | useSession().navigateTo('chat', nodeId) | WIRED | Line 8: import useSession. Line 21: navigateTo('chat', nodeId). Line 25: resetSession(). |
| app/page.tsx StartScreen | lib/session-context.tsx | navigateTo('timetable') after fetch | WIRED | Line 92: session.navigateTo('timetable') in success path. |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| node-chat-screen.tsx | messages | useChat hook (streaming from /api/chat) | Yes -- streams from LLM via Vercel AI SDK | FLOWING |
| node-chat-screen.tsx | initialMessages | getOpeningQuestion() or storedMessages | Yes -- deterministic pre-loaded questions or prior transcript | FLOWING |
| placeholder-timetable-screen.tsx | session.nodeStatuses | SessionContext state | Yes -- updated by handleDone/handleBack | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| getOpeningQuestion returns correct strings | `npx tsx -e "..."` (all 3 nodes + alt name) | All 4 outputs match expected | PASS |
| TypeScript compilation clean | `npx tsc --noEmit` | Zero errors | PASS |
| All 23 tests pass | `npx vitest run` | 2 test files, 23 tests passed | PASS |
| No newSession in chat component (non-comment) | `grep newSession ... \| grep -v "//"` | 0 matches | PASS |
| State-before-navigation ordering in handleDone | Manual inspection | setNodeMessages -> setNodeStatus -> navigateTo (correct) | PASS |
| State-before-navigation ordering in handleBack | Manual inspection | stop -> setNodeMessages -> setNodeStatus -> navigateTo (correct) | PASS |
| 429 precedes navigateTo in StartScreen | awk line-number check | 429 at line 70, navigateTo at line 92 | PASS |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|----------|
| NODE-02 | 02-03 | AI follows observation-before-interpretation model | SATISFIED | exchangeNumber sent per-request; system prompt builds context. Server-enforced. |
| NODE-03 | 02-03 | AI asks only one question per response | SATISFIED | System prompt instruction; server-enforced. UI passes context correctly. |
| NODE-04 | 02-03 | Hard cap of 7 exchanges per node | SATISFIED | exchangeCount tracked + restored on re-entry. Server validates exchangeNumber up to MAX_EXCHANGES_PER_NODE. |
| NODE-05 | 02-01, 02-03 | Pre-loaded opening question appears immediately | SATISFIED | getOpeningQuestion seeded as synthetic AI message. No API call. |
| NODE-06 | 02-03 | Streaming AI responses | SATISFIED | useChat + DefaultChatTransport + /api/chat streaming. |
| NODE-07 | 02-01, 02-03 | Typing indicator shown while AI responding | SATISFIED | .chat-typing-dot CSS + submitted/streaming status check in component. |
| NODE-08 | 02-02, 02-03 | Done marks node complete, returns to timetable | SATISFIED | handleDone: setNodeMessages -> setNodeStatus('complete') -> navigateTo('timetable'). |
| NODE-09 | 02-02, 02-03 | Back saves partial progress, returns to timetable | SATISFIED | handleBack: stop() -> save -> conditional status -> navigateTo('timetable'). |
| NODE-10 | 02-03 | AI uses person's name throughout | SATISFIED | personName sent per-request in sendMessage body; used in system prompt. |
| TECH-02 | 02-02, 02-03 | Mobile-first layout | SATISFIED | max-w-sm mx-auto, mobile-sized elements, no desktop-only features. |
| TECH-03 | 02-03 | iOS keyboard does not cover chat input | SATISFIED | h-[100dvh] + sticky bottom-0, no position:fixed, no 100vh. Needs human device test. |
| TECH-04 | 02-02, 02-03 | Minimum 44x44px tap targets | SATISFIED | w-11 h-11 on buttons, min-h-[44px] on textarea/Open buttons/reset links. |

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| components/node-chat-screen.tsx | 31 | `return null` (defensive guard) | INFO | Legitimate null guard when activeNodeId is absent. Not a stub. |
| components/node-chat-screen.tsx | 184 | `return null` (skip empty text) | INFO | Correctly skips rendering pure data-part messages. Not a stub. |
| 3 files | Various | NODE_LABELS duplicated in node-chat-screen, placeholder-timetable-screen, system-prompt | INFO | DRY concern. Not a blocker for Phase 2. Can be consolidated later. |

### Human Verification Required

### 1. iOS Safari Keyboard Test

**Test:** Open the app on a real iPhone (Safari). Start a session. Tap Open on any node. Tap into the textarea to bring up the keyboard.
**Expected:** The textarea and Send button remain visible above the keyboard. The message list scrolls to accommodate. No content is hidden behind the keyboard.
**Why human:** iOS Safari virtual keyboard behavior cannot be verified with static code analysis. The CSS pattern (h-[100dvh] + sticky bottom-0 inside flex-col) is correct per spec but requires real-device confirmation.

### 2. Streaming Chat UX

**Test:** Start a session, open Personal Care. Type a response and tap Send. Observe the typing indicator and streaming text.
**Expected:** Three bouncing dots appear immediately after send. AI text streams progressively (word-by-word), replacing the dots. Response arrives within 2-3 seconds.
**Why human:** Streaming behavior requires a running app with a live API key. Cannot verify UX timing or visual smoothness with code analysis.

### 3. AI Conversation Quality

**Test:** Have a 3+ exchange conversation. Check that the AI asks one question per turn, uses the person's name, and follows observation-before-interpretation order.
**Expected:** Each AI response has one question. "Sarah Mitchell" appears in responses. Early questions are observational ("what happened?"), later ones are interpretive.
**Why human:** LLM behavior is probabilistic. System prompt instructs these patterns but compliance varies per inference. Needs live testing.

### 4. Node Completion Flow

**Test:** Continue conversation until the AI completes (or reach 7 exchanges). Verify the completion UI appears, then tap Done. Verify timetable status.
**Expected:** "Conversation complete" pill with Done/Back buttons. Done navigates to timetable with checkmark on the node.
**Why human:** Completion depends on the LLM calling the completeNode tool, which requires live API interaction.

### Gaps Summary

No gaps found. All 5 success criteria are verified at the code level. All 12 requirements (NODE-02 through NODE-10, TECH-02, TECH-03, TECH-04) have implementation evidence in the codebase.

Four items require human verification for real-device and live-API confirmation:
1. iOS keyboard behavior on a real iPhone
2. Streaming and typing indicator visual UX
3. AI conversation quality (one question, name usage, observation-first)
4. End-to-end completion flow with the completeNode tool

All code review findings (CR-01 critical Tailwind purge, WR-01 send guard, WR-02 stop on back, IN-01 transport memo) have been fixed and verified in commit `5afe00b`.

---

_Verified: 2026-05-11T15:45:00Z_
_Verifier: Claude (gsd-verifier)_
