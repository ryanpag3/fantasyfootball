import { sleeper, type SleeperLeague } from './sleeper-api.ts'

/** Default league to load when no league id is configured. */
export const SAMPLE_LEAGUE_ID = '1387308474974605312'

/**
 * League id resolved from `VITE_SLEEPER_LEAGUE_ID` at build time, falling
 * back to {@link SAMPLE_LEAGUE_ID} so the app works with no setup. Read once
 * on module load, so it is fixed for the lifetime of the app.
 */
export const leagueId: string =
  import.meta.env.VITE_SLEEPER_LEAGUE_ID?.trim() || SAMPLE_LEAGUE_ID

/** Whether {@link leagueId} came from `VITE_SLEEPER_LEAGUE_ID` rather than the fallback. */
export const isConfiguredLeagueId = leagueId !== SAMPLE_LEAGUE_ID

/** The Sleeper league client the whole app reads from. */
export const league: SleeperLeague = sleeper.league(leagueId)
