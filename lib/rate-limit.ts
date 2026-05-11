// lib/rate-limit.ts
//
// In-memory rate limiter for /api/chat. 50 new sessions per UTC day.
// Per CONTEXT.md D-01: increments on the first /api/chat message of a new session.
// Per CONTEXT.md D-03: counter resets at UTC midnight (keyed by UTC date).
//
// KNOWN LIMITATION: serverless cold starts reset the counter. Acceptable for the
// demo per CLAUDE.md Confidence Notes ("In-memory rate limiting behaviour across
// cold starts" — MEDIUM confidence, demo-acceptable).

export const RATE_LIMIT_PER_DAY = 50;

type CounterState = {
  dateKey: string;
  count: number;
};

let state: CounterState = { dateKey: '', count: 0 };

function getUTCDateKey(now: Date = new Date()): string {
  // Returns 'YYYY-MM-DD' in UTC.
  return now.toISOString().slice(0, 10);
}

export function checkAndIncrement(now: Date = new Date()): { allowed: boolean; remaining: number } {
  const today = getUTCDateKey(now);
  if (state.dateKey !== today) {
    state = { dateKey: today, count: 0 };
  }
  if (state.count >= RATE_LIMIT_PER_DAY) {
    return { allowed: false, remaining: 0 };
  }
  state.count += 1;
  return { allowed: true, remaining: RATE_LIMIT_PER_DAY - state.count };
}

// Test-only helper. Used by route handler tests and for manual reset during dev.
export function __resetForTests(): void {
  state = { dateKey: '', count: 0 };
}
