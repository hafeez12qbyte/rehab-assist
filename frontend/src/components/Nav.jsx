import { NavLink, Link, useNavigate } from 'react-router-dom'
import { currentUser, logoutUser } from '../lib/store'

export default function Nav() {
  const user = currentUser()
  const navigate = useNavigate()
  const onLogout = () => { logoutUser(); navigate('/'); window.location.reload() }
  return (
    <header className="site-header">
      <div className="header-inner">
        <Link to="/" className="logo"><span className="logo-mark">✚</span> RehabAssist</Link>
        <nav className="main-nav">
          <NavLink to="/" end>Home</NavLink>
          <NavLink to="/exercises">Exercises</NavLink>
          {user && <NavLink to="/session">Live Session</NavLink>}
          {user && <NavLink to="/dashboard">Dashboard</NavLink>}
          {user && <NavLink to="/history">History</NavLink>}
          {!user && <NavLink to="/login">Login</NavLink>}
          {!user && <NavLink to="/register">Register</NavLink>}
        </nav>
        {user && (
          <div className="nav-user">
            <span>{user.name}</span>
            <button className="btn ghost small" onClick={onLogout}>Log out</button>
          </div>
        )}
      </div>
    </header>
  )
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <p><strong style={{ color: '#fff' }}>RehabAssist</strong> — Vision Based Rehabilitation Assistance</p>
        <p>Final Year Project, Department of Computer Science, Lahore Garrison University.<br />
          Developed by Abdul Sami (FA23-BSCS-194) and Faraz Ashir (FA23-BSCS-195) ·
          Supervisor: Sir Haseeb Ur Rehman · Co-Supervisor: Muhammad Nauman</p>
        <p style={{ fontSize: '.88rem' }}>RehabAssist is an exercise-form assistant. It is not a medical device and does not replace the diagnosis or treatment of a qualified physiotherapist.</p>
      </div>
    </footer>
  )
}
