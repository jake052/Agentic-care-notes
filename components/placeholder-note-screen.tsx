'use client';

import { useSession } from '@/lib/session-context';

export function PlaceholderNoteScreen() {
  const session = useSession();

  return (
    <main className="min-h-screen bg-cream flex flex-col items-center px-6 pt-12">
      <div className="w-full max-w-sm">
        <h1 className="font-serif text-[28px] font-semibold leading-none text-bark">
          PHP Care Notes
        </h1>
        <div className="w-7 h-0.5 bg-sage mt-1" aria-hidden="true" />

        <h2 className="font-serif text-2xl font-semibold leading-tight text-bark mt-8">
          Generating your note
        </h2>
        <p className="mt-4 font-sans text-base font-normal text-stone">
          Note generation coming in Phase 4
        </p>

        <button
          type="button"
          onClick={() => session.navigateTo('timetable')}
          className="mt-8 w-full h-[52px] rounded-[6px] bg-white border border-pampas text-stone font-sans text-sm font-normal hover:border-sage hover:text-bark transition-colors duration-150"
        >
          Back to timetable
        </button>
      </div>
    </main>
  );
}
