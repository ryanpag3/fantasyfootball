import { Link } from 'react-router-dom'
import type { LeagueUser, Roster } from '../lib/sleeper-api.ts'
import { avatarUrl } from '../lib/sleeper-api.ts'
import { initials } from '../lib/initials.ts'
import './Teams.css'

interface TeamsProps {
  leagueId: string
  rosters: Roster[]
  users: LeagueUser[]
}

function Teams({ leagueId, rosters, users }: TeamsProps) {
  const usersById = new Map(users.map((user) => [user.user_id, user]))

  return (
    <section className="teams">
      <h2>Teams</h2>
      <ul className="team-list">
        {rosters.map((roster) => {
          const owner = roster.owner_id ? usersById.get(roster.owner_id) : undefined
          const avatarId = owner?.metadata?.avatar || owner?.avatar || null
          const teamName =
            owner?.metadata?.team_name || owner?.display_name || `Team ${roster.roster_id}`

          return (
            <li key={roster.roster_id} className="team-card">
              <Link to={`/league/${leagueId}/team/${roster.roster_id}`} className="team-link">
                {avatarId ? (
                  <img
                    src={avatarUrl(avatarId)}
                    alt=""
                    width={64}
                    height={64}
                    className="team-avatar"
                  />
                ) : (
                  <div className="team-avatar team-avatar-placeholder" aria-hidden="true">
                    {initials(teamName)}
                  </div>
                )}
                <div className="team-name">{teamName}</div>
              </Link>
              <div className="team-owner">
                {owner ? (owner.username ? `@${owner.username}` : owner.display_name) : 'No owner'}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export default Teams
