import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import LogoMark from './LogoMark'
import { logoutUser } from '../lib/store'

export default function Nav({ user, onLogout }) {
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
    <header className="site-header">
      <div className="container nav-wrap">
        <Link to="/" className="logo" onClick={close}>
          <LogoMark size={32} />
          <span className="logo-text">Rehab<em>Assist</em></span>
        </Link>
        <button
          type="button"
          className="nav-toggle"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? '✕' : '☰'}
        </button>
        <nav className={`main-nav${open ? ' open' : ''}`} aria-label="Main">
          <NavLink to="/" end onClick={close}>Home</NavLink>
          <NavLink to="/exercises" onClick={close}>Exercises</NavLink>
          {user ? (
            <>
              <NavLink to="/session" onClick={close}>Live Session</NavLink>
              <NavLink to="/dashboard" onClick={close}>Dashboard</NavLink>
              <NavLink to="/history" onClick={close}>History</NavLink>
              <span className="nav-user">
                <span className="who" title={user.email}>{user.name}</span>
                <button type="button" className="btn ghost small-btn" onClick={handleLogout}>Log out</button>
              </span>
            </>
          ) : (
            <>
              <NavLink to="/login" onClick={close}>Log in</NavLink>
              <Link to="/register" className="btn small-btn" onClick={close}>Create account</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}
