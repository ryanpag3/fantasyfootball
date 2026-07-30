/**
 * Sleeper's documented public API (see ./sleeper-api.ts) has no per-player
 * stats endpoint. This wraps a reverse-engineered endpoint the Sleeper web
 * app itself calls, which is NOT part of Sleeper's supported API surface.
 * Community reports say Sleeper pulled this endpoint at their stats
 * provider's request and that it behaves inconsistently — sometimes
 * returning ranking data instead of stats, sometimes nothing at all.
 *
 * Treat anything from this module as best-effort: it may 404, may return
 * an unexpected shape, or may stop working entirely without notice. Never
 * build required functionality on top of it.
 */

const UNOFFICIAL_STATS_BASE_URL = 'https://api.sleeper.com'

export type UnofficialPlayerStats = Record<string, number | null | undefined>

export interface FetchUnofficialStatsOptions {
  signal?: AbortSignal
}

interface RawStatsResponse {
  stats?: UnofficialPlayerStats | null
  opponent?: string | null
  team?: string | null
}

/** Combined regular-season stats for one player, or `null` if unavailable. */
export async function fetchUnofficialPlayerSeasonStats(
  playerId: string,
  season: string,
  options: FetchUnofficialStatsOptions = {},
): Promise<UnofficialPlayerStats | null> {
  const url = `${UNOFFICIAL_STATS_BASE_URL}/stats/nfl/player/${encodeURIComponent(playerId)}?season_type=regular&season=${encodeURIComponent(season)}`

  const response = await fetch(url, { signal: options.signal })
  if (!response.ok) return null

  const body: unknown = await response.json()
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null

  const { stats } = body as RawStatsResponse
  if (!stats || typeof stats !== 'object') return null

  return stats
}

export interface UnofficialPlayerWeekStats {
  week: number
  opponent: string | null
  stats: UnofficialPlayerStats
}

/**
 * Stats for one player in one specific week, regardless of whether that
 * player was rostered by anyone in a given fantasy league that week — this
 * covers weeks league matchup data (see usePlayerWeeklyPoints) can't, since
 * that only knows about weeks a player was actually on a roster.
 */
export async function fetchUnofficialPlayerWeekStats(
  playerId: string,
  season: string,
  week: number,
  options: FetchUnofficialStatsOptions = {},
): Promise<UnofficialPlayerWeekStats | null> {
  const url = `${UNOFFICIAL_STATS_BASE_URL}/stats/nfl/player/${encodeURIComponent(playerId)}?season_type=regular&season=${encodeURIComponent(season)}&week=${week}`

  const response = await fetch(url, { signal: options.signal })
  if (!response.ok) return null

  const body: unknown = await response.json()
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null

  const raw = body as RawStatsResponse
  if (!raw.stats || typeof raw.stats !== 'object') return null

  return {
    week,
    opponent: typeof raw.opponent === 'string' ? raw.opponent : null,
    stats: raw.stats,
  }
}
