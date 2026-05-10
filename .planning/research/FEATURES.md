# Features Research

**Project:** PHP — Agentic Care Notes
**Domain:** AI-guided care documentation, mobile-first, investor demo
**Researched:** 2026-05-11
**Overall confidence:** HIGH (NDIS standards), MEDIUM (investor demo UX heuristics)

---

## Table Stakes (must have or demo looks broken)

### Chat interaction

**Streaming token output** — The AI response must appear word-by-word, not as a single block after a delay. This is the single most visceral signal that "AI is doing something." A blank wait followed by a pop-in reads as a spinner; streaming reads as intelligence. Vercel AI SDK's `useChat` gives this for free — not using it is a deliberate regression. Confidence: HIGH (Vercel AI SDK design intent, universal pattern in AI product demos).

**Typing indicator while AI is generating** — A three-dot animation (or equivalent) must appear between the user's send and the first token appearing. Without it, the gap reads as a crash or network error. Research confirms users abandon sessions they perceive as stalled. Confidence: HIGH (confirmed across multiple chat UI pattern sources).

**Auto-scroll to latest message** — When a new message arrives or a response streams in, the viewport must follow. If the user has to scroll manually to see AI output during streaming, the demo loses its flow. Standard pattern: `useEffect` watching `messages.length`, scrolling a `ref` to bottom. Confidence: HIGH.

**Lock send during generation** — The send button and input must be disabled while the AI is responding. Allowing double-sends mid-stream creates race conditions that are hard to recover from gracefully — and will happen during a live demo if the button is tappable.

**Keyboard push-up handled correctly** — On iOS and Android, the software keyboard shrinks the viewport. The message input must remain visible above the keyboard (not buried behind it) and the scroll area must reflow without the last message disappearing under the keyboard. This is non-trivial on iOS Safari. Missing this means the demo is unusable one-handed on a phone. Confidence: HIGH (documented iOS viewport behaviour, confirmed in mobile UI guidance).

**44px minimum tap targets** — All interactive elements (node cards, send button, copy button) must meet Apple HIG and WCAG 2.5.5 minimum touch target size. The PROJECT.md already names this explicitly. Missing tap targets are immediately visible to any investor who picks up the phone.

**Node completion state is visible** — Completed nodes must show a clear done/tick state on the timetable. Investors need to see the "three nodes → one note" flow at a glance. The state machine is worthless if invisible.

**Plain-text note output with no markdown** — The generated care note must paste cleanly into any external field without asterisks, hashes, or backticks appearing. This is a hard requirement from PROJECT.md and reflects real-world care system constraints. A note with `**bold**` in it looks broken and undermines the entire value proposition.

**Copy to clipboard that actually works on iOS Safari** — The copy action must be triggered synchronously within a tap handler. If `writeText()` is called inside an async chain (e.g., after `await`-ing generation), Safari will silently fail with `NotAllowedError`. The correct pattern is to initiate the clipboard write as a direct synchronous side effect of the button tap, not inside a Promise callback. Confidence: HIGH (confirmed via Safari Clipboard API documentation and developer forum sources).

**Visual confirmation of copy** — A button state change ("Copied!") for 2–3 seconds after clipboard write. Without feedback, users tap multiple times or assume it failed. This is especially important on mobile where there's no system notification that copy succeeded.

---

## Differentiators (make the demo impressive)

**Depth-adaptive questioning visible to the observer** — The conversation should visibly behave differently across nodes: a routine personal care node might end in 2–3 exchanges while a noteworthy event node runs to 6–7. If this variation is present but invisible (e.g., always runs 5 exchanges), the core hypothesis is not demonstrated. The investor should be able to see the AI "knowing when to go deeper." This is the central product claim — the demo must make it legible.

**Observation-before-interpretation framing in AI questions** — Questions should demonstrably elicit objective facts before asking the worker to assess them ("Did Jordan need prompting, or did he start independently?" before "How do you think he's tracking this week?"). This distinction is the core of NDIS-compliant documentation quality — an investor who understands the domain will immediately recognise it. An investor who doesn't will be told during the pitch.

**The generated note reads professionally** — The final note should not read like a transcript summary. It should use person-centred language ("Jordan was supported to..."), reference the participant by name throughout, use neutral clinical language, separate factual observation from worker assessment (clearly marked), and be formatted as a single cohesive shift note. When an investor reads it and thinks "this is better than what our workers write," the demo has worked. See Care Documentation Standards section below for what "professional" means here.

**Handover question integration** — The single pre-generation handover question ("anything to flag for the next worker?") should produce a clearly delineated handover section at the end of the note. This signals that the system understands shift handover as a distinct documentation requirement — a real operational concern that investors with sector knowledge will recognise immediately.

**Smooth node-to-node transition** — Tapping a completed node and moving to the next should feel like progress, not navigation. Visual progress (2 of 3 done) keeps the investor oriented in the demo flow. Stalling between nodes — blank screen, loading state — breaks the narrative rhythm.

**Generated note is immediate** — Final note generation should stream into view rather than appearing as a spinner-then-block. The streaming output of a structured, readable care note is the payoff moment of the entire demo. Make it visible and fast.

---

## Anti-features (deliberately skip)

**User accounts / login** — Adds friction to every demo run. Auth is an infrastructure decision, not a product concept. Investors are evaluating the AI behaviour, not the login screen. Out of scope per PROJECT.md.

**Persistent storage / history** — Session-only state is correct for a demo. A history list raises compliance questions (who owns this data? where does it live?) that distract from the core pitch. The absence of persistence is a feature in a demo context — "it forgets everything when you close the tab" is reassuring, not a weakness.

**Markdown formatting in care notes** — Never include markdown in the generated note output. The note must paste cleanly. Even if the UI renders it beautifully, the moment an investor pastes it into Notes.app and sees raw asterisks, the demo is undermined.

**Multiple AI providers / model selection** — Not relevant for a demo. Adds UI surface area with no pitch value. Claude Sonnet 4.6 is the correct choice and the decision is made.

**Voice input** — Attractive in theory; fragile in a controlled demo. Microphone permission dialogs, background noise, transcription errors, and browser compatibility all introduce failure modes that are invisible during practice and catastrophic during a live pitch.

**Edit / redo a node** — Editing individual node conversations opens a state management problem (does the note regenerate? which version is canonical?) with no demo payoff. Support workers in the field complete a shift and move on. Keep the flow linear.

**Accessibility audit certification** — The 44px tap targets and readable fonts are necessary; a full WCAG audit is out of scope for an investor demo. Flag for production.

**Offline mode / PWA** — 3G/4G is the worker context. A Vercel-hosted Next.js app is correct. Service workers, manifest files, and install prompts add complexity that doesn't appear in the pitch narrative.

**Rate limit UI explanation** — The 50 sessions/day in-memory limit needs to fail gracefully (a clear error message), but does not need explanation, configuration UI, or a reset mechanism. A simple "demo limit reached, try again tomorrow" string is sufficient.

---

## Care Documentation Standards

### What "good" looks like — NDIS context (HIGH confidence)

Source: NDIS Quality and Safeguards Commission Practice Standards; Brevity.com.au NDIS guidance; NDISCompliant.com.au examples. These are auditor expectations, not aspirational guidelines.

**The TARP framework** — Good NDIS progress notes follow this structure, which the AI note generator should mirror:

- **Time**: Duration of support, time-bounded activity descriptions
- **Activity**: Precisely what support was provided — "verbal prompts," "physical guidance," "standby support" — not "helped with shower"
- **Response**: Observable participant reaction — mood, engagement level, physical presentation, communication
- **Progress/Plan**: Any change in the participant's condition, goal progress, or follow-up actions required

**DARE as an alternative structure**:
- **Description**: What occurred
- **Action**: What the worker did
- **Response**: How the participant responded
- **Evaluation**: What it means for ongoing care

**Person-centred language** — Notes must use the participant's name (not "the client," "them," or "he"), use their preferred pronouns, and reflect their choices: "Jordan chose to..." rather than "the client was assisted to..."

**Objective vs. subjective** — The distinction the app enforces at the question level must be visible in the output: factual observations are stated plainly; worker assessments are explicitly framed as such ("Worker noted that...", "In the worker's assessment..."). NDIS auditors specifically look for this distinction — conflating observation with interpretation is a common compliance failure.

**Link to NDIS goals** — Where the activity connects to a named goal in the participant's NDIS plan, the note should reference this. For a demo, this can be a placeholder: "This support aligns with Jordan's goal of increasing independence in daily living."

**Level of assistance specificity** — Never write "assisted with personal care." Write "Jordan required verbal prompts at each step of the shower routine; no physical assistance was needed. He initiated dressing independently." The former is worthless in an audit; the latter is evidence.

**No copy-paste** — Auditors detect templated notes instantly. The depth-adaptive model is the direct counter to this: each note must contain specifics unique to that interaction. This is the product's core compliance value.

**Contemporaneous recording** — Notes should be written within 24 hours. The app's design (record during or immediately after the shift) directly addresses this.

### What a bad note looks like (know what to avoid generating)

- "Client was fine." — Non-specific, not auditable
- "Assisted with all ADLs." — ADLs (Activities of Daily Living) is a catch-all with no evidentiary value
- "Had a good day." — Opinion without observation
- Identical note across multiple shifts — immediately flagged in audit
- Notes written in first person ("I helped Jordan...") — industry convention is third person or passive ("Jordan was supported to...")

### Domain-specific detail by activity node

**Personal Care** — Capture: What was needed (shower, dressing, grooming). Level of assistance at each step (independent, verbal prompt, physical assist, full assist). Any physical observations (skin integrity, mobility changes, pain indicators). Mood and communication during the activity.

**Meals** — Capture: What was eaten and approximate quantity. Level of assist required (setup only, cueing, physical assist). Participant preference and choice exercised. Appetite relative to baseline ("ate approximately half a meal, less than usual"). Any swallowing concerns or dietary requirement compliance.

**Activities** — Capture: What activity, duration, participation level (initiated independently, engaged with prompting, declined). Social or communicative behaviour during activity. Connection to goals where relevant. Any incidents or behaviour of note.

---

## Sources

- [NDIS Practice Standards — NDIS Quality and Safeguards Commission](https://www.ndiscommission.gov.au/rules-and-standards/ndis-practice-standards)
- [How to Write Great NDIS Progress Notes — Brevity Care Software](https://www.brevity.com.au/blog/how-to-write-great-ndis-progress-notes-sometimes-called-care-notes-or-shift-notes/)
- [NDIS Progress Notes Examples: Personal Care — NDISCompliant.com.au](https://ndiscompliant.com.au/blog/ndis-progress-notes-examples-personal-care)
- [Support Worker Case Note Best Practices — Astalty](https://astalty.com.au/articles/support-worker-case-notes-best-practice-for-NDIS-business)
- [How to Write & Manage NDIS Case Notes Effectively — CareMaster](https://caremaster.com.au/how-to-effectively-write-manage-your-ndis-case-notes/)
- [How to Use Clipboard API in Safari Async — Wolfgang Rittner](https://wolfgangrittner.dev/how-to-use-clipboard-api-in-safari/)
- [Clipboard API `writeText()` — Apple Developer Forums](https://developer.apple.com/forums/thread/772275)
- [Chat UI Design Patterns 2026 — BricxLabs](https://bricxlabs.com/blogs/message-screen-ui-deisgn)
- [Chatbot Interface Design Practical Guide — FuseLab Creative](https://fuselabcreative.com/chatbot-interface-design-guide/)
- [Mobile Accessibility — W3C WAI](https://www.w3.org/WAI/standards-guidelines/mobile/)
