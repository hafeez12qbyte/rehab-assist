import { useState } from 'react'
import { Link } from 'react-router-dom'
import { currentUser, getSessions, deleteSession } from '../lib/store'
import { accuracyOf } from '../lib/exercises'

function fmtDate(iso) {
  const d = new Date(iso)
  return `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} · ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
}
function fmtDuration(sec) {
  if (!sec) return '—'
  return `${Math.floor(sec / 60)}m ${String(sec % 60).padStart(2, '0')}s`
}

export default function History() {
  const user = currentUser()
  const [sessions, setSessions] = useState(() => getSessions(user.email))

  if (!sessions.length) {
    return (
      <section className="section"><div className="container">
        <h1 style={{ fontSize: '2rem' }}>Session History</h1>
        <div className="empty-state" style={{ marginTop: 20 }}>
          <h3 style={{ color: 'var(--ink)' }}>Nothing here yet</h3>
          <p>Every live session you finish is recorded here with its repetitions and accuracy.</p>
          <Link className="btn" to="/session">Start a live session</Link>
        </div>
      </div></section>
    )
  }

  const sorted = [...sessions].sort((a, b) => new Date(b.date) - new Date(a.date))
  const onDelete = (id) => {
    if (window.confirm('Delete this session record? This cannot be undone.')) {
      setSessions(deleteSession(user.email, id))
    }
  }

  return (
    <section className="section"><div className="container">
      <h1 style={{ fontSize: '2rem' }}>Session History</h1>
      <p style={{ color: 'var(--slate)' }}>{sessions.length} recorded session{sessions.length === 1 ? '' : 's'}, most recent first.</p>
      <div className="card" style={{ marginTop: 18, padding: 6 }}>
        <table>
          <thead><tr><th>Date</th><th>Exercise</th><th>Duration</th><th>Reps</th><th>Correct</th><th>Incorrect</th><th>Accuracy</th><th></th></tr></thead>
          <tbody>
            {sorted.map((s) => {
              const acc = accuracyOf(s)
              return (
                <tr key={s.id}>
                  <td>{fmtDate(s.date)}</td>
                  <td>{s.exerciseName}</td>
                  <td>{fmtDuration(s.durationSeconds)}</td>
                  <td>{s.totalReps}</td>
                  <td>{s.correctReps}</td>
                  <td>{s.totalReps - s.correctReps}</td>
                  <td className={acc >= 80 ? 'acc-good' : acc >= 50 ? 'acc-mid' : 'acc-low'}>{acc}%</td>
                  <td><button className="btn ghost small" onClick={() => onDelete(s.id)}>Delete</button></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div></section>
  )
}
