import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { registerUser, loginUser } from '../lib/store'

const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim())

export function Register() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = (e) => {
    e.preventDefault()
    const errs = {}
    if (form.name.trim().length < 2) errs.name = 'Please enter your full name.'
    if (!emailOk(form.email)) errs.email = 'Please enter a valid email address.'
    if (form.password.length < 6) errs.password = 'Password must be at least 6 characters.'
    if (form.confirm !== form.password) errs.confirm = 'Passwords do not match.'
    setErrors(errs)
    if (Object.keys(errs).length) return
    const res = registerUser(form.name, form.email, form.password)
    if (res.error) { setServerError(res.error); return }
    navigate('/exercises')
    window.location.reload()
  }

  return (
    <div className="container auth-wrap">
      <div className="card">
        <h1 style={{ fontSize: '1.5rem' }}>Create your account</h1>
        <p style={{ color: 'var(--muted)' }}>Your sessions and progress are saved under your own account.</p>
        <form className="form" onSubmit={submit} noValidate>
          <label htmlFor="name">Full name</label>
          <input id="name" value={form.name} onChange={set('name')} autoComplete="name" />
          {errors.name && <div className="field-error">{errors.name}</div>}
          <label htmlFor="email">Email address</label>
          <input id="email" type="email" value={form.email} onChange={set('email')} autoComplete="email" />
          {errors.email && <div className="field-error">{errors.email}</div>}
          <label htmlFor="password">Password</label>
          <input id="password" type="password" value={form.password} onChange={set('password')} autoComplete="new-password" />
          {errors.password && <div className="field-error">{errors.password}</div>}
          <label htmlFor="confirm">Confirm password</label>
          <input id="confirm" type="password" value={form.confirm} onChange={set('confirm')} autoComplete="new-password" />
          {errors.confirm && <div className="field-error">{errors.confirm}</div>}
          {serverError && <div className="form-error">{serverError}</div>}
          <button className="btn" style={{ width: '100%', marginTop: 20 }} type="submit">Register</button>
        </form>
        <p style={{ marginTop: 16, fontSize: '.92rem' }}>Already have an account? <Link to="/login">Log in</Link></p>
        <p style={{ fontSize: '.82rem', color: 'var(--muted)' }}>Demo build: accounts are stored in this browser only. The production backend (FastAPI, in this project) stores accounts securely on the server.</p>
      </div>
    </div>
  )
}

export function Login() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = (e) => {
    e.preventDefault()
    const errs = {}
    if (!emailOk(form.email)) errs.email = 'Please enter a valid email address.'
    if (!form.password) errs.password = 'Please enter your password.'
    setErrors(errs)
    if (Object.keys(errs).length) return
    const res = loginUser(form.email, form.password)
    if (res.error) { setServerError(res.error); return }
    navigate('/dashboard')
    window.location.reload()
  }

  return (
    <div className="container auth-wrap">
      <div className="card">
        <h1 style={{ fontSize: '1.5rem' }}>Welcome back</h1>
        <p style={{ color: 'var(--muted)' }}>Log in to continue your rehabilitation programme.</p>
        <form className="form" onSubmit={submit} noValidate>
          <label htmlFor="email">Email address</label>
          <input id="email" type="email" value={form.email} onChange={set('email')} autoComplete="email" />
          {errors.email && <div className="field-error">{errors.email}</div>}
          <label htmlFor="password">Password</label>
          <input id="password" type="password" value={form.password} onChange={set('password')} autoComplete="current-password" />
          {errors.password && <div className="field-error">{errors.password}</div>}
          {serverError && <div className="form-error">{serverError}</div>}
          <button className="btn" style={{ width: '100%', marginTop: 20 }} type="submit">Log in</button>
        </form>
        <p style={{ marginTop: 16, fontSize: '.92rem' }}>New to RehabAssist? <Link to="/register">Create an account</Link></p>
      </div>
    </div>
  )
}
