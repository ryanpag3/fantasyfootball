import type { ReactNode } from 'react'
import type { League } from '../lib/sleeper-api.ts'
import { avatarUrl } from '../lib/sleeper-api.ts'
import type { DashboardState } from '../hooks/useSleeperDashboard.ts'
import type { LeagueHistoryState } from '../hooks/useLeagueHistory.ts'
import './Header.css'

interface HeaderProps {
  dashboard: DashboardState
  history: LeagueHistoryState
  selectedLeagueId: string
  onSelectLeagueId: (leagueId: string) => void
}

function Header({ dashboard, history, selectedLeagueId, onSelectLeagueId }: HeaderProps) {
  const years = history.status === 'ready' ? history.years : []

  return (
    <header className="dashboard-header">
      <div className="league-banner">
        <div className="league-identity">
          <div className="league-identity-header">
            {dashboard.status === 'ready' && dashboard.data.league.avatar && (
              <img
                src={avatarUrl(dashboard.data.league.avatar)}
                alt=""
                width={64}
                height={64}
                className="league-avatar"
              />
            )}
            <h1>
              {dashboard.status === 'ready' ? dashboard.data.league.name : 'Sleeper league'}
            </h1>
          </div>
          {dashboard.status === 'ready' && <LeagueRules league={dashboard.data.league} />}
        </div>
        <div className="year-picker">
          <label htmlFor="season-select">Season</label>
          <select
            id="season-select"
            value={selectedLeagueId}
            onChange={(event) => onSelectLeagueId(event.target.value)}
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
      </div>

      {dashboard.status === 'loading' && <p className="status">Loading league data…</p>}
      {dashboard.status === 'error' && (
        <p className="status status-error">
          Failed to load Sleeper data: {dashboard.error.message}
        </p>
      )}
    </header>
  )
}

function LeagueRules({ league }: { league: League }) {
  const rules: Array<[string, ReactNode]> = [
    ['Status', league.status],
    ['Teams', league.total_rosters],
    ['Scoring', describeScoring(league.scoring_settings)],
  ]
  if (typeof league.settings.playoff_teams === 'number') {
    rules.push(['Playoff teams', league.settings.playoff_teams])
  }
  rules.push(['Roster', summarizeRosterPositions(league.roster_positions)])

  return (
    <ul className="rules-list">
      {rules.map(([label, value]) => (
        <li key={label}>
          <span className="rule-label">{label}</span>
          <span className="rule-value">{value}</span>
        </li>
      ))}
    </ul>
  )
}

function describeScoring(scoring: Record<string, number>): string {
  const rec = scoring.rec ?? 0
  if (rec >= 1) return 'PPR'
  if (rec > 0) return 'Half-PPR'
  return 'Standard'
}

function summarizeRosterPositions(positions: string[]): string {
  const counts = new Map<string, number>()
  for (const position of positions) {
    counts.set(position, (counts.get(position) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([position, count]) => (count > 1 ? `${position} ×${count}` : position))
    .join(', ')
}

export default Header
