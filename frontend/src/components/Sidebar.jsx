import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import LogoMark from './LogoMark'
import { logoutUser } from '../lib/store'

const LINKS = [
  { to: '/dashboard', label: 'Dashboard', icon: '▦' },
  { to: '/session', label: 'Live Session', icon: '◎' },
  { to: '/exercises', label: 'Exercise Library', icon: '▤' },
  { to: '/history', label: 'History', icon: '↺' },
]

// Navy sidebar for the logged-in pages. On small screens it hides
// behind the top bar and slides in as an overlay.
export default function Sidebar({ user, onLogout }) {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const close = () => setOpen(false)

  const handleLogout = () => {
    logoutUser()
    onLogout()
    close()
    navigate('/')
  }

  return (
    <>
      <div className="sb-topbar">
        <button
          type="button"
          className="sb-toggle"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? '✕' : '☰'}
        </button>
        <Link to="/dashboard" className="sb-topbar-logo" onClick={close}>
          <LogoMark size={28} />
          <span>RehabAssist</span>
        </Link>
      </div>

      {open && <div className="sb-scrim" onClick={close} aria-hidden="true" />}

      <aside className={`sidebar${open ? ' open' : ''}`}>
        <Link to="/dashboard" className="sb-logo" onClick={close}>
          <LogoMark size={36} />
          <span>RehabAssist</span>
        </Link>

        <p className="sb-label">Workspace</p>
        <nav className="sb-nav" aria-label="Workspace">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} onClick={close}>
              <span className="sb-icon" aria-hidden="true">{l.icon}</span>
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="sb-user">
          <div className="sb-chip">
            <span className="sb-avatar" aria-hidden="true">{user.name.charAt(0).toUpperCase()}</span>
            <span className="sb-who">
              <span className="sb-name" title={user.email}>{user.name}</span>
              <span className="sb-role">Member</span>
            </span>
          </div>
          <button type="button" className="sb-logout" onClick={handleLogout}>
            <span aria-hidden="true">↩</span> Log out
          </button>
        </div>
      </aside>
    </>
  )
}
