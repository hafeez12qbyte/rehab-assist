import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { loginUser, registerUser } from '../lib/store'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validate(mode, fields) {
  if (mode === 'register' && fields.name.trim().length < 2) return 'Please enter your full name.'
  if (!EMAIL_RE.test(fields.email.trim())) return 'Please enter a valid email address.'
  if (fields.password.length < 6) return 'Password must be at least 6 characters.'
  if (mode === 'register' && fields.password !== fields.confirm) return 'Passwords do not match.'
  return null
}

export default function Auth({ mode, onAuth }) {
  const isRegister = mode === 'register'
  const navigate = useNavigate()
  const [fields, setFields] = useState({ name: '', email: '', password: '', confirm: '' })
  const [error, setError] = useState('')
  const set = (key) => (e) => setFields((f) => ({ ...f, [key]: e.target.value }))

  const handleSubmit = (e) => {
    e.preventDefault()
    const problem = validate(mode, fields)
    if (problem) { setError(problem); return }
    const result = isRegister
      ? registerUser({ name: fields.name, email: fields.email, password: fields.password })
      : loginUser({ email: fields.email, password: fields.password })
    if (result.error) { setError(result.error); return }
    onAuth()
    navigate(isRegister ? '/exercises' : '/dashboard', { replace: true })
  }

  return (
    <main className="container">
      <div className="auth-wrap">
        <div className="card">
          <h2>{isRegister ? 'Create your account' : 'Welcome back'}</h2>
          <p className="muted">
            {isRegister
              ? 'Your sessions and progress are saved under your account.'
              : 'Log in to continue to your sessions and progress.'}
          </p>
          <p className="form-note">
            Demo build — accounts are stored in this browser only, so use this same browser to
            log back in. The production build stores accounts on the server.
          </p>
          {error && <p className="form-error" role="alert">{error}</p>}
          <form onSubmit={handleSubmit} noValidate>
            {isRegister && (
              <div className="field">
                <label htmlFor="auth-name">Full name</label>
                <input id="auth-name" autoComplete="name" value={fields.name} onChange={set('name')} placeholder="e.g. Ayesha Khan" />
              </div>
            )}
            <div className="field">
              <label htmlFor="auth-email">Email address</label>
              <input id="auth-email" type="email" autoComplete="email" value={fields.email} onChange={set('email')} placeholder="you@example.com" />
            </div>
            <div className="field">
              <label htmlFor="auth-password">Password</label>
              <input id="auth-password" type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} value={fields.password} onChange={set('password')} placeholder="At least 6 characters" />
            </div>
            {isRegister && (
              <div className="field">
                <label htmlFor="auth-confirm">Confirm password</label>
                <input id="auth-confirm" type="password" autoComplete="new-password" value={fields.confirm} onChange={set('confirm')} placeholder="Type the password again" />
              </div>
            )}
            <button type="submit" className="btn" style={{ width: '100%' }}>
              {isRegister ? 'Create account' : 'Log in'}
            </button>
          </form>
        </div>
        <p className="auth-alt">
          {isRegister ? (
            <>Already have an account? <Link to="/login">Log in</Link></>
          ) : (
            <>New to RehabAssist? <Link to="/register">Create an account</Link></>
          )}
        </p>
      </div>
    </main>
  )
}
