import { useEffect, useState } from 'react'
import {
  fetchUnofficialPlayerWeekStats,
  type UnofficialPlayerWeekStats,
} from '../lib/sleeperStatsUnofficial.ts'

export type GameLogState =
  | { status: 'loading' }
  | { status: 'unavailable' }
  | { status: 'ready'; weeks: UnofficialPlayerWeekStats[] }

/** NFL regular season plus playoffs tops out at 18 weeks. */
const SEASON_WEEKS = Array.from({ length: 18 }, (_, i) => i + 1)

/**
 * Best-effort only — see sleeperStatsUnofficial.ts. Unlike
 * usePlayerWeeklyPoints (derived from this league's own matchup data),
 * this covers every week the player was active in the NFL, regardless of
 * whether anyone in this league had rostered them that week.
 */
export function useUnofficialPlayerGameLog(
  playerId: string,
  season: string | undefined,
): GameLogState {
  const [state, setState] = useState<GameLogState>({ status: 'loading' })

  useEffect(() => {
    if (!season) return

    setState({ status: 'loading' })
    const controller = new AbortController()

    load(playerId, season, controller.signal)
      .then((weeks) => {
        if (controller.signal.aborted) return
        setState(weeks.length > 0 ? { status: 'ready', weeks } : { status: 'unavailable' })
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setState({ status: 'unavailable' })
      })

    return () => controller.abort()
  }, [playerId, season])

  return state
}

async function load(
  playerId: string,
  season: string,
  signal: AbortSignal,
): Promise<UnofficialPlayerWeekStats[]> {
  const results = await Promise.all(
    SEASON_WEEKS.map((week) =>
      fetchUnofficialPlayerWeekStats(playerId, season, week, { signal }).catch(() => null),
    ),
  )
  return results.filter((week): week is UnofficialPlayerWeekStats => week !== null)
}
