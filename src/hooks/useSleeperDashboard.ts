import { useEffect, useState } from 'react'
import { sleeper, type League, type LeagueUser, type Roster } from '../lib/sleeper-api.ts'

export interface DashboardData {
  league: League
  rosters: Roster[]
  users: LeagueUser[]
}

export type DashboardState =
  | { status: 'loading' }
  | { status: 'error'; error: Error }
  | { status: 'ready'; data: DashboardData }

export function useSleeperDashboard(leagueId: string): DashboardState {
  const [state, setState] = useState<DashboardState>({ status: 'loading' })

  useEffect(() => {
    setState({ status: 'loading' })
    const controller = new AbortController()
    const { signal } = controller

    load(leagueId, signal)
      .then((data) => {
        if (!signal.aborted) setState({ status: 'ready', data })
      })
      .catch((error: unknown) => {
        if (signal.aborted) return
        setState({
          status: 'error',
          error: error instanceof Error ? error : new Error(String(error)),
        })
      })

    return () => controller.abort()
  }, [leagueId])

  return state
}

async function load(leagueId: string, signal: AbortSignal): Promise<DashboardData> {
  const leagueClient = sleeper.league(leagueId)

  const [league, rosters, users] = await Promise.all([
    leagueClient.get({ signal }),
    leagueClient.getRosters({ signal }),
    leagueClient.getUsers({ signal }),
  ])

  if (!league) {
    throw new Error(`Sleeper league ${leagueId} was not found`)
  }

  return { league, rosters, users }
}
