import { useState, type ReactNode } from 'react'
import { isConfiguredLeagueId, leagueId } from './lib/config.ts'
import type {
  BracketMatchup,
  Draft,
  DraftPick,
  LeagueUser,
  Matchup,
  Roster,
  TradedPick,
  Transaction,
  TrendingPlayer,
} from './lib/sleeper-api.ts'
import { avatarThumbUrl } from './lib/sleeper-api.ts'
import { useSleeperDashboard, type DashboardData } from './hooks/useSleeperDashboard.ts'
import { useLeagueHistory } from './hooks/useLeagueHistory.ts'
import './App.css'

function App() {
  const [selectedLeagueId, setSelectedLeagueId] = useState(leagueId)
  const history = useLeagueHistory(leagueId)
  const dashboard = useSleeperDashboard(selectedLeagueId)
  const years = history.status === 'ready' ? history.years : []

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <h1>Sleeper API dashboard</h1>
        <p>
          A tour of every <code>src/lib/sleeper-api.ts</code> endpoint, rendered from{' '}
          league <code>{leagueId}</code>
          {!isConfiguredLeagueId && (
            <>
              {' '}
              — a public sample league. Set <code>VITE_SLEEPER_LEAGUE_ID</code> to load
              your own.
            </>
          )}
        </p>
        <div className="year-picker">
          <label htmlFor="season-select">Season</label>
          <select
            id="season-select"
            value={selectedLeagueId}
            onChange={(event) => setSelectedLeagueId(event.target.value)}
            disabled={years.length <= 1}
          >
            {years.length > 0 ? (
              years.map((year) => (
                <option key={year.leagueId} value={year.leagueId}>
                  {year.season}
                </option>
              ))
            ) : (
              <option value={selectedLeagueId}>
                {dashboard.status === 'ready' ? dashboard.data.league.season : '…'}
              </option>
            )}
          </select>
          {history.status === 'error' && (
            <span className="status-error">
              Couldn't load season history: {history.error.message}
            </span>
          )}
        </div>
      </header>

      {dashboard.status === 'loading' && (
        <p className="status">Loading league data…</p>
      )}
      {dashboard.status === 'error' && (
        <p className="status status-error">
          Failed to load Sleeper data: {dashboard.error.message}
        </p>
      )}
      {dashboard.status === 'ready' && <Dashboard data={dashboard.data} />}
    </div>
  )
}

interface EndpointCardProps {
  title: string
  endpoint: string
  children: ReactNode
}

function EndpointCard({ title, endpoint, children }: EndpointCardProps) {
  return (
    <section className="card">
      <div className="card-header">
        <h2>{title}</h2>
        <code className="endpoint">{endpoint}</code>
      </div>
      {children}
    </section>
  )
}

function Dashboard({ data }: { data: DashboardData }) {
  const teamNameByRosterId = buildTeamNameMap(data.rosters, data.users)

  return (
    <div className="card-grid">
      <EndpointCard title="NFL state" endpoint="GET /state/nfl">
        <dl className="kv">
          <dt>Season</dt>
          <dd>
            {data.state.season} ({data.state.season_type})
          </dd>
          <dt>Week</dt>
          <dd>{data.state.week}</dd>
          <dt>Display week</dt>
          <dd>{data.state.display_week}</dd>
        </dl>
      </EndpointCard>

      <EndpointCard title="League" endpoint={`GET /league/${data.league.league_id}`}>
        <dl className="kv">
          <dt>Name</dt>
          <dd>{data.league.name}</dd>
          <dt>Status</dt>
          <dd>{data.league.status}</dd>
          <dt>Season</dt>
          <dd>{data.league.season}</dd>
          <dt>Teams</dt>
          <dd>{data.league.total_rosters}</dd>
          <dt>Roster positions</dt>
          <dd>{data.league.roster_positions.join(', ')}</dd>
        </dl>
      </EndpointCard>

      <EndpointCard
        title="Standings"
        endpoint={`GET /league/${data.league.league_id}/rosters + /users`}
      >
        <table>
          <thead>
            <tr>
              <th>Team</th>
              <th>Owner</th>
              <th>W-L-T</th>
              <th>PF</th>
            </tr>
          </thead>
          <tbody>
            {[...data.rosters]
              .sort((a, b) => b.settings.wins - a.settings.wins)
              .map((roster) => {
                const owner = data.users.find((u) => u.user_id === roster.owner_id)
                return (
                  <tr key={roster.roster_id}>
                    <td>{teamNameByRosterId.get(roster.roster_id)}</td>
                    <td>{owner?.display_name ?? '—'}</td>
                    <td>
                      {roster.settings.wins}-{roster.settings.losses}-
                      {roster.settings.ties}
                    </td>
                    <td>{roster.settings.fpts}</td>
                  </tr>
                )
              })}
          </tbody>
        </table>
      </EndpointCard>

      <EndpointCard
        title="Week 1 matchups"
        endpoint={`GET /league/${data.league.league_id}/matchups/1`}
      >
        <MatchupsTable matchups={data.matchups} teamNameByRosterId={teamNameByRosterId} />
      </EndpointCard>

      <EndpointCard
        title="Winners bracket"
        endpoint={`GET /league/${data.league.league_id}/winners_bracket`}
      >
        <BracketTable
          bracket={data.winnersBracket}
          teamNameByRosterId={teamNameByRosterId}
        />
      </EndpointCard>

      <EndpointCard
        title="Losers bracket"
        endpoint={`GET /league/${data.league.league_id}/losers_bracket`}
      >
        <BracketTable
          bracket={data.losersBracket}
          teamNameByRosterId={teamNameByRosterId}
        />
      </EndpointCard>

      <EndpointCard
        title="Week 1 transactions"
        endpoint={`GET /league/${data.league.league_id}/transactions/1`}
      >
        <TransactionsTable
          transactions={data.transactions}
          teamNameByRosterId={teamNameByRosterId}
        />
      </EndpointCard>

      <EndpointCard
        title="Traded picks"
        endpoint={`GET /league/${data.league.league_id}/traded_picks`}
      >
        <TradedPicksTable picks={data.tradedPicks} teamNameByRosterId={teamNameByRosterId} />
      </EndpointCard>

      <EndpointCard title="Draft" endpoint={`GET /league/${data.league.league_id}/drafts + /draft/{id}`}>
        <DraftCard draft={data.draft} drafts={data.drafts} picks={data.draftPicks} />
      </EndpointCard>

      <EndpointCard
        title="Draft traded picks"
        endpoint="GET /draft/{id}/traded_picks"
      >
        <TradedPicksTable
          picks={data.draftTradedPicks}
          teamNameByRosterId={teamNameByRosterId}
        />
      </EndpointCard>

      <EndpointCard
        title="Trending players"
        endpoint="GET /players/nfl/trending/add + /drop"
      >
        <div className="trending-columns">
          <TrendingList label="Most added" players={data.trendingAdds} />
          <TrendingList label="Most dropped" players={data.trendingDrops} />
        </div>
      </EndpointCard>

      <EndpointCard title="Players" endpoint="GET /players/nfl?position=QB">
        <p className="muted">{Object.keys(data.samplePlayers).length} quarterbacks</p>
        <ul className="player-list">
          {Object.values(data.samplePlayers)
            .slice(0, 5)
            .map((player) => (
              <li key={player.player_id}>
                {player.first_name} {player.last_name}
                {player.team ? ` — ${player.team}` : ''}
              </li>
            ))}
        </ul>
      </EndpointCard>

      <EndpointCard
        title="Sample user"
        endpoint="GET /user/{id} + /leagues + /drafts"
      >
        {data.sampleUser ? (
          <>
            <div className="user-profile">
              {data.sampleUser.avatar && (
                <img
                  src={avatarThumbUrl(data.sampleUser.avatar)}
                  alt=""
                  width={32}
                  height={32}
                  className="avatar"
                />
              )}
              <div>
                <strong>{data.sampleUser.display_name}</strong>
                {data.sampleUser.username && <div className="muted">@{data.sampleUser.username}</div>}
              </div>
            </div>
            <dl className="kv">
              <dt>Leagues this season</dt>
              <dd>{data.sampleUserLeagues.length}</dd>
              <dt>Drafts this season</dt>
              <dd>{data.sampleUserDrafts.length}</dd>
            </dl>
          </>
        ) : (
          <p className="muted">No league members to look up.</p>
        )}
      </EndpointCard>
    </div>
  )
}

function buildTeamNameMap(rosters: Roster[], users: LeagueUser[]): Map<number, string> {
  const usersById = new Map(users.map((user) => [user.user_id, user]))
  const map = new Map<number, string>()
  for (const roster of rosters) {
    const owner = roster.owner_id ? usersById.get(roster.owner_id) : undefined
    const name =
      owner?.metadata?.team_name ?? owner?.display_name ?? `Team ${roster.roster_id}`
    map.set(roster.roster_id, name)
  }
  return map
}

function teamName(map: Map<number, string>, rosterId: number | null): string {
  if (rosterId === null) return 'TBD'
  return map.get(rosterId) ?? `Team ${rosterId}`
}

function MatchupsTable({
  matchups,
  teamNameByRosterId,
}: {
  matchups: Matchup[]
  teamNameByRosterId: Map<number, string>
}) {
  if (matchups.length === 0) return <p className="muted">No matchup data for week 1.</p>

  const byMatchupId = new Map<number | null, Matchup[]>()
  for (const matchup of matchups) {
    const group = byMatchupId.get(matchup.matchup_id) ?? []
    group.push(matchup)
    byMatchupId.set(matchup.matchup_id, group)
  }

  return (
    <table>
      <thead>
        <tr>
          <th>Matchup</th>
          <th>Team</th>
          <th>Points</th>
        </tr>
      </thead>
      <tbody>
        {[...byMatchupId.entries()].map(([matchupId, teams]) =>
          teams.map((team, index) => (
            <tr key={`${matchupId}-${team.roster_id}`}>
              {index === 0 && <td rowSpan={teams.length}>{matchupId ?? '—'}</td>}
              <td>{teamName(teamNameByRosterId, team.roster_id)}</td>
              <td>{team.points}</td>
            </tr>
          )),
        )}
      </tbody>
    </table>
  )
}

function BracketTable({
  bracket,
  teamNameByRosterId,
}: {
  bracket: BracketMatchup[]
  teamNameByRosterId: Map<number, string>
}) {
  if (bracket.length === 0) return <p className="muted">No playoff bracket yet.</p>

  return (
    <table>
      <thead>
        <tr>
          <th>Round</th>
          <th>Team 1</th>
          <th>Team 2</th>
          <th>Winner</th>
        </tr>
      </thead>
      <tbody>
        {bracket.map((game) => (
          <tr key={game.m}>
            <td>{game.r}</td>
            <td>{teamName(teamNameByRosterId, game.t1)}</td>
            <td>{teamName(teamNameByRosterId, game.t2)}</td>
            <td>{game.w === null ? '—' : teamName(teamNameByRosterId, game.w)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

const TRANSACTIONS_SHOWN = 5

function TransactionsTable({
  transactions,
  teamNameByRosterId,
}: {
  transactions: Transaction[]
  teamNameByRosterId: Map<number, string>
}) {
  if (transactions.length === 0) return <p className="muted">No transactions this week.</p>

  return (
    <>
      <table>
        <thead>
          <tr>
            <th>Type</th>
            <th>Status</th>
            <th>Teams</th>
            <th>Adds</th>
            <th>Drops</th>
          </tr>
        </thead>
        <tbody>
          {transactions.slice(0, TRANSACTIONS_SHOWN).map((tx) => (
            <tr key={tx.transaction_id}>
              <td>{tx.type}</td>
              <td>{tx.status}</td>
              <td>{tx.roster_ids.map((id) => teamName(teamNameByRosterId, id)).join(', ')}</td>
              <td>{Object.keys(tx.adds ?? {}).length}</td>
              <td>{Object.keys(tx.drops ?? {}).length}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {transactions.length > TRANSACTIONS_SHOWN && (
        <p className="muted">
          +{transactions.length - TRANSACTIONS_SHOWN} more this week
        </p>
      )}
    </>
  )
}

function TradedPicksTable({
  picks,
  teamNameByRosterId,
}: {
  picks: TradedPick[]
  teamNameByRosterId: Map<number, string>
}) {
  if (picks.length === 0) return <p className="muted">No traded picks.</p>

  return (
    <table>
      <thead>
        <tr>
          <th>Season</th>
          <th>Round</th>
          <th>From</th>
          <th>To</th>
        </tr>
      </thead>
      <tbody>
        {picks.map((pick, index) => (
          <tr key={`${pick.season}-${pick.round}-${pick.roster_id}-${index}`}>
            <td>{pick.season}</td>
            <td>{pick.round}</td>
            <td>{teamName(teamNameByRosterId, pick.previous_owner_id)}</td>
            <td>{teamName(teamNameByRosterId, pick.owner_id)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

const DRAFT_PICKS_SHOWN = 10

function DraftCard({
  draft,
  drafts,
  picks,
}: {
  draft: Draft | null
  drafts: Draft[]
  picks: DraftPick[]
}) {
  if (!draft) return <p className="muted">No draft found for this league.</p>

  return (
    <>
      <dl className="kv">
        <dt>Type</dt>
        <dd>{draft.type}</dd>
        <dt>Status</dt>
        <dd>{draft.status}</dd>
        <dt>Drafts this league</dt>
        <dd>{drafts.length}</dd>
      </dl>
      <table>
        <thead>
          <tr>
            <th>Pick</th>
            <th>Round</th>
            <th>Player</th>
            <th>Pos</th>
          </tr>
        </thead>
        <tbody>
          {picks.slice(0, DRAFT_PICKS_SHOWN).map((pick) => (
            <tr key={pick.pick_no}>
              <td>{pick.pick_no}</td>
              <td>{pick.round}</td>
              <td>
                {pick.metadata.first_name} {pick.metadata.last_name}
              </td>
              <td>{pick.metadata.position}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {picks.length > DRAFT_PICKS_SHOWN && (
        <p className="muted">+{picks.length - DRAFT_PICKS_SHOWN} more picks</p>
      )}
    </>
  )
}

function TrendingList({ label, players }: { label: string; players: TrendingPlayer[] }) {
  return (
    <div>
      <h3>{label}</h3>
      <ol className="trending-list">
        {players.map((player) => (
          <li key={player.player_id}>
            player <code>{player.player_id}</code> — {player.count}
          </li>
        ))}
      </ol>
    </div>
  )
}

export default App
