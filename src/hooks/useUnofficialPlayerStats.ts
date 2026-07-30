import { useEffect, useState } from 'react'
import {
  fetchUnofficialPlayerSeasonStats,
  type UnofficialPlayerStats,
} from '../lib/sleeperStatsUnofficial.ts'

export type UnofficialStatsState =
  | { status: 'loading' }
  | { status: 'unavailable' }
  | { status: 'ready'; stats: UnofficialPlayerStats }

/**
 * Best-effort only — see sleeperStatsUnofficial.ts. Failures resolve to
 * `unavailable` rather than an error state, since this endpoint not
 * working is an expected, unremarkable outcome, not a bug.
 */
export function useUnofficialPlayerStats(
  playerId: string,
  season: string | undefined,
): UnofficialStatsState {
  const [state, setState] = useState<UnofficialStatsState>({ status: 'loading' })

  useEffect(() => {
    if (!season) return

    setState({ status: 'loading' })
    const controller = new AbortController()

    fetchUnofficialPlayerSeasonStats(playerId, season, { signal: controller.signal })
      .then((stats) => {
        if (controller.signal.aborted) return
        setState(stats ? { status: 'ready', stats } : { status: 'unavailable' })
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setState({ status: 'unavailable' })
      })

    return () => controller.abort()
  }, [playerId, season])

  return state
}
