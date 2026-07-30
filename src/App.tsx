import { useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import { leagueId } from './lib/config.ts'
import { useSleeperDashboard, type DashboardState } from './hooks/useSleeperDashboard.ts'
import { useLeagueHistory, type LeagueHistoryState } from './hooks/useLeagueHistory.ts'
import Header from './components/Header.tsx'
import Teams from './components/Teams.tsx'
import RosterScreen from './components/RosterScreen.tsx'
import PlayerScreen from './components/PlayerScreen.tsx'
import './App.css'

function App() {
  const [selectedLeagueId, setSelectedLeagueId] = useState(leagueId)
  const history = useLeagueHistory(leagueId)
  const dashboard = useSleeperDashboard(selectedLeagueId)

  return (
    <div className="dashboard">
      <Routes>
        <Route
          path="/"
          element={
            <Home
              dashboard={dashboard}
              history={history}
              selectedLeagueId={selectedLeagueId}
              onSelectLeagueId={setSelectedLeagueId}
            />
          }
        />
        <Route path="/league/:leagueId/team/:rosterId" element={<RosterScreen />} />
        <Route
          path="/league/:leagueId/team/:rosterId/player/:playerId"
          element={<PlayerScreen />}
        />
      </Routes>
    </div>
  )
}

interface HomeProps {
  dashboard: DashboardState
  history: LeagueHistoryState
  selectedLeagueId: string
  onSelectLeagueId: (leagueId: string) => void
}

function Home({ dashboard, history, selectedLeagueId, onSelectLeagueId }: HomeProps) {
  return (
    <>
      <Header
        dashboard={dashboard}
        history={history}
        selectedLeagueId={selectedLeagueId}
        onSelectLeagueId={onSelectLeagueId}
      />

      {dashboard.status === 'ready' && (
        <Teams
          leagueId={selectedLeagueId}
          rosters={dashboard.data.rosters}
          users={dashboard.data.users}
        />
      )}
    </>
  )
}

export default App
