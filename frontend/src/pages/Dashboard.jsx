import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import TrendChart from '../components/TrendChart'
import { EXERCISES, accuracyOf } from '../lib/exercises'
import { listSessions, summarise } from '../lib/store'

function formatMinutes(totalSeconds) {
  const mins = Math.round(totalSeconds / 60)
  return mins === 1 ? '1 min' : `${mins} mins`
}

export default function Dashboard({ user }) {
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let live = true
    listSessions(user.id)
      .then((list) => { if (live) setSessions(list) })
      .finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [user.id])

  const stats = useMemo(() => summarise(sessions), [sessions])

  const perExercise = useMemo(() => EXERCISES.map((e) => {
    const mine = sessions.filter((s) => s.exerciseId === e.id)
    const reps = mine.reduce((sum, s) => sum + s.totalReps, 0)
    const correct = mine.reduce((sum, s) => sum + s.correctReps, 0)
    return {
      id: e.id, name: e.name, sessions: mine.length, reps,
      accuracy: reps ? Math.round((correct / reps) * 100) : null,
    }
  }).filter((row) => row.sessions > 0), [sessions])

  const firstName = user.name.split(' ')[0]

  if (loading) {
    return (
      <main className="container section">
        <div className="card empty-state">
          <p className="eyebrow">Progress dashboard</p>
          <h3>Loading your progress…</h3>
          <p>Fetching your sessions.</p>
        </div>
      </main>
    )
  }

  if (sessions.length === 0) {
    return (
      <main className="container section">
        <div className="card empty-state">
          <p className="eyebrow">Progress dashboard</p>
          <h3>No sessions yet, {firstName}</h3>
          <p>
            Complete your first live session and your progress — sessions, repetitions, accuracy
            and improvement — will appear here.
          </p>
          <Link to="/session" className="btn">Start your first session</Link>
        </div>
      </main>
    )
  }

  return (
    <main className="container">
      <div className="page-head">
        <p className="eyebrow">Progress dashboard</p>
        <h2>{firstName}&rsquo;s progress</h2>
      </div>
      <div className="section" style={{ paddingTop: 20, display: 'grid', gap: 20 }}>
        <div className="kpis">
          <div className="card kpi"><span className="num">{stats.totalSessions}</span><br /><span className="lbl">Sessions completed</span></div>
          <div className="card kpi"><span className="num">{stats.totalReps}</span><br /><span className="lbl">Total repetitions</span></div>
          <div className="card kpi"><span className="num">{stats.avgAccuracy}%</span><br /><span className="lbl">Average accuracy</span></div>
          <div className="card kpi"><span className="num">{formatMinutes(stats.totalSeconds)}</span><br /><span className="lbl">Time exercising</span></div>
          <div className="card kpi">
            <span className="num">
              {stats.improvement === null
                ? '—'
                : <span className={stats.improvement >= 0 ? 'delta-up' : 'delta-down'}>{stats.improvement >= 0 ? '+' : ''}{stats.improvement}%</span>}
            </span><br />
            <span className="lbl">Improvement (recent vs first sessions)</span>
          </div>
        </div>

        <div className="card">
          <h3>Accuracy trend</h3>
          {sessions.length >= 2 ? (
            <>
              <TrendChart sessions={sessions} />
              <p className="muted small" style={{ margin: 0 }}>
                Latest session accuracy: <strong>{accuracyOf(sessions[0])}%</strong> — {sessions[0].exerciseName}.
              </p>
            </>
          ) : (
            <p className="muted" style={{ margin: 0 }}>
              Complete one more session and your accuracy trend chart will appear here.
            </p>
          )}
        </div>

        <div className="card">
          <h3>Per-exercise breakdown</h3>
          <div className="table-scroll">
            <table className="data">
              <thead>
                <tr><th>Exercise</th><th>Sessions</th><th>Repetitions</th><th>Accuracy</th></tr>
              </thead>
              <tbody>
                {perExercise.map((row) => (
                  <tr key={row.id}>
                    <td>{row.name}</td>
                    <td>{row.sessions}</td>
                    <td>{row.reps}</td>
                    <td>{row.accuracy}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="button-row" style={{ marginTop: 18 }}>
            <Link to="/session" className="btn">Start another session</Link>
            <Link to="/history" className="btn secondary">View session history</Link>
          </div>
        </div>
      </div>
    </main>
  )
}
