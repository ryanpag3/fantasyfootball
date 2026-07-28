# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

Package manager is Yarn (classic, v1) — don't use npm.

- `yarn dev` — start the Vite dev server
- `yarn build` — typecheck (`tsc -b`) then production build to `dist/`
- `yarn lint` — run oxlint
- `yarn test` — run the vitest suite once
- `yarn test:watch` — vitest in watch mode
- Single test file: `yarn vitest run src/lib/sleeper-api.test.ts`
- Single test by name: `yarn vitest run -t "retries 429"`

There is no separate typecheck script; `tsc -b` runs as part of `yarn build`.

## Architecture

This is a React + TypeScript + Vite dashboard that visualizes data from the [Sleeper](https://docs.sleeper.com) fantasy football API. It's deployed to GitHub Pages via [.github/workflows/deploy.yml](.github/workflows/deploy.yml) on every push to `master`.

### Sleeper API SDK (`src/lib/sleeper-api.ts`)

A dependency-free, typed wrapper around Sleeper's read-only public API. Two classes share an internal `SleeperHttp` transport (URL building, timeouts, retry-with-backoff on 429/5xx, honoring `Retry-After`):

- **`SleeperClient`** — endpoints not tied to a league: `getUser`, `getLeaguesForUser`, `getState`, `getDraftsForUser`, `getDraft`, `getDraftPicks`, `getDraftTradedPicks`, `getAllPlayers`, `getTrendingPlayers`. A default instance is exported as `sleeper`.
- **`SleeperLeague`** — bound to one league id at construction, so its methods (`get`, `getRosters`, `getUsers`, `getMatchups`, `getWinnersBracket`, `getLosersBracket`, `getTransactions`, `getTradedPicks`, `getDrafts`) never take a league id again. Get one via `sleeper.league(id)` (inherits the client's fetch/timeout/retry settings) or construct directly.

Every method accepts an optional trailing options object (`{ signal, sport, ... }`) rather than positional optional args — this is deliberate, since a defaulted positional param ahead of an options bag is a footgun (a caller passing `{ signal }` where `sport` was expected silently breaks). Follow that convention when adding new methods.

`SleeperApiError` carries `status`/`url`/`body` and an `isRateLimited` getter.

### League configuration (`src/lib/config.ts`)

`VITE_SLEEPER_LEAGUE_ID` (see `.env.example`) selects which league the app loads, resolved once at module load. If unset, it falls back to `SAMPLE_LEAGUE_ID`. This configured id is the *root* of the league's season history — Sleeper gives each season its own league id, chained backward via `previous_league_id`, with no forward pointer. So the app can only discover the configured season and earlier ones, never later ones.

### Data flow

- `src/hooks/useLeagueHistory.ts` walks the `previous_league_id` chain from the root league id to build the list of seasons shown in the season picker.
- `src/hooks/useSleeperDashboard.ts` takes a league id and fetches every endpoint for that league/season in parallel (`Promise.all`), then a second round for data that depends on the first (draft picks depend on the draft id from the first round; a sample user's other leagues/drafts depend on the first league user found). Returns a `{status: 'loading'|'error'|'ready'}` discriminated union.
- `src/App.tsx` owns the selected league id (`useState`, defaulting to the configured root), renders the season `<select>`, and renders one `EndpointCard` per Sleeper endpoint so the whole SDK surface is exercised on screen. Matchups/transactions are pulled from a fixed `DEMO_WEEK` (1), not the live NFL week, since historical seasons are long over.

### Testing conventions

`src/lib/sleeper-api.test.ts` tests the SDK against a mocked `fetch` (injected via `SleeperClientOptions.fetch`), not the real network. It uses `vi.useFakeTimers()` for retry/backoff timing assertions. When adding SDK methods, add cases to the existing path-construction tables rather than one-off tests.
