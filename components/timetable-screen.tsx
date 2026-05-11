'use client';

import { useSession } from '@/lib/session-context';
import { NODE_IDS, NODE_LABELS, type NodeId } from '@/lib/types';

export function TimetableScreen() {
  const session = useSession();

  const hasAnyComplete = Object.values(session.nodeStatuses).some((s) => s === 'complete');

  function getStatusLabel(nodeId: NodeId): string {
    const status = session.nodeStatuses[nodeId];
    if (status === 'complete') return 'Complete ✓';
    if (status === 'in-progress') return 'In progress';
    return 'Incomplete';
  }

  function getLabelColour(nodeId: NodeId): string {
    const status = session.nodeStatuses[nodeId];
    if (status === 'complete') return 'text-bark';
    if (status === 'in-progress') return 'text-walnut';
    return 'text-stone';
  }

  function getBadgeClasses(nodeId: NodeId): string {
    const status = session.nodeStatuses[nodeId];
    if (status === 'complete') return 'border-sage text-sage bg-white';
    if (status === 'in-progress') return 'border-pampas text-walnut bg-white';
    return 'border-pampas text-stone bg-white';
  }

  function handleCardTap(nodeId: NodeId) {
    const status = session.nodeStatuses[nodeId];
    if (status === 'complete') {
      session.navigateTo('transcript', nodeId);
    } else {
      session.navigateTo('chat', nodeId);
    }
  }

  return (
    <main className="min-h-screen bg-cream flex flex-col items-center px-6 pt-12">
      <div className="w-full max-w-sm">
        {/* App name + sage bar */}
        <h1 className="font-serif text-[28px] font-semibold leading-none text-bark">
          PHP Care Notes
        </h1>
        <div className="w-7 h-0.5 bg-sage mt-1" aria-hidden="true" />

        {/* Heading section */}
        <h2 className="font-serif text-2xl font-semibold leading-tight text-bark mt-8">
          Your shift so far
        </h2>
        <p
          className="mt-1 font-sans text-sm font-normal leading-snug text-stone"
          aria-label={`${session.personName}, ${session.shiftType}`}
        >
          {session.personName} &middot; {session.shiftType}
        </p>

        {/* Node cards list */}
        <ul className="mt-6 flex flex-col gap-3" role="list">
          {NODE_IDS.map((nodeId) => {
            const status = session.nodeStatuses[nodeId];
            const label = NODE_LABELS[nodeId];
            const statusLabel = getStatusLabel(nodeId);
            const labelColour = getLabelColour(nodeId);
            const badgeClasses = getBadgeClasses(nodeId);
            const tapVerb = status === 'complete' ? 'view transcript' : 'open chat';

            return (
              <li key={nodeId}>
                <button
                  type="button"
                  onClick={() => handleCardTap(nodeId)}
                  aria-label={`${label} — ${statusLabel}. Tap to ${tapVerb}`}
                  className="w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-sage focus-visible:ring-offset-2 rounded-2xl"
                >
                  <div className="flex items-center justify-between bg-white border border-pampas rounded-2xl px-4 py-4 shadow-card min-h-[64px] transition-colors duration-150 hover:border-sage">
                    <span className={`font-sans text-base font-normal ${labelColour}`}>
                      {label}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`inline-flex items-center px-2 py-0.5 rounded-full border font-sans text-sm font-normal leading-snug whitespace-nowrap ${badgeClasses}`}
                    >
                      {statusLabel}
                    </span>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>

        {/* Generate note button — only when at least one node is complete */}
        {hasAnyComplete && (
          <button
            type="button"
            onClick={() => session.navigateTo('handover')}
            aria-label="Generate care note"
            className="mt-6 w-full h-[52px] rounded-[6px] bg-sage hover:bg-sage-dark active:bg-sage-dark text-white font-sans text-sm font-normal transition-colors duration-150"
          >
            Generate note
          </button>
        )}

        {/* Start new session link */}
        <button
          type="button"
          onClick={() => session.resetSession()}
          className="mt-4 mx-auto block min-h-[44px] px-2 font-sans text-sm text-stone underline hover:text-bark"
        >
          Start new session
        </button>
      </div>
    </main>
  );
}
