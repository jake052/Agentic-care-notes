'use client';

// components/placeholder-timetable-screen.tsx
//
// Phase 2 stub timetable. Purpose: make Done/Back navigation testable end-to-end
// before Phase 3 builds the real timetable (TIME-01..TIME-05). Replaced entirely in Phase 3.

import { useSession } from '@/lib/session-context';
import { NODE_IDS, type NodeId } from '@/lib/types';

const NODE_LABELS: Record<NodeId, string> = {
  'personal-care': 'Personal Care',
  meals: 'Meals',
  activities: 'Activities',
};

export function PlaceholderTimetableScreen() {
  const session = useSession();

  function handleOpen(nodeId: NodeId) {
    session.navigateTo('chat', nodeId);
  }

  function handleReset() {
    session.resetSession();
  }

  return (
    <main className="min-h-screen bg-cream flex flex-col items-center px-6 pt-12">
      <div className="w-full max-w-sm">
        {/* App name + sage bar (matches Start screen) */}
        <h1 className="font-serif text-[28px] font-semibold leading-none text-bark">
          PHP Care Notes
        </h1>
        <div className="w-7 h-0.5 bg-sage mt-1" aria-hidden="true" />

        <h2 className="font-serif text-2xl font-semibold leading-tight text-bark mt-8">
          Timetable
        </h2>
        <p className="mt-4 font-sans text-base text-stone">Phase 3 coming</p>

        <ul className="mt-8 flex flex-col gap-3">
          {NODE_IDS.map((nodeId) => {
            const status = session.nodeStatuses[nodeId];
            const label = NODE_LABELS[nodeId];
            const suffix =
              status === 'complete' ? ' ✓' : status === 'in-progress' ? ' ...' : '';
            const labelColor =
              status === 'complete'
                ? 'text-bark'
                : status === 'in-progress'
                  ? 'text-walnut'
                  : 'text-stone';

            return (
              <li
                key={nodeId}
                className="flex items-center justify-between bg-white border border-pampas rounded-2xl px-4 py-3 shadow-card"
              >
                <span className={`font-sans text-base ${labelColor}`}>
                  {label}
                  {status === 'complete' ? (
                    <span className="text-sage">{suffix}</span>
                  ) : (
                    suffix
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => handleOpen(nodeId)}
                  className="min-h-[44px] min-w-[44px] px-4 rounded-[6px] bg-sage text-white font-sans text-sm hover:bg-sage-dark transition-colors"
                  aria-label={`Open ${label} chat`}
                >
                  Open
                </button>
              </li>
            );
          })}
        </ul>

        <button
          type="button"
          onClick={handleReset}
          className="mt-6 mx-auto block min-h-[44px] px-2 font-sans text-sm text-stone underline hover:text-bark"
        >
          Start new session
        </button>
      </div>
    </main>
  );
}
