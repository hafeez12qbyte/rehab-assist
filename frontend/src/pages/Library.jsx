import { Link } from 'react-router-dom'
import { EXERCISES } from '../lib/exercises'
import { currentUser } from '../lib/store'

export default function Library() {
  const user = currentUser()
  return (
    <section className="section">
      <div className="container">
        <h1 style={{ fontSize: '2rem' }}>Exercise Library</h1>
        <p style={{ maxWidth: 720, color: 'var(--slate)' }}>Five rehabilitation exercises, each measured by a specific joint angle. Read the instructions and camera guidance before starting a live session, and stop any exercise that causes pain.</p>
        <div className="grid cols-2" style={{ marginTop: 24 }}>
          {EXERCISES.map((ex, i) => (
            <article key={ex.id} className="card exercise-card">
              <span className="tag">Exercise {i + 1} · {ex.joint} angle</span>
              <h3 style={{ marginTop: 8 }}>{ex.name}</h3>
              <p className="meta">{ex.short}</p>
              <p><strong>Target:</strong> {ex.targetSummary}</p>
              <p><strong>Camera:</strong> {ex.camera}</p>
              <div>
                <strong>How to perform it</strong>
                <ol style={{ margin: '6px 0 0', paddingLeft: 20 }}>
                  {ex.instructions.map((s) => <li key={s}>{s}</li>)}
                </ol>
              </div>
              <div>
                <strong>Common mistakes</strong>
                <ul style={{ margin: '6px 0 12px', paddingLeft: 20 }}>
                  {ex.mistakes.map((s) => <li key={s}>{s}</li>)}
                </ul>
              </div>
              {user
                ? <Link className="btn" to={`/session?exercise=${ex.id}`}>Start this exercise</Link>
                : <Link className="btn" to="/register">Register to start this exercise</Link>}
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
