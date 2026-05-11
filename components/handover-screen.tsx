'use client';

import { useState } from 'react';
import { useSession } from '@/lib/session-context';

export function HandoverScreen() {
  const session = useSession();
  const [answer, setAnswer] = useState('');

  function handleSubmit() {
    session.setHandoverAnswer(answer.trim() || null);
    session.navigateTo('note');
  }

  function handleSkip() {
    session.setHandoverAnswer(null);
    session.navigateTo('note');
  }

  return (
    <main className="min-h-screen bg-cream flex flex-col items-center px-6 pt-12">
      <div className="w-full max-w-sm">
        <h1 className="font-serif text-[28px] font-semibold leading-none text-bark">
          PHP Care Notes
        </h1>
        <div className="w-7 h-0.5 bg-sage mt-1" aria-hidden="true" />

        <h2 className="font-serif text-2xl font-semibold leading-tight text-bark mt-8">
          Almost done
        </h2>

        <div className="mt-6 bg-white rounded-2xl p-6 border border-pampas shadow-card">
          <p className="font-sans text-base font-normal leading-normal text-walnut">
            Is there anything you&apos;d like to hand over to the next shift?
          </p>

          <textarea
            autoFocus
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Add any handover notes here…"
            aria-label="Handover notes for the next shift"
            aria-multiline="true"
            className="mt-4 w-full min-h-[120px] resize-none bg-white border border-pampas rounded-lg px-3 py-3 font-sans text-base font-normal leading-normal text-walnut placeholder:text-stone focus:outline-none focus:border-sage focus:ring-0 transition-colors duration-150"
          />

          <button
            type="button"
            onClick={handleSubmit}
            aria-label="Submit handover notes and generate care note"
            className="mt-6 w-full h-[52px] rounded-[6px] bg-sage hover:bg-sage-dark active:bg-sage-dark text-white font-sans text-sm font-normal transition-colors duration-150"
          >
            Submit &amp; Generate note
          </button>

          <button
            type="button"
            onClick={handleSkip}
            aria-label="Skip handover and generate care note"
            className="mt-3 w-full h-[52px] rounded-[6px] bg-white border border-pampas text-stone font-sans text-sm font-normal hover:border-sage hover:text-bark transition-colors duration-150"
          >
            Skip — just generate
          </button>
        </div>
      </div>
    </main>
  );
}
