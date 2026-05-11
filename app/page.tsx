'use client';

import { useRef, useState, type FormEvent } from 'react';
import { useSession } from '@/lib/session-context';
import { DEFAULT_PERSON_NAME, DEFAULT_SHIFT_TYPE } from '@/lib/types';
import { NodeChatScreen } from '@/components/node-chat-screen';
import { TimetableScreen } from '@/components/timetable-screen';
import { TranscriptScreen } from '@/components/transcript-screen';
import { HandoverScreen } from '@/components/handover-screen';
import { NoteScreen } from '@/components/note-screen';

type SubmitState =
  | { kind: 'idle' }
  | { kind: 'submitting' }
  | { kind: 'error'; message: string };

const RATE_LIMIT_MESSAGE = "Today's demo limit has been reached. Please try again tomorrow.";
const EMPTY_NAME_MESSAGE = "Please enter the person's name before starting.";

export default function HomeRouter() {
  const session = useSession();

  if (session.currentScreen === 'chat') {
    if (!session.activeNodeId) {
      session.navigateTo(session.sessionStarted ? 'timetable' : 'start');
      return null;
    }
    return <NodeChatScreen />;
  }

  if (session.currentScreen === 'timetable') {
    return <TimetableScreen />;
  }

  if (session.currentScreen === 'transcript') {
    if (!session.activeNodeId) {
      session.navigateTo('timetable');
      return null;
    }
    return <TranscriptScreen />;
  }

  if (session.currentScreen === 'handover') {
    return <HandoverScreen />;
  }

  if (session.currentScreen === 'note') {
    return <NoteScreen />;
  }

  return <StartScreen />;
}

function StartScreen() {
  const session = useSession();
  const [nameInput, setNameInput] = useState(session.personName);
  const [shiftInput, setShiftInput] = useState(session.shiftType);
  const [submit, setSubmit] = useState<SubmitState>({ kind: 'idle' });
  const abortRef = useRef<AbortController | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = nameInput.trim();
    if (trimmedName.length === 0) {
      setSubmit({ kind: 'error', message: EMPTY_NAME_MESSAGE });
      return;
    }

    session.setPersonName(trimmedName);
    session.setShiftType(shiftInput.trim());
    session.startSession();

    setSubmit({ kind: 'submitting' });
    const controller = new AbortController();
    abortRef.current = controller;
    const stallTimeout = setTimeout(() => controller.abort(), 15_000);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [
            {
              id: '1',
              role: 'user',
              parts: [{ type: 'text', text: '__begin__' }],
            },
          ],
          newSession: true,
          nodeId: 'personal-care',
          personName: trimmedName,
          exchangeNumber: 1,
        }),
        signal: controller.signal,
      });

      if (controller.signal.aborted) return;
      clearTimeout(stallTimeout);

      if (response.status === 429) {
        setSubmit({ kind: 'error', message: RATE_LIMIT_MESSAGE });
        return;
      }
      if (!response.ok) {
        setSubmit({ kind: 'error', message: 'Could not start session. Try again.' });
        return;
      }
      if (response.body) {
        const reader = response.body.getReader();
        try {
          while (true) {
            const { done } = await reader.read();
            if (done) break;
          }
        } finally {
          reader.cancel();
        }
      }
      if (controller.signal.aborted) return;
      clearTimeout(stallTimeout);
      setSubmit({ kind: 'idle' });
      session.navigateTo('timetable');
    } catch {
      clearTimeout(stallTimeout);
      if (controller.signal.aborted) {
        setSubmit({ kind: 'error', message: 'The request timed out. Try again.' });
        return;
      }
      setSubmit({ kind: 'error', message: 'Network error. Try again.' });
    }
  }

  function handleReset() {
    abortRef.current?.abort();
    session.resetSession();
    setNameInput(DEFAULT_PERSON_NAME);
    setShiftInput(DEFAULT_SHIFT_TYPE);
    setSubmit({ kind: 'idle' });
  }

  const isSubmitting = submit.kind === 'submitting';
  const errorMessage = submit.kind === 'error' ? submit.message : null;

  return (
    <main className="min-h-screen bg-cream flex flex-col items-center justify-center px-6 pt-12">
      <div className="w-full max-w-sm">
        <h1 className="font-serif text-[28px] font-semibold leading-none text-bark">
          PHP Care Notes
        </h1>
        <div className="w-7 h-0.5 bg-sage mt-1" aria-hidden="true" />

        <h2 className="font-serif text-2xl font-semibold leading-tight text-bark mt-6">
          Who are you supporting today?
        </h2>

        <form
          onSubmit={handleSubmit}
          className="mt-6 bg-white rounded-2xl p-6 border border-pampas shadow-card"
          noValidate
        >
          <label className="block">
            <span className="font-sans text-sm font-normal leading-snug text-stone">
              Person&apos;s name
            </span>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="e.g. Sarah Mitchell"
              className="mt-1 block w-full min-h-[44px] px-3 py-2 bg-white text-walnut placeholder:text-stone border border-pampas rounded-lg focus:border-sage focus:outline-none font-sans text-base"
              autoComplete="off"
            />
          </label>

          <label className="block mt-4">
            <span className="font-sans text-sm font-normal leading-snug text-stone">
              Shift type
            </span>
            <input
              type="text"
              value={shiftInput}
              onChange={(e) => setShiftInput(e.target.value)}
              placeholder="e.g. Morning shift"
              className="mt-1 block w-full min-h-[44px] px-3 py-2 bg-white text-walnut placeholder:text-stone border border-pampas rounded-lg focus:border-sage focus:outline-none font-sans text-base"
              autoComplete="off"
            />
          </label>

          {errorMessage && (
            <p className="mt-3 font-sans text-sm text-muted-red" role="alert">
              {errorMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className={`mt-8 w-full h-[52px] rounded-[6px] font-sans text-sm font-normal text-white bg-sage hover:bg-sage-dark transition-colors ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            {isSubmitting ? 'Starting…' : 'Start session'}
          </button>
        </form>

        {session.sessionStarted && (
          <button
            type="button"
            onClick={handleReset}
            className="mt-6 mx-auto block min-h-[44px] px-2 font-sans text-sm text-stone underline hover:text-bark"
          >
            Start new session
          </button>
        )}
      </div>
    </main>
  );
}
