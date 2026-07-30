# fantasyfootball

A browser for a [Sleeper](https://docs.sleeper.com) fantasy football league — league info and team list on the home screen, with a season picker for browsing a league's history year by year. Click into a team for its starters/bench, and into a player for their weekly fantasy points, season stats, and full game log.

## Getting started

```sh
yarn install
yarn dev
```

By default the app loads a public sample league. To point it at your own league, copy `.env.example` to `.env.local` and set `VITE_SLEEPER_LEAGUE_ID` to your league's id (found in its Sleeper URL).

## Scripts

- `yarn dev` — start the dev server
- `yarn build` — typecheck and build for production (`dist/`)
- `yarn lint` — run oxlint
- `yarn test` / `yarn test:watch` — run the vitest suite

## Architecture

- `src/lib/sleeper-api.ts` — a typed wrapper around Sleeper's documented API (`SleeperClient` for global endpoints, `SleeperLeague` for endpoints scoped to one league).
- `src/lib/sleeperStatsUnofficial.ts` — an isolated, clearly-labeled wrapper around an undocumented Sleeper stats endpoint, used as a best-effort supplement on the player screen (Sleeper's public API has no official per-player stats endpoint).
- `src/lib/config.ts` — resolves the configured league id.
- `src/hooks/` — data-fetching hooks (`useSleeperDashboard`, `useLeagueHistory`, `usePlayers`, and others) backing the screens below.
- `src/components/` — `Header` and `Teams` (home screen), `RosterScreen` (a team's starters/bench), `PlayerScreen` (a player's weekly points, season stats, and game log).
- `src/App.tsx` — routes (via a `HashRouter`, since GitHub Pages can't do server-side rewrites for client routes) between the home screen and the roster/player screens.

See [CLAUDE.md](CLAUDE.md) for more detail on how the pieces fit together.

## Deployment

Pushes to `master` build and deploy the app to GitHub Pages via [.github/workflows/deploy.yml](.github/workflows/deploy.yml).
