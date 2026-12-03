import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { accuracyOf } from '../lib/exercises'
import { deleteSession, listSessions } from '../lib/store'

function formatDuration(sec) {
  if (!sec) return '—'
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return m ? `${m}m ${String(s).padStart(2, '0')}s` : `${s}s`
}

function PainBadge({ rating }) {
  if (rating === null || rating === undefined) return '—'
  if (rating >= 7) return <span className="pain-badge high">High pain {rating}/10</span>
  if (rating >= 4) return <span className="pain-badge mid">Pain {rating}/10</span>
  return <span className="pain-badge low">Pain {rating}/10</span>
}

function formatDate(iso) {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString(undefined, {
    dateStyle: 'medium', timeStyle: 'short',
  })
}

export default function History({ user }) {
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let live = true
    listSessions(user.id)
      .then((list) => { if (live) setSessions(list) })
      .finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [user.id])

  const handleDelete = async (session) => {
    const when = formatDate(session.startedAt)
    if (!window.confirm(`Delete the ${session.exerciseName} session from ${when}? This cannot be undone.`)) return
    await deleteSession(user.id, session.id)
    setSessions(await listSessions(user.id))
  }

  if (loading) {
    return (
      <main className="container section">
        <div className="card empty-state">
          <p className="eyebrow">Session history</p>
          <h3>Loading your sessions…</h3>
          <p>Fetching your saved sessions.</p>
        </div>
      </main>
    )
  }

  if (sessions.length === 0) {
    return (
      <main className="container section">
        <div className="card empty-state">
          <p className="eyebrow">Session history</p>
          <h3>Nothing here yet</h3>
          <p>Every session you complete and save will be listed here with its repetitions, form score and pain rating.</p>
          <Link to="/session" className="btn">Start a live session</Link>
        </div>
      </main>
    )
  }

  return (
    <main className="container">
      <div className="page-head">
        <p className="eyebrow">Session history</p>
        <h2>Your past sessions</h2>
        <p className="lead">{sessions.length} saved {sessions.length === 1 ? 'session' : 'sessions'}, most recent first.</p>
      </div>
      <div className="section" style={{ paddingTop: 20 }}>
        <div className="card">
          <div className="table-scroll">
            <table className="data">
              <thead>
                <tr>
                  <th>Date</th><th>Exercise</th><th>Duration</th>
                  <th>Reps</th><th>Correct</th><th>Incorrect</th><th>Form score</th><th>Pain</th><th><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((s) => (
                  <tr key={s.id}>
                    <td>{formatDate(s.startedAt)}</td>
                    <td>{s.exerciseName}</td>
                    <td>{formatDuration(s.durationSec)}</td>
                    <td>{s.totalReps}</td>
                    <td>{s.correctReps}</td>
                    <td>{s.incorrectReps}</td>
                    <td><strong>Form score {accuracyOf(s)}/100</strong></td>
                    <td><PainBadge rating={s.painRating} /></td>
                    <td>
                      <button type="button" className="btn ghost small-btn" onClick={() => handleDelete(s)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </main>
  )
}
