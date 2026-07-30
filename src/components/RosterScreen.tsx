import { Link, useParams } from 'react-router-dom'
import { useSleeperDashboard } from '../hooks/useSleeperDashboard.ts'
import { usePlayers, type PlayersState } from '../hooks/usePlayers.ts'
import type { Player } from '../lib/sleeper-api.ts'
import { playerHeadshotUrl, teamLogoUrl } from '../lib/sleeper-api.ts'
import PlayerAvatar from './PlayerAvatar.tsx'
import './RosterScreen.css'

const BENCH_LIKE_POSITIONS = new Set(['BN', 'IR', 'TAXI'])

function RosterScreen() {
  const { leagueId, rosterId } = useParams<{ leagueId: string; rosterId: string }>()
  const dashboard = useSleeperDashboard(leagueId ?? '')
  const players = usePlayers()

  if (dashboard.status === 'loading') {
    return <p className="status">Loading roster…</p>
  }
  if (dashboard.status === 'error') {
    return (
      <div className="roster-screen">
        <BackLink />
        <p className="status status-error">Failed to load league: {dashboard.error.message}</p>
      </div>
    )
  }

  const { league, rosters, users } = dashboard.data
  const roster = rosters.find((r) => String(r.roster_id) === rosterId)

  if (!roster) {
    return (
      <div className="roster-screen">
        <BackLink />
        <p className="status status-error">Team not found in {league.name}.</p>
      </div>
    )
  }

  const owner = roster.owner_id ? users.find((u) => u.user_id === roster.owner_id) : undefined
  const teamName = owner?.metadata?.team_name || owner?.display_name || `Team ${roster.roster_id}`

  const starterIds = roster.starters ?? []
  const starterSlots = league.roster_positions.filter((pos) => !BENCH_LIKE_POSITIONS.has(pos))
  const starterIdSet = new Set(starterIds)
  const benchIds = (roster.players ?? []).filter((id) => !starterIdSet.has(id))

  return (
    <div className="roster-screen">
      <BackLink />
      <h1>{teamName}</h1>
      <p className="muted">{league.name}</p>

      <section>
        <h2>Starters</h2>
        <PlayerRows
          leagueId={leagueId ?? ''}
          rosterId={rosterId ?? ''}
          ids={starterIds}
          slots={starterSlots}
          players={players}
          emptyMessage="No starting lineup set."
        />
      </section>

      <section>
        <h2>Bench</h2>
        <PlayerRows
          leagueId={leagueId ?? ''}
          rosterId={rosterId ?? ''}
          ids={benchIds}
          players={players}
          emptyMessage="No bench players."
        />
      </section>
    </div>
  )
}

function BackLink() {
  return (
    <Link to="/" className="back-link">
      ← Back to teams
    </Link>
  )
}

interface PlayerRowsProps {
  leagueId: string
  rosterId: string
  ids: string[]
  players: PlayersState
  slots?: string[]
  emptyMessage: string
}

function PlayerRows({ leagueId, rosterId, ids, players, slots, emptyMessage }: PlayerRowsProps) {
  if (ids.length === 0) return <p className="muted">{emptyMessage}</p>
  if (players.status === 'loading') return <p className="status">Loading players…</p>
  if (players.status === 'error') {
    return (
      <p className="status status-error">Failed to load players: {players.error.message}</p>
    )
  }

  return (
    <ul className="player-list">
      {ids.map((playerId, index) => (
        <li key={`${playerId}-${index}`}>
          {slots && <span className="slot">{slots[index] ?? 'FLEX'}</span>}
          <PlayerRow
            leagueId={leagueId}
            rosterId={rosterId}
            playerId={playerId}
            player={players.players[playerId]}
          />
        </li>
      ))}
    </ul>
  )
}

function PlayerRow({
  leagueId,
  rosterId,
  playerId,
  player,
}: {
  leagueId: string
  rosterId: string
  playerId: string
  player: Player | undefined
}) {
  const playerLink = `/league/${leagueId}/team/${rosterId}/player/${playerId}`

  if (!player) {
    return (
      <span className="player-row">
        <PlayerAvatar src="" label="?" />
        <Link to={playerLink}>{playerId}</Link>
      </span>
    )
  }

  const name = player.full_name ?? `${player.first_name} ${player.last_name}`.trim()
  const details = [player.position, player.team].filter(Boolean).join(' — ')
  const imageSrc =
    player.position === 'DEF' && player.team
      ? teamLogoUrl(player.team)
      : playerHeadshotUrl(player.player_id)

  return (
    <span className="player-row">
      <PlayerAvatar src={imageSrc} label={name} />
      <Link to={playerLink}>
        {name}
        {details && ` — ${details}`}
      </Link>
    </span>
  )
}

export default RosterScreen
