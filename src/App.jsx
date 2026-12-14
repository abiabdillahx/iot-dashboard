import { useCallback, useMemo, useState } from 'react'
import { clearSession, createTbClient, loadSession } from './api/thingsboard'
import { ToastProvider } from './components/Toast'
import Login from './components/Login'
import Dashboard from './components/Dashboard'

export default function App() {
  const [session, setSession] = useState(() => loadSession())

  const logout = useCallback(() => {
    clearSession()
    setSession(null)
  }, [])

  const api = useMemo(() => {
    if (session) return createTbClient(session, logout)
    return null
  }, [session, logout])

  return (
    <ToastProvider>
      {api ? (
        <Dashboard api={api} onLogout={logout} />
      ) : (
        <Login onLogin={setSession} />
      )}
    </ToastProvider>
  )
}
