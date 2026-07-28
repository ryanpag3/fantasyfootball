# fantasyfootball

A dashboard that visualizes data from the [Sleeper](https://docs.sleeper.com) fantasy football API — league info, standings, matchups, brackets, transactions, drafts, and trending players — with a season picker for browsing a league's history year by year.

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

- `src/lib/sleeper-api.ts` — a typed wrapper around the Sleeper API (`SleeperClient` for global endpoints, `SleeperLeague` for endpoints scoped to one league).
- `src/lib/config.ts` — resolves the configured league id.
- `src/hooks/` — data-fetching hooks (`useSleeperDashboard`, `useLeagueHistory`) backing the dashboard.
- `src/App.tsx` — the dashboard UI: one card per Sleeper endpoint, plus the season picker.

See [CLAUDE.md](CLAUDE.md) for more detail on how the pieces fit together.

## Deployment

Pushes to `master` build and deploy the app to GitHub Pages via [.github/workflows/deploy.yml](.github/workflows/deploy.yml).
