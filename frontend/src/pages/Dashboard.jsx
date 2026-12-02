import { Link } from 'react-router-dom'
import { currentUser, getSessions, summarise } from '../lib/store'
import { EXERCISES, accuracyOf } from '../lib/exercises'

function AccuracyChart({ sessions }) {
  if (sessions.length < 2) return null
  const sorted = [...sessions].sort((a, b) => new Date(a.date) - new Date(b.date))
  const W = 640, H = 200, PAD = 34
  const points = sorted.map((s, i) => {
    const x = PAD + (i * (W - PAD * 2)) / (sorted.length - 1)
    const y = H - PAD - (accuracyOf(s) / 100) * (H - PAD * 2)
    return { x, y, acc: accuracyOf(s) }
  })
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto' }} role="img" aria-label="Accuracy trend chart">
      {[0, 50, 100].map((v) => {
        const y = H - PAD - (v / 100) * (H - PAD * 2)
        return (<g key={v}><line x1={PAD} x2={W - PAD} y1={y} y2={y} stroke="#e2e8f0" /><text x={6} y={y + 4} fontSize="11" fill="#64748b">{v}%</text></g>)
      })}
      <path d={path} fill="none" stroke="#0f766e" strokeWidth="3" />
      {points.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="5" fill="#059669" stroke="#fff" strokeWidth="2"><title>{p.acc}%</title></circle>)}
    </svg>
  )
}

export default function Dashboard() {
  const user = currentUser()
  const sessions = getSessions(user.email)
  const stats = summarise(sessions)

  if (!sessions.length) {
    return (
      <section className="section"><div className="container">
        <h1 style={{ fontSize: '2rem' }}>Progress Dashboard</h1>
        <div className="empty-state" style={{ marginTop: 20 }}>
          <h3 style={{ color: 'var(--ink)' }}>No sessions yet, {user.name.split(' ')[0]}</h3>
          <p>Complete your first live session and your progress — sessions, repetitions, accuracy and improvement — will appear here.</p>
          <Link className="btn" to="/session">Start your first session</Link>
        </div>
      </div></section>
    )
  }

  const perExercise = EXERCISES.map((ex) => {
    const list = sessions.filter((s) => s.exerciseId === ex.id)
    return { ex, count: list.length, reps: list.reduce((a, s) => a + s.totalReps, 0), correct: list.reduce((a, s) => a + s.correctReps, 0) }
  }).filter((r) => r.count > 0)

  return (
    <section className="section"><div className="container">
      <h1 style={{ fontSize: '2rem' }}>Progress Dashboard</h1>
      <p style={{ color: 'var(--slate)' }}>Welcome back, {user.name}. Here is how your rehabilitation is progressing.</p>

      <div className="kpi-grid" style={{ marginTop: 20 }}>
        <div className="kpi"><div className="num">{stats.totalSessions}</div><div className="lbl">Total sessions</div></div>
        <div className="kpi"><div className="num">{stats.totalReps}</div><div className="lbl">Total repetitions</div></div>
        <div className="kpi"><div className="num">{stats.avgAccuracy}%</div><div className="lbl">Average accuracy</div></div>
        <div className="kpi"><div className="num">{Math.round(stats.totalSeconds / 60)} min</div><div className="lbl">Time exercised</div></div>
      </div>

      {stats.improvement !== null && (
        <div className="card" style={{ marginTop: 20 }}>
          <h3>Improvement</h3>
          <p>{stats.improvement > 0
            ? <>Your accuracy in recent sessions is <strong style={{ color: 'var(--emerald)' }}>{stats.improvement}% higher</strong> than in your first sessions. Keep going.</>
            : stats.improvement < 0
              ? <>Your recent accuracy is <strong style={{ color: 'var(--amber)' }}>{Math.abs(stats.improvement)}% lower</strong> than your first sessions — slow down and focus on form over speed.</>
              : <>Your accuracy is holding steady compared with your first sessions.</>}</p>
        </div>
      )}

      <div className="card" style={{ marginTop: 20 }}>
        <h3>Accuracy trend</h3>
        {sessions.length >= 2
          ? <AccuracyChart sessions={sessions} />
          : <p style={{ color: 'var(--muted)' }}>Complete one more session and your accuracy trend chart will appear here.</p>}
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h3>Per-exercise breakdown</h3>
        <table>
          <thead><tr><th>Exercise</th><th>Sessions</th><th>Reps</th><th>Correct</th><th>Accuracy</th></tr></thead>
          <tbody>
            {perExercise.map(({ ex, count, reps, correct }) => {
              const acc = reps ? Math.round((correct / reps) * 100) : 0
              return (<tr key={ex.id}><td>{ex.name}</td><td>{count}</td><td>{reps}</td><td>{correct}</td><td className={acc >= 80 ? 'acc-good' : acc >= 50 ? 'acc-mid' : 'acc-low'}>{acc}%</td></tr>)
            })}
          </tbody>
        </table>
        <p style={{ marginTop: 16 }}><Link className="btn" to="/session">Start a new session</Link>{' '}<Link className="btn secondary" to="/history">View session history</Link></p>
      </div>
    </div></section>
  )
}
