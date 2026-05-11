# Phase 5 Context: Polish + Deployment

## Goal

The app is deployed to a live Vercel URL, handles failure gracefully on mobile networks, and passes a full pre-demo run-through on a real iPhone on cellular.

## Success Criteria

1. Every API failure (chat and report routes) shows a visible error message with a "Try again" button — no silent failures
2. A stalled stream on mobile auto-aborts after 15 seconds and offers retry
3. The app is live at a Vercel URL; both /api/chat and /api/report have `maxDuration = 30` and stream correctly in production
4. A full demo run on a real iPhone on cellular completes without crashes, keyboard issues, or invisible tap targets

## Current State Assessment

### Error handling gaps

- **NodeChatScreen** (`components/node-chat-screen.tsx`): Uses `useChat` hook which exposes `error` prop, but it's not destructured or rendered. No error UI, no retry button. If the stream fails, the user sees nothing.
- **NoteScreen** (`components/note-screen.tsx`): Has error state with text "Something went wrong generating your note" but no "Try again" button — user must navigate away and back.
- **StartScreen** (`app/page.tsx`): Already has error messages ("Could not start session. Try again.", "Network error. Try again.") — but these are text-only, not retry buttons.

### Stalled stream handling

- None of the screens have a timeout for stalled streams.
- Need: 15-second inactivity timer that aborts and shows retry UI.

### Deployment

- Vercel CLI is installed globally.
- No `.vercel` directory or `vercel.json` — fresh deployment needed.
- Both routes already have `maxDuration = 30`.
- Need OPENAI_API_KEY env var configured on Vercel.

## Decisions

- D-01: StartScreen error messages already say "Try again" in text. For SC-1, add actual retry behavior (re-submit form) rather than just informational text.
- D-02: For the 15-second stalled stream timeout in NodeChatScreen, use useChat's `onError` callback + AbortController. For NoteScreen, extend the existing AbortController with a timeout.
- D-03: Deployment will use `vercel` CLI. User will need to authenticate and provide OPENAI_API_KEY as env var.
- D-04: SC-4 (full demo run on real iPhone) is a manual test — code changes can't verify it, but we ensure all tap targets are ≥44px and the layout uses 100dvh.
