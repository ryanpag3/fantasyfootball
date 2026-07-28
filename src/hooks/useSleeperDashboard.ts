import { useEffect, useState } from 'react'
import { league, leagueId } from '../lib/config.ts'
import {
  sleeper,
  type BracketMatchup,
  type Draft,
  type DraftPick,
  type League,
  type LeagueUser,
  type Matchup,
  type PlayerMap,
  type Roster,
  type SleeperUser,
  type SportState,
  type TradedPick,
  type Transaction,
  type TrendingPlayer,
} from '../lib/sleeper-api.ts'

/**
 * The sample league's season is long over, so matchups and transactions are
 * pulled from a fixed historical week rather than whatever week it is now.
 */
const DEMO_WEEK = 1

export interface DashboardData {
  state: SportState
  league: League
  users: LeagueUser[]
  rosters: Roster[]
  matchups: Matchup[]
  winnersBracket: BracketMatchup[]
  losersBracket: BracketMatchup[]
  transactions: Transaction[]
  tradedPicks: TradedPick[]
  drafts: Draft[]
  draft: Draft | null
  draftPicks: DraftPick[]
  draftTradedPicks: TradedPick[]
  trendingAdds: TrendingPlayer[]
  trendingDrops: TrendingPlayer[]
  samplePlayers: PlayerMap
  sampleUser: SleeperUser | null
  sampleUserLeagues: League[]
  sampleUserDrafts: Draft[]
}

export type DashboardState =
  | { status: 'loading' }
  | { status: 'error'; error: Error }
  | { status: 'ready'; data: DashboardData }

export function useSleeperDashboard(): DashboardState {
  const [state, setState] = useState<DashboardState>({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    load(signal)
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
  }, [])

  return state
}

async function load(signal: AbortSignal): Promise<DashboardData> {
  const [
    nflState,
    leagueInfo,
    users,
    rosters,
    matchups,
    winnersBracket,
    losersBracket,
    transactions,
    tradedPicks,
    drafts,
    trendingAdds,
    trendingDrops,
    samplePlayers,
  ] = await Promise.all([
    sleeper.getState({ signal }),
    league.get({ signal }),
    league.getUsers({ signal }),
    league.getRosters({ signal }),
    league.getMatchups(DEMO_WEEK, { signal }),
    league.getWinnersBracket({ signal }),
    league.getLosersBracket({ signal }),
    league.getTransactions(DEMO_WEEK, { signal }),
    league.getTradedPicks({ signal }),
    league.getDrafts({ signal }),
    sleeper.getTrendingPlayers('add', { limit: 5, signal }),
    sleeper.getTrendingPlayers('drop', { limit: 5, signal }),
    sleeper.getAllPlayers({ position: 'QB', signal }),
  ])

  if (!leagueInfo) {
    throw new Error(`Sleeper league ${leagueId} was not found`)
  }

  const draftId = drafts[0]?.draft_id ?? leagueInfo.draft_id
  const [draft, draftPicks, draftTradedPicks] = draftId
    ? await Promise.all([
        sleeper.getDraft(draftId, { signal }),
        sleeper.getDraftPicks(draftId, { signal }),
        sleeper.getDraftTradedPicks(draftId, { signal }),
      ])
    : [null, [], []]

  const sampleUserId = users[0]?.user_id ?? null
  const [sampleUser, sampleUserLeagues, sampleUserDrafts] = sampleUserId
    ? await Promise.all([
        sleeper.getUser(sampleUserId, { signal }),
        sleeper.getLeaguesForUser(sampleUserId, leagueInfo.season, { signal }),
        sleeper.getDraftsForUser(sampleUserId, leagueInfo.season, { signal }),
      ])
    : [null, [], []]

  return {
    state: nflState,
    league: leagueInfo,
    users,
    rosters,
    matchups,
    winnersBracket,
    losersBracket,
    transactions,
    tradedPicks,
    drafts,
    draft,
    draftPicks,
    draftTradedPicks,
    trendingAdds,
    trendingDrops,
    samplePlayers,
    sampleUser,
    sampleUserLeagues,
    sampleUserDrafts,
  }
}
