---
phase: 01-scaffold-ai-backbone
plan: 01
subsystem: infra
tags: [nextjs, tailwind, typescript, ai-sdk, next-font, brand-tokens]

# Dependency graph
requires: []
provides:
  - Next.js 15 App Router project with pinned AI SDK v6 dependencies
  - PHP brand kit v2 Tailwind tokens (sage, cream, bark, walnut, stone, pampas, muted-red)
  - Alegreya + DM Sans fonts loaded via next/font/google with CSS variable wiring
  - AppUIMessage, DataNodeStatusPart, NodeId, SessionState types in lib/types.ts
  - Demo defaults: DEFAULT_PERSON_NAME, DEFAULT_SHIFT_TYPE, MAX_EXCHANGES_PER_NODE, NODE_IDS
affects: [01-02, 01-03, all-phases]

# Tech tracking
tech-stack:
  added:
    - next@15.5.18
    - ai@6.0.177
    - "@ai-sdk/react@3.0.179"
    - "@ai-sdk/anthropic@3.0.76"
    - zod@3.23.8
    - tailwindcss@3.4.19
    - react@19.2.6
    - react-dom@19.2.6
    - typescript@5.x
  patterns:
    - next/font/google CSS variable wiring (--font-serif / --font-sans -> fontFamily in tailwind.config)
    - AppUIMessage = UIMessage & { parts: (...) } extension pattern for typed AI data parts
    - Brand tokens as Tailwind custom utilities (bg-cream, text-bark, bg-sage, etc.)

key-files:
  created:
    - package.json
    - tsconfig.json
    - next.config.ts
    - next-env.d.ts
    - tailwind.config.ts
    - postcss.config.mjs
    - app/globals.css
    - app/layout.tsx
    - app/page.tsx
    - lib/types.ts
    - .env.local.example
    - .gitignore
  modified: []

key-decisions:
  - "Used next@15.5.18 instead of 15.0.0 — 15.0.0 requires react@19.0.0-rc but npm resolved react@19.2.6 (stable); latest 15.x supports stable react@19"
  - "Added outputFileTracingRoot to next.config.ts to silence workspace lockfile warning from nested worktree structure"
  - "Tailwind v3.4.19 (not v4) — brand token config uses v3 theme.extend.colors shape"

patterns-established:
  - "Font pattern: next/font/google sets CSS variables on <html>, Tailwind fontFamily.serif/sans reference var(--font-serif)/var(--font-sans)"
  - "Type extension: AppUIMessage broadens UIMessage parts array to allow DataNodeStatusPart — used throughout Plans 02-03"
  - "No edge runtime anywhere — Node.js runtime only per CLAUDE.md"

requirements-completed: []

# Metrics
duration: 4min
completed: 2026-05-11
---

# Phase 1 Plan 01: Scaffold + Dependencies Summary

**Next.js 15.5.18 + Vercel AI SDK v6 scaffold with PHP brand kit v2 Tailwind tokens, Alegreya/DM Sans via next/font/google, and AppUIMessage/SessionState types in lib/types.ts**

## Performance

- **Duration:** 4 min
- **Started:** 2026-05-11T12:32:18Z
- **Completed:** 2026-05-11T12:36:11Z
- **Tasks:** 3
- **Files modified:** 13

## Accomplishments

- Next.js 15 project initialised with exact pinned AI SDK v6 dependencies (ai@6.0.177, @ai-sdk/react@3.0.179, @ai-sdk/anthropic@3.0.76) and strict TypeScript
- PHP brand kit v2 Tailwind tokens configured — all brand utilities (bg-cream, text-bark, bg-sage, font-serif, font-sans) usable immediately; next build passes
- Shared type contract in lib/types.ts: AppUIMessage, DataNodeStatusPart, NodeId, SessionState, and demo defaults — ready for Plans 02 and 03 to import via @/lib/types

## Task Commits

Each task was committed atomically:

1. **Task 1: Initialise Next.js 15 project with pinned dependencies** - `b402248` (chore)
2. **Task 2: Configure Tailwind brand tokens, fonts, and root layout** - `0a91453` (feat)
3. **Task 3: Define shared types in lib/types.ts** - `763e090` (feat)

## Final Dependency Versions Installed

| Package | Resolved Version |
|---------|-----------------|
| next | 15.5.18 |
| react | 19.2.6 |
| react-dom | 19.2.6 |
| ai | 6.0.177 |
| @ai-sdk/react | 3.0.179 |
| @ai-sdk/anthropic | 3.0.76 |
| zod | 3.23.8 |
| tailwindcss | 3.4.19 |
| typescript | 5.8.3 |

## Files Created/Modified

- `package.json` — Pinned dependency versions, scripts (dev/build/start/typecheck)
- `package-lock.json` — Resolved dependency tree
- `tsconfig.json` — strict: true, @/* path alias, bundler module resolution
- `next.config.ts` — Default config + outputFileTracingRoot
- `next-env.d.ts` — Next.js type references (updated by next build to add routes.d.ts reference)
- `tailwind.config.ts` — PHP brand kit v2 tokens: 7 colors + sage nested, 2 font families via CSS vars, card shadow
- `postcss.config.mjs` — tailwindcss + autoprefixer
- `app/globals.css` — Tailwind directives + Cream background baseline
- `app/layout.tsx` — Root layout: Alegreya 600 + DM Sans 400 via next/font/google, CSS variable application
- `app/page.tsx` — Placeholder page (replaced in Plan 03)
- `lib/types.ts` — AppUIMessage, DataNodeStatusPart, NodeId, NodeStatus, SessionState, constants
- `.env.local.example` — ANTHROPIC_API_KEY placeholder documentation
- `.gitignore` — node_modules, .next, .env*.local, .vercel, *.tsbuildinfo

## Build Verification

- `npx tsc --noEmit` exits 0
- `npx next build` exits 0 — Tailwind processes correctly, fonts load, types integrate
- `@/*` path alias confirmed working (lib/types.ts importable as `@/lib/types`)
- No `runtime = 'edge'` anywhere in codebase

## Decisions Made

1. **next@15.5.18 over 15.0.0** — `next@15.0.0` requires `react@"^18.2.0 || 19.0.0-rc-..."` but npm resolved `react@19.2.6` (stable). Used the latest 15.x stable release which supports react@19 stable. No API changes from plan perspective.

2. **outputFileTracingRoot in next.config.ts** — Next.js detected multiple lockfiles (worktree structure has both the agent's `package-lock.json` and a parent `package-lock.json`). Added `outputFileTracingRoot: path.join(__dirname)` to silence the warning. Build is clean.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Upgraded next@15.0.0 to next@15.5.18**
- **Found during:** Task 1 (npm install)
- **Issue:** `next@15.0.0` peer-requires `react@"^18.2.0 || 19.0.0-rc-65a56d0e-20241020"` but npm resolved `react@19.2.6` (stable). Install failed with ERESOLVE.
- **Fix:** Plan states "if 15.0.0 is unavailable, use the newest 15.x release." Used `next@15.5.18`.
- **Files modified:** package.json
- **Verification:** `npm install` exits 0, `npx tsc --noEmit` exits 0, `npx next build` exits 0
- **Committed in:** b402248 (Task 1 commit)

**2. [Rule 3 - Blocking] Added outputFileTracingRoot to next.config.ts**
- **Found during:** Task 2 (next build)
- **Issue:** Build warning about multiple lockfiles in workspace — detects parent lockfile at `/Users/jakebuck/package-lock.json`. Warning noise, does not block build.
- **Fix:** Added `outputFileTracingRoot: path.join(__dirname)` to next.config.ts per Next.js docs.
- **Files modified:** next.config.ts
- **Verification:** `npx next build` completes without workspace root warning
- **Committed in:** 0a91453 (Task 2 commit)

---

**Total deviations:** 2 auto-fixed (1 dependency version bump per plan guidance, 1 blocking config fix)
**Impact on plan:** Both fixes necessary. Version bump is within plan-permitted range. Config fix eliminates build noise. No scope creep.

## Issues Encountered

None beyond the two deviations documented above.

## User Setup Required

**Before running the dev server, create `.env.local` in the project root:**
```
ANTHROPIC_API_KEY=<your-key-from-console.anthropic.com/settings/keys>
```

Note: `.env.local` is gitignored. Only `.env.local.example` (no value) is committed. This is the T-01-01 mitigation from the threat model.

## Next Phase Readiness

- Plan 02 (`/api/chat` route + rate limit + system prompt + completeNode tool) can start immediately — all dependency types and project scaffold are in place
- Plan 03 (SessionContext + Start screen) can start in parallel with Plan 02 — same prerequisites satisfied
- @/lib/types imports work: `import type { AppUIMessage, NodeId, SessionState } from '@/lib/types'`
- Brand tokens usable everywhere: `bg-cream`, `text-bark`, `bg-sage`, `font-serif`, `font-sans`

---

## Known Stubs

- `app/page.tsx` — Placeholder page rendering "Phase 1 scaffold ready. Start screen coming in Plan 03." This is intentional per the plan; Plan 03 replaces this with the real Start screen.

## Self-Check: PASSED

- [x] lib/types.ts exists
- [x] tailwind.config.ts exists with sage: token
- [x] app/layout.tsx exists with next/font/google import
- [x] .env.local.example exists with ANTHROPIC_API_KEY=
- [x] package.json exists with "ai": "^6.0.177"
- [x] Commits b402248, 0a91453, 763e090 exist in git log

---
*Phase: 01-scaffold-ai-backbone*
*Completed: 2026-05-11*
