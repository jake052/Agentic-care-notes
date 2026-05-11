'use client';

import { useEffect, useState } from 'react';
import { useSession } from '@/lib/session-context';

type NoteStatus = 'generating' | 'done' | 'error';

export function NoteScreen() {
  const session = useSession();
  const [status, setStatus] = useState<NoteStatus>('generating');
  const [noteText, setNoteText] = useState('');
  const [showToast, setShowToast] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function generate() {
      try {
        const response = await fetch('/api/report', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            personName: session.personName,
            shiftType: session.shiftType,
            nodeMessages: session.nodeMessages,
            handoverAnswer: session.handoverAnswer,
          }),
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;

        if (!response.ok) {
          setStatus('error');
          return;
        }

        if (response.body) {
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';

          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              buffer += decoder.decode(value, { stream: true });

              const lines = buffer.split('\n');
              buffer = lines.pop() || '';

              for (const line of lines) {
                if (line.startsWith('0:')) {
                  try {
                    const payload = JSON.parse(line.slice(2));
                    if (typeof payload === 'string') {
                      setNoteText((prev) => prev + payload);
                    }
                  } catch {
                    // Skip unparseable protocol lines
                  }
                }
              }
            }

            if (buffer.startsWith('0:')) {
              try {
                const payload = JSON.parse(buffer.slice(2));
                if (typeof payload === 'string') {
                  setNoteText((prev) => prev + payload);
                }
              } catch {
                // Skip
              }
            }

            const flushed = decoder.decode();
            if (flushed.startsWith('0:')) {
              try {
                const payload = JSON.parse(flushed.slice(2));
                if (typeof payload === 'string') {
                  setNoteText((prev) => prev + payload);
                }
              } catch {
                // Skip
              }
            }
          } finally {
            reader.cancel();
          }
        }

        if (controller.signal.aborted) return;
        setStatus('done');
      } catch {
        if (controller.signal.aborted) return;
        setStatus('error');
      }
    }

    generate();
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleCopy() {
    navigator.clipboard.writeText(noteText).then(
      () => {
        setShowToast(true);
        setTimeout(() => setShowToast(false), 2500);
      },
      () => {
        // Clipboard write failed — silently ignore on unsupported browsers
      },
    );
  }

  const copyDisabled = status !== 'done' || noteText.length === 0;

  return (
    <main className="min-h-screen bg-cream flex flex-col items-center px-6 pt-12">
      <div className="w-full max-w-sm">
        <h1 className="font-serif text-[28px] font-semibold leading-none text-bark">
          PHP Care Notes
        </h1>
        <div className="w-7 h-0.5 bg-sage mt-1" aria-hidden="true" />

        <h2 className="font-serif text-2xl font-semibold leading-tight text-bark mt-8">
          Your care note
        </h2>

        {status === 'generating' && (
          <p className="mt-2 font-sans text-sm font-normal text-stone">
            Generating your note...
          </p>
        )}

        {status === 'error' && (
          <p className="mt-2 font-sans text-sm text-muted-red" role="alert">
            Something went wrong generating your note. Please try again.
          </p>
        )}

        <div className="mt-6 bg-white border border-pampas rounded-2xl p-6 shadow-card">
          <div className="font-sans text-base font-normal leading-normal text-walnut whitespace-pre-wrap">
            {noteText}
          </div>
        </div>

        <div className="mt-8">
          <button
            type="button"
            onClick={handleCopy}
            disabled={copyDisabled}
            className={`w-full h-[52px] rounded-[6px] bg-sage hover:bg-sage-dark active:bg-sage-dark text-white font-sans text-sm font-normal transition-colors duration-150 ${
              copyDisabled ? 'opacity-50 cursor-not-allowed' : ''
            }`}
          >
            Copy note
          </button>

          <button
            type="button"
            onClick={() => session.navigateTo('timetable')}
            className="mt-3 w-full h-[52px] rounded-[6px] bg-white border border-pampas text-stone font-sans text-sm font-normal hover:border-sage hover:text-bark transition-colors duration-150"
          >
            Back to timetable
          </button>

          <button
            type="button"
            onClick={() => session.resetSession()}
            className="mt-4 mx-auto block min-h-[44px] px-2 font-sans text-sm text-stone underline hover:text-bark"
          >
            Start new session
          </button>
        </div>
      </div>

      {showToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-bark text-white font-sans text-sm font-normal px-4 py-2 rounded-full shadow-card"
        >
          Copied!
        </div>
      )}
    </main>
  );
}
