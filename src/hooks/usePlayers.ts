import { useEffect, useState } from 'react'
import { sleeper, type PlayerMap } from '../lib/sleeper-api.ts'

export type PlayersState =
  | { status: 'loading' }
  | { status: 'error'; error: Error }
  | { status: 'ready'; players: PlayerMap }

/**
 * Sleeper's player map is ~5MB and Sleeper asks callers to fetch it at most
 * once a day. This module-level cache means it's fetched at most once per
 * page session, no matter how many components call this hook.
 */
let cache: Promise<PlayerMap> | null = null

function loadPlayers(): Promise<PlayerMap> {
  if (!cache) {
    cache = sleeper.getAllPlayers().catch((error: unknown) => {
      cache = null
      throw error
    })
  }
  return cache
}

export function usePlayers(): PlayersState {
  const [state, setState] = useState<PlayersState>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false

    loadPlayers()
      .then((players) => {
        if (!cancelled) setState({ status: 'ready', players })
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setState({
          status: 'error',
          error: error instanceof Error ? error : new Error(String(error)),
        })
      })

    return () => {
      cancelled = true
    }
  }, [])

  return state
}
