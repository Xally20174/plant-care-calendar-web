import { useMemo, useState } from 'react'
import { CareApiClient } from './api/client'
import ServerConnect from './components/ServerConnect'
import Workspace from './components/Workspace'
import { loadServerUrl, saveServerUrl } from './lib/serverUrl'

function App() {
  const [serverUrl, setServerUrl] = useState<string | null>(() => loadServerUrl())
  const [changingServer, setChangingServer] = useState(false)
  const client = useMemo(() => (serverUrl ? new CareApiClient(serverUrl) : null), [serverUrl])

  function handleConnected(url: string) {
    saveServerUrl(url)
    setServerUrl(url)
    setChangingServer(false)
  }

  const showWorkspace = client !== null && serverUrl !== null && !changingServer

  return (
    <div className="app">
      <header className="app-header">
        <h1>Календарь ухода за растениями</h1>
        <p className="app-subtitle">Полив, подкормка и разовые задачи комнатных растений</p>
      </header>
      <main className="app-main">
        {showWorkspace ? (
          <Workspace
            client={client}
            serverUrl={serverUrl}
            onChangeServer={() => setChangingServer(true)}
          />
        ) : (
          <ServerConnect initialUrl={serverUrl} onConnected={handleConnected} />
        )}
      </main>
    </div>
  )
}

export default App
