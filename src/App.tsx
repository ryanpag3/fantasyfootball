import { useState } from 'react'
import { leagueId } from './lib/config.ts'
import { useSleeperDashboard } from './hooks/useSleeperDashboard.ts'
import { useLeagueHistory } from './hooks/useLeagueHistory.ts'
import Header from './components/Header.tsx'
import Teams from './components/Teams.tsx'
import './App.css'

function App() {
  const [selectedLeagueId, setSelectedLeagueId] = useState(leagueId)
  const history = useLeagueHistory(leagueId)
  const dashboard = useSleeperDashboard(selectedLeagueId)

  return (
    <div className="dashboard">
      <Header
        dashboard={dashboard}
        history={history}
        selectedLeagueId={selectedLeagueId}
        onSelectLeagueId={setSelectedLeagueId}
      />

      {dashboard.status === 'ready' && (
        <Teams rosters={dashboard.data.rosters} users={dashboard.data.users} />
      )}
    </div>
  )
}

export default App
