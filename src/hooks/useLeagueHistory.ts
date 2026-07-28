import { useEffect, useState } from 'react'
import { sleeper } from '../lib/sleeper-api.ts'

export interface LeagueYear {
  season: string
  leagueId: string
}

export type LeagueHistoryState =
  | { status: 'loading' }
  | { status: 'error'; error: Error }
  | { status: 'ready'; years: LeagueYear[] }

/**
 * Sleeper gives each season of a league its own id, linked backward via
 * `previous_league_id`. Starting from the most recent id, this walks that
 * chain to list every season available, newest first.
 */
export function useLeagueHistory(rootLeagueId: string): LeagueHistoryState {
  const [state, setState] = useState<LeagueHistoryState>({ status: 'loading' })

  useEffect(() => {
    setState({ status: 'loading' })
    const controller = new AbortController()
    const { signal } = controller

    loadHistory(rootLeagueId, signal)
      .then((years) => {
        if (!signal.aborted) setState({ status: 'ready', years })
      })
      .catch((error: unknown) => {
        if (signal.aborted) return
        setState({
          status: 'error',
          error: error instanceof Error ? error : new Error(String(error)),
        })
      })

    return () => controller.abort()
  }, [rootLeagueId])

  return state
}

async function loadHistory(
  rootLeagueId: string,
  signal: AbortSignal,
): Promise<LeagueYear[]> {
  const years: LeagueYear[] = []
  const seen = new Set<string>()
  let currentId: string | null = rootLeagueId

  while (currentId && !seen.has(currentId)) {
    seen.add(currentId)
    const info = await sleeper.league(currentId).get({ signal })
    if (!info) break

    years.push({ season: info.season, leagueId: info.league_id })
    // Sleeper uses "0" as well as null/omitted to mean "no earlier season".
    currentId =
      info.previous_league_id && info.previous_league_id !== '0'
        ? info.previous_league_id
        : null
  }

  return years
}
