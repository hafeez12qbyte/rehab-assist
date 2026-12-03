import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import LogoMark from '../components/LogoMark'
import { loginUser, registerUser } from '../lib/store'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validate(mode, fields) {
  if (mode === 'register' && fields.name.trim().length < 2) return 'Please enter your full name.'
  if (!EMAIL_RE.test(fields.email.trim())) return 'Please enter a valid email address.'
  if (fields.password.length < 8) return 'Password must be at least 8 characters.'
  if (mode === 'register' && fields.password !== fields.confirm) return 'Passwords do not match.'
  return null
}

export default function Auth({ mode, onAuth }) {
  const isRegister = mode === 'register'
  const navigate = useNavigate()
  const [fields, setFields] = useState({ name: '', email: '', password: '', confirm: '' })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const set = (key) => (e) => setFields((f) => ({ ...f, [key]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    const problem = validate(mode, fields)
    if (problem) { setError(problem); return }
    setSubmitting(true)
    setError('')
    try {
      const result = isRegister
        ? await registerUser({ name: fields.name, email: fields.email, password: fields.password })
        : await loginUser({ email: fields.email, password: fields.password })
      if (result.error) { setError(result.error); return }
      onAuth()
      navigate(isRegister ? '/exercises' : '/dashboard', { replace: true })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-split">
      <section className="auth-brand">
        <div className="auth-brand-top">
          <LogoMark size={38} />
          <span className="auth-word">RehabAssist</span>
        </div>
        <div className="auth-brand-mid">
          <p className="auth-eyebrow">Camera-guided physiotherapy</p>
          <h1 className="auth-headline">
            Recover at home.<br />
            <span>We watch your form.</span>
          </h1>
          <p className="auth-sub">
            Camera-guided exercises that check your form, count your reps and
            track your recovery — on any device, no wearables needed.
          </p>
        </div>
        <p className="auth-brand-foot">Vision Based – Rehabilitation Assistance</p>
      </section>

      <section className="auth-form-side">
        <div className="auth-form-inner">
          <p className="eyebrow">RehabAssist account</p>
          <h2>{isRegister ? 'Create your account' : 'Log in to your account'}</h2>
          <p className="muted">
            {isRegister
              ? 'Your sessions and progress are saved under your account.'
              : 'Pick up your exercises right where you left them.'}
          </p>
          <p className="form-note">
            Accounts are stored securely on the server — log in from any device with the
            same email and password.
          </p>
          {error && <p className="form-error" role="alert">{error}</p>}
          <form onSubmit={handleSubmit} noValidate>
            {isRegister && (
              <div className="field">
                <label htmlFor="auth-name">Full name</label>
                <input id="auth-name" autoComplete="name" value={fields.name} onChange={set('name')} placeholder="e.g. Abdul Sami" />
              </div>
            )}
            <div className="field">
              <label htmlFor="auth-email">Email address</label>
              <input id="auth-email" type="email" autoComplete="email" value={fields.email} onChange={set('email')} placeholder="you@example.com" />
            </div>
            <div className="field">
              <label htmlFor="auth-password">Password</label>
              <input id="auth-password" type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} value={fields.password} onChange={set('password')} placeholder="At least 8 characters" />
            </div>
            {isRegister && (
              <div className="field">
                <label htmlFor="auth-confirm">Confirm password</label>
                <input id="auth-confirm" type="password" autoComplete="new-password" value={fields.confirm} onChange={set('confirm')} placeholder="Type the password again" />
              </div>
            )}
            <button type="submit" className="btn" style={{ width: '100%' }} disabled={submitting}>
              {submitting ? 'Please wait…' : isRegister ? 'Create account' : 'Log in'}
            </button>
          </form>
          <p className="auth-alt">
            {isRegister ? (
              <>Already have an account? <Link to="/login">Log in</Link></>
            ) : (
              <>New to RehabAssist? <Link to="/register">Create account</Link></>
            )}
          </p>
        </div>
      </section>
    </main>
  )
}
