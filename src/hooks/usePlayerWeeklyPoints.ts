import { useEffect, useState } from 'react'
import { sleeper } from '../lib/sleeper-api.ts'

export interface WeeklyPoints {
  week: number
  points: number
}

export type WeeklyPointsState =
  | { status: 'loading' }
  | { status: 'error'; error: Error }
  | { status: 'ready'; weeks: WeeklyPoints[] }

/** NFL regular season plus playoffs tops out at 18 weeks. */
const SEASON_WEEKS = Array.from({ length: 18 }, (_, i) => i + 1)

/**
 * Derives a week-by-week fantasy points log for one player from the
 * league's own matchup data, rather than a per-player stats endpoint
 * (Sleeper's public API doesn't have one — see sleeperStatsUnofficial.ts
 * for the tradeoffs of the undocumented alternative).
 */
export function usePlayerWeeklyPoints(leagueId: string, playerId: string): WeeklyPointsState {
  const [state, setState] = useState<WeeklyPointsState>({ status: 'loading' })

  useEffect(() => {
    setState({ status: 'loading' })
    const controller = new AbortController()
    const { signal } = controller

    load(leagueId, playerId, signal)
      .then((weeks) => {
        if (!signal.aborted) setState({ status: 'ready', weeks })
      })
      .catch((error: unknown) => {
        if (signal.aborted) return
        setState({
          status: 'error',
          error: error instanceof Error ? error : new Error(String(error)),
        })
      })

    return () => controller.abort()
  }, [leagueId, playerId])

  return state
}

async function load(
  leagueId: string,
  playerId: string,
  signal: AbortSignal,
): Promise<WeeklyPoints[]> {
  const league = sleeper.league(leagueId)

  const weeks = await Promise.all(
    SEASON_WEEKS.map(async (week): Promise<WeeklyPoints | null> => {
      const matchups = await league.getMatchups(week, { signal }).catch(() => null)
      if (!matchups) return null

      for (const matchup of matchups) {
        const points = matchup.players_points?.[playerId]
        if (points !== undefined) return { week, points }
      }
      return null
    }),
  )

  return weeks.filter((week): week is WeeklyPoints => week !== null)
}
