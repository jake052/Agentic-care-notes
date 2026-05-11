'use client';

// components/node-chat-screen.tsx
//
// Phase 2 vertical-slice deliverable. Streaming AI chat for a single activity node.
// Implements: NODE-02 (observation-first via server prompt + per-request body),
// NODE-03 (one question per turn — server enforced), NODE-04 (7-exchange cap — server enforced;
// UI passes exchangeNumber), NODE-05 (opening question pre-loaded), NODE-06 (streaming),
// NODE-07 (typing indicator), NODE-08 (Done), NODE-09 (Back), NODE-10 (person name in prompt),
// TECH-02 (mobile-first), TECH-03 (iOS keyboard via h-[100dvh] + sticky), TECH-04 (44px tap targets).

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { useEffect, useMemo, useRef, useState } from 'react';
import { getOpeningQuestion } from '@/lib/opening-questions';
import { useSession } from '@/lib/session-context';
import { MAX_EXCHANGES_PER_NODE, NODE_LABELS, type AppUIMessage, type DataNodeStatusPart, type NodeId } from '@/lib/types';

export function NodeChatScreen() {
  const session = useSession();
  const activeNodeId = session.activeNodeId;

  // Defensive guard. HomeRouter only renders this branch when activeNodeId is set,
  // but render a safe null rather than crash if invariants slip.
  if (!activeNodeId) return null;

  return <NodeChatScreenInner activeNodeId={activeNodeId} />;
}

function NodeChatScreenInner({ activeNodeId }: { activeNodeId: NodeId }) {
  const session = useSession();
  const personName = session.personName;
  const storedMessages = session.nodeMessages[activeNodeId];

  // Seed messages: prior transcript if any, else a synthetic opening question.
  // useMemo so the reference is stable for useChat's mount-time initialisation.
  const initialMessages = useMemo<AppUIMessage[]>(() => {
    if (storedMessages.length > 0) return storedMessages;
    const opening: AppUIMessage = {
      id: `opening-${activeNodeId}`,
      role: 'assistant',
      parts: [{ type: 'text', text: getOpeningQuestion(activeNodeId, personName) }],
    } as AppUIMessage;
    return [opening];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Intentionally mount-only: useChat only reads messages on initial render.

  const transport = useMemo(() => new DefaultChatTransport({ api: '/api/chat' }), []);

  const { messages, sendMessage, status, stop, error } = useChat<AppUIMessage>({
    messages: initialMessages,
    transport,
  });

  // Restore exchange count from stored transcript so the 7-turn cap survives re-entry.
  const [exchangeCount, setExchangeCount] = useState<number>(
    () => storedMessages.filter((m) => m.role === 'user').length,
  );

  const [inputValue, setInputValue] = useState('');
  const [stalled, setStalled] = useState(false);
  const stallTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lastMessageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (stallTimerRef.current) clearTimeout(stallTimerRef.current);
    if (status === 'streaming') {
      stallTimerRef.current = setTimeout(() => {
        stop();
        setStalled(true);
      }, 15_000);
    } else {
      setStalled(false);
    }
    return () => {
      if (stallTimerRef.current) clearTimeout(stallTimerRef.current);
    };
  }, [messages, status, stop]);

  // Auto-scroll on new messages / streaming deltas. Respects reduced motion.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    lastMessageRef.current?.scrollIntoView({
      behavior: reduced ? 'instant' : 'smooth',
      block: 'end',
    });
  }, [messages, status]);

  // Auto-focus the textarea on mount so the worker can start typing immediately.
  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  const isBusy = status === 'submitted' || status === 'streaming';
  const chatError = error || stalled;
  const chatErrorMessage = stalled
    ? 'The response stalled. Please try again.'
    : error
      ? 'Something went wrong. Please try again.'
      : null;

  const isNodeComplete = messages.some((m) =>
    m.parts.some(
      (p) =>
        p.type === 'data-node-status' &&
        (p as DataNodeStatusPart).data.status === 'complete',
    ),
  );

  const lastMsg = messages.at(-1);
  const lastMsgHasText =
    lastMsg?.role === 'assistant' && lastMsg.parts.some((p) => p.type === 'text');
  const showTypingIndicator = isBusy && !lastMsgHasText && !isNodeComplete;

  const atExchangeLimit = exchangeCount >= MAX_EXCHANGES_PER_NODE;
  const sendDisabled = isBusy || isNodeComplete || atExchangeLimit || inputValue.trim().length === 0;

  function handleInputChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setInputValue(e.target.value);
    // Auto-resize. Imperative DOM manipulation alongside controlled state.
    e.target.style.height = 'auto';
    e.target.style.height = `${e.target.scrollHeight}px`;
  }

  function handleSend() {
    const trimmed = inputValue.trim();
    if (trimmed.length === 0 || isBusy) return;
    const next = exchangeCount + 1;
    setExchangeCount(next);
    sendMessage(
      { text: trimmed },
      {
        body: {
          nodeId: activeNodeId,
          personName,
          exchangeNumber: next,
          // NEVER newSession: true here — rate limit was consumed on the Start screen.
        },
      },
    );
    setInputValue('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  }

  function handleRetry() {
    setStalled(false);
    const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user');
    if (lastUserMsg) {
      const textParts = lastUserMsg.parts.filter((p) => p.type === 'text') as Array<{ type: 'text'; text: string }>;
      const text = textParts.map((p) => p.text).join('');
      if (text.length > 0) {
        sendMessage(
          { text },
          {
            body: {
              nodeId: activeNodeId,
              personName,
              exchangeNumber: exchangeCount,
            },
          },
        );
        return;
      }
    }
    textareaRef.current?.focus();
  }

  function handleDone() {
    session.setNodeMessages(activeNodeId, messages as AppUIMessage[]);
    session.setNodeStatus(activeNodeId, 'complete');
    session.navigateTo('timetable');
  }

  function handleBack() {
    stop();
    const hasUserMessage = messages.some((m) => m.role === 'user');
    session.setNodeMessages(activeNodeId, messages as AppUIMessage[]);
    session.setNodeStatus(activeNodeId, hasUserMessage ? 'in-progress' : 'incomplete');
    session.navigateTo('timetable');
  }

  return (
    <main className="flex flex-col h-[100dvh] bg-cream max-w-sm mx-auto">
      {/* Header */}
      <header className="flex-none flex items-center px-6 h-14 border-b border-pampas">
        <button
          type="button"
          onClick={handleBack}
          aria-label="Back to timetable"
          className="w-11 h-11 flex items-center justify-center font-sans text-2xl text-stone hover:text-bark transition-colors"
        >
          {'←'}
        </button>
        <h1 className="flex-1 text-center font-serif text-2xl font-semibold leading-tight text-bark truncate">
          {NODE_LABELS[activeNodeId]}
        </h1>
        {/* Spacer to balance back button so title is truly centred */}
        <span className="w-11" aria-hidden="true" />
      </header>

      {/* Message list */}
      <div
        role="log"
        aria-live="polite"
        aria-label="Conversation with AI"
        className="flex-1 overflow-y-auto px-4 pt-4 pb-4 flex flex-col gap-4"
      >
        {messages.map((m, index) => {
          const isLast = index === messages.length - 1;
          const textParts = m.parts.filter((p) => p.type === 'text') as Array<{
            type: 'text';
            text: string;
          }>;
          const text = textParts.map((p) => p.text).join('');
          // Skip rendering bubbles that have no text (e.g., pure data-part messages).
          if (text.length === 0) return null;
          const isUser = m.role === 'user';
          return (
            <div
              key={m.id}
              ref={isLast ? lastMessageRef : undefined}
              role="article"
              aria-label={`${isUser ? 'You' : 'AI'}: ${text.slice(0, 50)}`}
              className={
                isUser
                  ? 'self-end max-w-[80%] bg-sage-tint rounded-2xl px-4 py-3 font-sans text-base font-normal leading-normal text-bark whitespace-pre-wrap'
                  : 'self-start max-w-[80%] bg-white border border-pampas rounded-2xl px-4 py-3 shadow-card font-sans text-base font-normal leading-normal text-walnut whitespace-pre-wrap'
              }
            >
              {text}
            </div>
          );
        })}

        {showTypingIndicator && (
          <div
            role="status"
            aria-label="AI is responding"
            className="self-start max-w-[80%] bg-white border border-pampas rounded-2xl px-4 py-3 shadow-card"
          >
            <div className="flex items-center gap-1.5">
              <span className="chat-typing-dot" />
              <span className="chat-typing-dot" />
              <span className="chat-typing-dot" />
            </div>
          </div>
        )}

        {chatError && !isNodeComplete && (
          <div
            role="alert"
            className="self-start w-full bg-white border border-muted-red rounded-2xl px-4 py-3 shadow-card"
          >
            <p className="font-sans text-sm text-muted-red">{chatErrorMessage}</p>
            <button
              type="button"
              onClick={handleRetry}
              className="mt-2 h-[44px] px-4 rounded-[6px] bg-sage text-white font-sans text-sm font-normal hover:bg-sage-dark transition-colors"
            >
              Try again
            </button>
          </div>
        )}

        {isNodeComplete && (
          <div className="flex flex-col items-center gap-4 mt-6 mb-2 w-full">
            <div className="w-full flex items-center gap-3">
              <hr className="flex-1 border-pampas" />
              <span
                role="status"
                aria-label="Conversation complete"
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-sage bg-white font-sans text-sm font-normal text-stone"
              >
                Conversation complete
              </span>
              <hr className="flex-1 border-pampas" />
            </div>
            <div className="flex flex-col items-center gap-3 w-full px-6">
              <button
                type="button"
                onClick={handleDone}
                aria-label="Mark this activity as complete and return to timetable"
                className="w-full max-w-xs h-[52px] bg-sage hover:bg-sage-dark active:bg-sage-dark text-white font-sans text-sm font-normal rounded-[6px] transition-colors duration-150"
              >
                Done
              </button>
              <button
                type="button"
                onClick={handleBack}
                aria-label="Return to timetable without completing"
                className="w-full max-w-xs h-[52px] bg-white border border-pampas text-stone font-sans text-sm font-normal rounded-[6px] hover:border-sage hover:text-bark transition-colors duration-150"
              >
                Back to timetable
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Input bar — sticky inside h-[100dvh] flex column for iOS keyboard handling (TECH-03) */}
      <div className="sticky bottom-0 bg-cream border-t border-pampas px-4 py-3 flex items-end gap-3 min-h-[60px]">
        <textarea
          ref={textareaRef}
          value={inputValue}
          onChange={handleInputChange}
          rows={1}
          placeholder="Type your response…"
          aria-label="Your response"
          aria-multiline="true"
          className="flex-1 min-h-[44px] max-h-[96px] resize-none overflow-y-auto bg-white border border-pampas rounded-2xl px-4 py-2.5 font-sans text-base font-normal leading-normal text-walnut placeholder:text-stone focus:outline-none focus:border-sage focus:ring-0 transition-colors duration-150"
        />
        <button
          type="button"
          onClick={handleSend}
          disabled={sendDisabled}
          aria-label="Send message"
          aria-disabled={sendDisabled}
          className={`flex-none w-11 h-11 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center transition-colors duration-150 ${
            sendDisabled
              ? 'bg-pampas text-stone cursor-not-allowed'
              : 'bg-sage text-white hover:bg-sage-dark'
          }`}
        >
          {'↑'}
        </button>
      </div>
    </main>
  );
}
