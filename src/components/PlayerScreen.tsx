import { Link, useParams } from 'react-router-dom'
import { useSleeperDashboard } from '../hooks/useSleeperDashboard.ts'
import { usePlayers } from '../hooks/usePlayers.ts'
import { usePlayerWeeklyPoints } from '../hooks/usePlayerWeeklyPoints.ts'
import { useUnofficialPlayerStats } from '../hooks/useUnofficialPlayerStats.ts'
import { useUnofficialPlayerGameLog } from '../hooks/useUnofficialPlayerGameLog.ts'
import type { UnofficialPlayerStats, UnofficialPlayerWeekStats } from '../lib/sleeperStatsUnofficial.ts'
import { playerHeadshotUrl, teamLogoUrl } from '../lib/sleeper-api.ts'
import PlayerAvatar from './PlayerAvatar.tsx'
import './PlayerScreen.css'

function PlayerScreen() {
  const { leagueId, rosterId, playerId } = useParams<{
    leagueId: string
    rosterId: string
    playerId: string
  }>()
  const dashboard = useSleeperDashboard(leagueId ?? '')
  const players = usePlayers()
  const weeklyPoints = usePlayerWeeklyPoints(leagueId ?? '', playerId ?? '')
  const season = dashboard.status === 'ready' ? dashboard.data.league.season : undefined
  const unofficialStats = useUnofficialPlayerStats(playerId ?? '', season)
  const gameLog = useUnofficialPlayerGameLog(playerId ?? '', season)

  const backTo = leagueId && rosterId ? `/league/${leagueId}/team/${rosterId}` : '/'

  if (dashboard.status === 'loading' || players.status === 'loading') {
    return <p className="status">Loading player…</p>
  }
  if (dashboard.status === 'error') {
    return (
      <div className="player-screen">
        <BackLink to={backTo} />
        <p className="status status-error">Failed to load league: {dashboard.error.message}</p>
      </div>
    )
  }
  if (players.status === 'error') {
    return (
      <div className="player-screen">
        <BackLink to={backTo} />
        <p className="status status-error">Failed to load players: {players.error.message}</p>
      </div>
    )
  }

  const player = playerId ? players.players[playerId] : undefined

  if (!player) {
    return (
      <div className="player-screen">
        <BackLink to={backTo} />
        <p className="status status-error">Player not found.</p>
      </div>
    )
  }

  const name = player.full_name ?? `${player.first_name} ${player.last_name}`.trim()
  const details = [player.position, player.team].filter(Boolean).join(' — ')
  const imageSrc =
    player.position === 'DEF' && player.team
      ? teamLogoUrl(player.team)
      : playerHeadshotUrl(player.player_id)

  return (
    <div className="player-screen">
      <BackLink to={backTo} />

      <div className="player-header">
        <PlayerAvatar src={imageSrc} label={name} size={80} />
        <div>
          <h1>{name}</h1>
          {details && <p className="muted">{details}</p>}
        </div>
      </div>

      <section>
        <h2>Weekly fantasy points{dashboard.data.league.season && ` (${dashboard.data.league.season})`}</h2>
        {weeklyPoints.status === 'loading' && (
          <p className="status">Loading game history…</p>
        )}
        {weeklyPoints.status === 'error' && (
          <p className="status status-error">
            Failed to load game history: {weeklyPoints.error.message}
          </p>
        )}
        {weeklyPoints.status === 'ready' &&
          (weeklyPoints.weeks.length === 0 ? (
            <p className="muted">No matchup data yet this season.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Week</th>
                  <th>Points</th>
                </tr>
              </thead>
              <tbody>
                {weeklyPoints.weeks.map((week) => (
                  <tr key={week.week}>
                    <td>{week.week}</td>
                    <td>{week.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
      </section>

      <section>
        <h2>Season stats</h2>
        <p className="muted unofficial-note">
          Sourced from an unofficial, undocumented Sleeper endpoint — may be incomplete or
          unavailable.
        </p>
        {unofficialStats.status === 'loading' && <p className="status">Loading stats…</p>}
        {unofficialStats.status === 'unavailable' && (
          <p className="muted">Unofficial stats aren't available for this player.</p>
        )}
        {unofficialStats.status === 'ready' && <StatGrid stats={unofficialStats.stats} />}
      </section>

      <section>
        <h2>Full game log</h2>
        <p className="muted unofficial-note">
          Sourced from an unofficial, undocumented Sleeper endpoint — covers every week this
          player was active in the NFL, not just weeks rostered in this league. May be
          incomplete or unavailable.
        </p>
        {gameLog.status === 'loading' && <p className="status">Loading game log…</p>}
        {gameLog.status === 'unavailable' && (
          <p className="muted">Unofficial game log isn't available for this player.</p>
        )}
        {gameLog.status === 'ready' && (
          <GameLogTable weeks={gameLog.weeks} scoringSettings={dashboard.data.league.scoring_settings} />
        )}
      </section>
    </div>
  )
}

function BackLink({ to }: { to: string }) {
  return (
    <Link to={to} className="back-link">
      ← Back
    </Link>
  )
}

function GameLogTable({
  weeks,
  scoringSettings,
}: {
  weeks: UnofficialPlayerWeekStats[]
  scoringSettings: Record<string, number>
}) {
  const pointsKey = fantasyPointsKey(scoringSettings)

  return (
    <table>
      <thead>
        <tr>
          <th>Week</th>
          <th>Opponent</th>
          <th>Fantasy Pts</th>
        </tr>
      </thead>
      <tbody>
        {weeks.map((week) => {
          const points = week.stats[pointsKey]
          return (
            <tr key={week.week}>
              <td>{week.week}</td>
              <td>{week.opponent ?? '—'}</td>
              <td>{typeof points === 'number' ? points : '—'}</td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

/** Matches the fantasy-points key to this league's scoring type (PPR, Half-PPR, or Standard). */
function fantasyPointsKey(scoringSettings: Record<string, number>): 'pts_ppr' | 'pts_half_ppr' | 'pts_std' {
  const rec = scoringSettings.rec ?? 0
  if (rec >= 1) return 'pts_ppr'
  if (rec > 0) return 'pts_half_ppr'
  return 'pts_std'
}

function StatGrid({ stats }: { stats: UnofficialPlayerStats }) {
  const entries = Object.entries(stats)
    .filter((entry): entry is [string, number] => typeof entry[1] === 'number')
    .sort(([a], [b]) => a.localeCompare(b))

  if (entries.length === 0) {
    return <p className="muted">No stats reported for this player.</p>
  }

  return (
    <dl className="stat-grid">
      {entries.map(([key, value]) => (
        <div key={key} className="stat-cell">
          <dt>{key}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export default PlayerScreen
