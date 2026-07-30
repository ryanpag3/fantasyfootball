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

There is no separate typecheck script; `tsc -b` runs as part of `yarn build`. There is currently only one test file (`src/lib/sleeper-api.test.ts`); nothing else in the app is under test.

## Architecture

A React + TypeScript + Vite app that browses a Sleeper fantasy football league: standings, team rosters, and per-player game history, with a season picker for a league's history. Deployed to GitHub Pages via [.github/workflows/deploy.yml](.github/workflows/deploy.yml) on every push to `master`. Vite's `base` is `/fantasyfootball/` ([vite.config.ts](vite.config.ts)).

### Sleeper API SDK (`src/lib/sleeper-api.ts`)

A dependency-free, typed wrapper around Sleeper's read-only *public, documented* API (docs.sleeper.com). Two classes share an internal `SleeperHttp` transport (URL building, timeouts, retry-with-backoff on 429/5xx, honoring `Retry-After`):

- **`SleeperClient`** — endpoints not tied to a league: `getUser`, `getLeaguesForUser`, `getState`, `getDraftsForUser`, `getDraft`, `getDraftPicks`, `getDraftTradedPicks`, `getAllPlayers`, `getTrendingPlayers`. A default instance is exported as `sleeper`.
- **`SleeperLeague`** — bound to one league id at construction, so its methods (`get`, `getRosters`, `getUsers`, `getMatchups`, `getWinnersBracket`, `getLosersBracket`, `getTransactions`, `getTradedPicks`, `getDrafts`) never take a league id again. Get one via `sleeper.league(id)` (inherits the client's fetch/timeout/retry settings) or construct directly.

Every method accepts an optional trailing options object (`{ signal, sport, ... }`) rather than positional optional args — deliberate, since a defaulted positional param ahead of an options bag is a footgun (a caller passing `{ signal }` where `sport` was expected silently breaks). Follow that convention when adding new methods.

`SleeperApiError` carries `status`/`url`/`body` and an `isRateLimited` getter. `avatarUrl`/`avatarThumbUrl` accept either a bare hash *or* an already-absolute URL unchanged — Sleeper returns a full URL for custom-uploaded avatars (e.g. per-league `metadata.avatar`) but a bare hash for normal profile avatars, so this can't be assumed one way.

**Sleeper API footgun:** treat empty string as absent, not just `null`/`undefined`. Sleeper's `metadata` fields (team name, avatar, etc.) commonly come back as `""` rather than omitted or `null` when unset — using `??` for a fallback chain silently breaks because `""` isn't nullish. Use `||` for these fields instead (see `Teams.tsx`, `RosterScreen.tsx`).

### Unofficial stats (`src/lib/sleeperStatsUnofficial.ts`)

Sleeper's *documented* API has no per-player stats/game-log endpoint. This module wraps a separate, reverse-engineered endpoint (`api.sleeper.com/stats/nfl/player/{id}`) that the Sleeper web app itself uses but does not officially support — community reports say it's been pulled/deprecated at times and can behave inconsistently. It's deliberately isolated from `sleeper-api.ts` (which only wraps documented endpoints) and every consumer treats a failure as "unavailable," not an error. Don't extend `SleeperClient`/`SleeperLeague` with anything from this endpoint family — keep the documented and undocumented API surfaces separate.

### League configuration (`src/lib/config.ts`)

`VITE_SLEEPER_LEAGUE_ID` (see `.env.example`) selects which league the app loads, resolved once at module load; falls back to `SAMPLE_LEAGUE_ID` if unset. This configured id is the *root* of the league's season history — Sleeper gives each season its own league id, chained backward via `previous_league_id`, with no forward pointer. So the app can only discover the configured season and earlier ones, never later ones.

### Routing

`main.tsx` wraps the app in a `HashRouter`, not `BrowserRouter` — GitHub Pages is a static host with no server-side rewrite for client-side routes, so a `BrowserRouter` URL would 404 on refresh or direct link. Routes (all in `App.tsx`):

- `/` — home screen (league header + team list), season picker lives here.
- `/league/:leagueId/team/:rosterId` — `RosterScreen`, one team's starters/bench.
- `/league/:leagueId/team/:rosterId/player/:playerId` — `PlayerScreen`, one player's weekly points, unofficial season stats, and full game log.

`App` owns the selected league id (`useState`) above the `<Routes>`, so navigating to a roster/player screen and back preserves the previously selected season — only the matched child route swaps, `App` itself never remounts. The `leagueId` is threaded through the URL (rather than relying on that in-memory state) so a roster/player link is still correct on a fresh page load.

### Data-fetching hooks (`src/hooks/`)

- `useSleeperDashboard(leagueId)` — fetches the league, its rosters, and its users in parallel. Returns a `{status: 'loading'|'error'|'ready'}` discriminated union. This is the shared "give me this league's current data" hook used by `Home`, `RosterScreen`, and `PlayerScreen`.
- `useLeagueHistory(rootLeagueId)` — walks the `previous_league_id` chain to build the season picker's list.
- `usePlayers()` — fetches Sleeper's full player map (`getAllPlayers`, ~5MB). Cached at module scope (a shared in-flight promise) so it's fetched at most once per page session no matter how many components call it — Sleeper asks callers not to hit this endpoint repeatedly.
- `usePlayerWeeklyPoints(leagueId, playerId)` — the *reliable* per-player weekly log, derived from this league's own `getMatchups` data (documented API). Only has data for weeks the player was actually rostered by someone in this league — a player added via waiver in week 14 will show nothing for weeks 1–13 even though they played real games.
- `useUnofficialPlayerStats` / `useUnofficialPlayerGameLog` — best-effort supplements built on `sleeperStatsUnofficial.ts`, filling exactly the gap above (stats regardless of roster status). Kept as visually separate sections in `PlayerScreen`, not merged with the reliable data.

### Shared components

- `PlayerAvatar` — headshot/logo image with initials-fallback on load error (`onError` + local `failed` state); shared by `RosterScreen` and `PlayerScreen`. `initials()` (`src/lib/initials.ts`) is shared the same way with `Teams`.
- Each component owns a co-located CSS file imported directly in the `.tsx` (e.g. `Header.tsx` + `Header.css`) — there's no global stylesheet beyond `index.css` (design tokens/resets) and `App.css` (the `.dashboard` root layout).

### Testing conventions

`src/lib/sleeper-api.test.ts` tests the SDK against a mocked `fetch` (injected via `SleeperClientOptions.fetch`), not the real network. It uses `vi.useFakeTimers()` for retry/backoff timing assertions. When adding SDK methods, add cases to the existing path-construction tables rather than one-off tests.
