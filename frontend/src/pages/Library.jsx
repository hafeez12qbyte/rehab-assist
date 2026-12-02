import { Link } from 'react-router-dom'
import { EXERCISES } from '../lib/exercises'

export default function Library() {
  return (
    <main className="container">
      <div className="page-head">
        <p className="eyebrow">Exercise library</p>
        <h2>Choose an exercise to start a guided, camera-checked session</h2>
        <p className="lead">
          Every exercise below is measured from a specific joint angle. Read the camera guidance
          before you start — good framing is what makes the feedback accurate.
        </p>
      </div>
      <div className="section" style={{ paddingTop: 24 }}>
        <div className="grid cols-5">
          {EXERCISES.map((e) => (
            <article className="card" key={e.id} style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <span className="chip">{e.joint} joint</span>
                <span className="chip tag-angle">{e.targetSummary}</span>
              </div>
              <h3 style={{ marginTop: 14 }}>{e.name}</h3>
              <p className="muted small">{e.focus}</p>
              <h4 style={{ margin: '10px 0 6px' }}>How to do it</h4>
              <ol className="small" style={{ margin: 0, paddingLeft: 18 }}>
                {e.instructions.map((step) => <li key={step}>{step}</li>)}
              </ol>
              <h4 style={{ margin: '14px 0 6px' }}>Camera setup</h4>
              <p className="small muted" style={{ margin: 0 }}>{e.camera}</p>
              <h4 style={{ margin: '14px 0 6px' }}>Common mistakes</h4>
              <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
                {e.mistakes.map((m) => <li key={m}>{m}</li>)}
              </ul>
              <div style={{ marginTop: 'auto', paddingTop: 18 }}>
                <Link to={`/session?exercise=${e.id}`} className="btn" style={{ width: '100%' }}>
                  Start this exercise
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </main>
  )
}
