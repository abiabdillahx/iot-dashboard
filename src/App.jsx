import { useCallback, useMemo, useState } from 'react'
import { clearSession, createTbClient, loadSession } from './api/thingsboard'
import { createDemoClient } from './api/demo'
import { ToastProvider } from './components/Toast'
import Login from './components/Login'
import Dashboard from './components/Dashboard'

export default function App() {
  const [session, setSession] = useState(() => loadSession())
  const [demo, setDemo] = useState(false)

  const logout = useCallback(() => {
    clearSession()
    setSession(null)
    setDemo(false)
  }, [])

  const api = useMemo(() => {
    if (demo) return createDemoClient()
    if (session) return createTbClient(session, logout)
    return null
  }, [demo, session, logout])

  return (
    <ToastProvider>
      {api ? (
        <Dashboard api={api} onLogout={logout} />
      ) : (
        <Login onLogin={setSession} onDemo={() => setDemo(true)} />
      )}
    </ToastProvider>
  )
}
