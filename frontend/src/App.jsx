import { useCallback, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Nav from './components/Nav'
import ErrorBoundary from './components/ErrorBoundary'
import Home from './pages/Home'
import Auth from './pages/Auth'
import Library from './pages/Library'
import LiveSession from './pages/LiveSession'
import Dashboard from './pages/Dashboard'
import History from './pages/History'
import { getCurrentUser } from './lib/store'

const PAGE_TITLES = {
  '/': 'RehabAssist — Vision Based Rehabilitation Assistance',
  '/exercises': 'Exercise Library · RehabAssist',
  '/login': 'Log in · RehabAssist',
  '/register': 'Create account · RehabAssist',
  '/session': 'Live Session · RehabAssist',
  '/dashboard': 'Dashboard · RehabAssist',
  '/history': 'History · RehabAssist',
}
const DEFAULT_TITLE = PAGE_TITLES['/']

function PageTitle() {
  const { pathname } = useLocation()
  useEffect(() => {
    document.title = PAGE_TITLES[pathname] ?? DEFAULT_TITLE
  }, [pathname])
  return null
}

function Protected({ user, children }) {
  if (!user) return <Navigate to="/login" replace />
  return children
}

function GuestOnly({ user, children }) {
  if (user) return <Navigate to="/dashboard" replace />
  return children
}

export default function App() {
  const [user, setUser] = useState(() => getCurrentUser())
  const refreshUser = useCallback(() => setUser(getCurrentUser()), [])
  const clearUser = useCallback(() => setUser(null), [])

  return (
    <>
      <PageTitle />
      <Nav user={user} onLogout={clearUser} />
      <ErrorBoundary>
        <Routes>
          <Route path="/" element={<Home user={user} />} />
          <Route path="/exercises" element={<Library />} />
          <Route
            path="/login"
            element={<GuestOnly user={user}><Auth mode="login" onAuth={refreshUser} /></GuestOnly>}
          />
          <Route
            path="/register"
            element={<GuestOnly user={user}><Auth mode="register" onAuth={refreshUser} /></GuestOnly>}
          />
          <Route
            path="/session"
            element={<Protected user={user}><LiveSession user={user} /></Protected>}
          />
          <Route
            path="/dashboard"
            element={<Protected user={user}><Dashboard user={user} /></Protected>}
          />
          <Route
            path="/history"
            element={<Protected user={user}><History user={user} /></Protected>}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ErrorBoundary>
      <footer className="site-footer">
        <div className="container cols">
          <div>
            <strong>RehabAssist</strong> — Vision Based Rehabilitation Assistance<br />
            <span>An AI physiotherapy assistant for guided home exercise.</span>
          </div>
          <div>
            Lahore Garrison University · Department of Computer Science<br />
            <span>Final Year Project — SDG 3 · SDG 9</span>
          </div>
        </div>
      </footer>
    </>
  )
}
