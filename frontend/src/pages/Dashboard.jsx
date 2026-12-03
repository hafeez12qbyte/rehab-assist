import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import RomChart from '../components/RomChart'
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

  // For the ROM chart, group sessions by exercise and use the one with
  // the most angle data. Mixing exercises on one scale would be misleading.
  const romData = useMemo(() => {
    const withRom = sessions.filter((s) => s.minAngle !== null && s.minAngle !== undefined
      && s.maxAngle !== null && s.maxAngle !== undefined)
    if (withRom.length === 0) return null
    const counts = new Map()
    for (const s of withRom) counts.set(s.exerciseId, (counts.get(s.exerciseId) ?? 0) + 1)
    const exerciseId = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0]
    const mine = withRom.filter((s) => s.exerciseId === exerciseId)
    const points = [...mine].reverse().map((s) => ({
      rom: s.maxAngle - s.minAngle, min: s.minAngle, max: s.maxAngle, startedAt: s.startedAt,
    }))
    return { exerciseName: mine[0].exerciseName, points }
  }, [sessions])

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
      <main className="container">
        <div className="page-head">
          <p className="eyebrow">Your overview</p>
          <h2>Keep the recovery going, {firstName}.</h2>
          <p className="lead">Your sessions, form scores and range of motion — all in one place.</p>
        </div>
        <div className="section" style={{ paddingTop: 20, display: 'grid', gap: 20 }}>
          <div className="motivate">
            <div className="motivate-text">
              <p className="eyebrow">One day at a time</p>
              <h3>Slow, correct reps heal better than fast ones.</h3>
              <p>Pick an exercise, keep the form clean, and stop if the pain turns sharp.</p>
            </div>
            <div className="motivate-badge" aria-hidden="true">
              <svg width="52" height="52" viewBox="0 0 64 64">
                <polyline
                  points="6,34 22,34 27,20 35,46 40,34 58,34"
                  fill="none" stroke="#fbbf24" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>
          <div className="card empty-state">
            <h3>No sessions yet, {firstName}</h3>
            <p>
              Complete your first live session and your progress — sessions, repetitions, form score
              and improvement — will appear here.
            </p>
            <Link to="/session" className="btn">Start your first session</Link>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="container">
      <div className="page-head">
        <p className="eyebrow">Your overview</p>
        <h2>Keep the recovery going, {firstName}.</h2>
        <p className="lead">Your sessions, form scores and range of motion — all in one place.</p>
      </div>
      <div className="section" style={{ paddingTop: 20, display: 'grid', gap: 20 }}>
        <div className="motivate">
          <div className="motivate-text">
            <p className="eyebrow">One day at a time</p>
            <h3>Slow, correct reps heal better than fast ones.</h3>
            <p>Pick an exercise, keep the form clean, and stop if the pain turns sharp.</p>
          </div>
          <div className="motivate-badge" aria-hidden="true">
            <svg width="52" height="52" viewBox="0 0 64 64">
              <polyline
                points="6,34 22,34 27,20 35,46 40,34 58,34"
                fill="none" stroke="#fbbf24" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>

        <div className="kpis">
          <div className="card kpi"><span className="kpi-icon" aria-hidden="true">▦</span><span className="num">{stats.totalSessions}</span><br /><span className="lbl">Sessions completed</span></div>
          <div className="card kpi"><span className="kpi-icon" aria-hidden="true">↻</span><span className="num">{stats.totalReps}</span><br /><span className="lbl">Total repetitions</span></div>
          <div className="card kpi"><span className="kpi-icon" aria-hidden="true">★</span><span className="num">{stats.avgAccuracy}/100</span><br /><span className="lbl">Avg form score</span></div>
          <div className="card kpi"><span className="kpi-icon" aria-hidden="true">◷</span><span className="num">{formatMinutes(stats.totalSeconds)}</span><br /><span className="lbl">Time exercising</span></div>
          <div className="card kpi">
            <span className="kpi-icon" aria-hidden="true">↗</span>
            <span className="num">
              {stats.improvement === null
                ? '—'
                : <span className={stats.improvement >= 0 ? 'delta-up' : 'delta-down'}>{stats.improvement >= 0 ? '+' : ''}{stats.improvement}%</span>}
            </span><br />
            <span className="lbl">Improvement (recent vs first sessions)</span>
          </div>
        </div>

        <div className="card">
          <h3>Form score trend</h3>
          {sessions.length >= 2 ? (
            <>
              <TrendChart sessions={sessions} />
              <p className="muted small" style={{ margin: 0 }}>
                Latest session form score: <strong>{accuracyOf(sessions[0])}/100</strong> — {sessions[0].exerciseName}.
              </p>
            </>
          ) : (
            <p className="muted" style={{ margin: 0 }}>
              Complete one more session and your form score trend chart will appear here.
            </p>
          )}
        </div>

        {romData && (
          <div className="card">
            <h3>Range of motion — {romData.exerciseName}</h3>
            {romData.points.length >= 2 ? (
              <>
                <RomChart points={romData.points} exerciseName={romData.exerciseName} />
                <p className="muted small" style={{ margin: 0 }}>
                  Latest range of motion: <strong>{romData.points[romData.points.length - 1].rom}°</strong>
                  {' '}(joint moved from {romData.points[romData.points.length - 1].min}° to{' '}
                  {romData.points[romData.points.length - 1].max}°).
                </p>
              </>
            ) : (
              <p style={{ margin: 0 }}>
                <span className="num" style={{ fontFamily: 'var(--font-display)', fontSize: '2rem', fontWeight: 700 }}>
                  {romData.points[0].rom}°
                </span>
                <br />
                <span className="muted">
                  Your joint moved from {romData.points[0].min}° to {romData.points[0].max}° in your
                  recorded session. Complete another {romData.exerciseName} session and a
                  range-of-motion chart will appear here.
                </span>
              </p>
            )}
          </div>
        )}

        <div className="card">
          <h3>Per-exercise breakdown</h3>
          <div className="table-scroll">
            <table className="data">
              <thead>
                <tr><th>Exercise</th><th>Sessions</th><th>Repetitions</th><th>Form score</th></tr>
              </thead>
              <tbody>
                {perExercise.map((row) => (
                  <tr key={row.id}>
                    <td>{row.name}</td>
                    <td>{row.sessions}</td>
                    <td>{row.reps}</td>
                    <td>{row.accuracy}/100</td>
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
