'use client';

import { useSession } from '@/lib/session-context';
import { NODE_LABELS } from '@/lib/types';

export function TranscriptScreen() {
  const session = useSession();

  if (!session.activeNodeId) return null;

  const messages = session.nodeMessages[session.activeNodeId];

  return (
    <main className="flex flex-col h-[100dvh] bg-cream max-w-sm mx-auto">
      <header className="flex-none flex items-center px-6 h-14 border-b border-pampas bg-cream">
        <button
          type="button"
          onClick={() => session.navigateTo('timetable')}
          aria-label="Back to timetable"
          className="w-11 h-11 flex items-center justify-center font-sans text-2xl text-stone hover:text-bark transition-colors"
        >
          {'←'}
        </button>
        <h1 className="flex-1 text-center font-serif text-2xl font-semibold leading-tight text-bark truncate">
          {NODE_LABELS[session.activeNodeId]}
        </h1>
        <span className="w-11" aria-hidden="true" />
      </header>

      <div
        role="log"
        aria-label="Conversation transcript — read only"
        aria-live="off"
        className="flex-1 overflow-y-auto px-4 pt-4 pb-8 flex flex-col gap-4"
      >
        <div className="w-full flex items-center gap-3 mb-2">
          <hr className="flex-1 border-pampas" />
          <span
            role="status"
            aria-label="This is a read-only transcript"
            className="inline-flex items-center px-3 py-1.5 rounded-full border border-pampas bg-white font-sans text-sm font-normal text-stone"
          >
            Read-only view
          </span>
          <hr className="flex-1 border-pampas" />
        </div>

        {messages.map((m) => {
          const textParts = m.parts.filter((p) => p.type === 'text') as Array<{
            type: 'text';
            text: string;
          }>;
          const text = textParts.map((p) => p.text).join('');
          if (text.length === 0) return null;
          const isUser = m.role === 'user';
          return (
            <div
              key={m.id}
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
      </div>
    </main>
  );
}
