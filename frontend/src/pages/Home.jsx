import { Link } from 'react-router-dom'
import { EXERCISES } from '../lib/exercises'

const STEPS = [
  { title: 'Open your camera', text: 'Any webcam or phone camera works. MediaPipe Pose finds 33 body landmarks in your browser — the video never leaves your device.' },
  { title: 'Follow the guide', text: 'Pick an exercise and move. Joint angles are measured live and compared with the correct-form rules for that exercise.' },
  { title: 'See green or red', text: 'Your skeleton overlay turns green when your form is right and red when it needs fixing, with voice and on-screen guidance.' },
  { title: 'Reps count themselves', text: 'Every completed repetition is counted automatically and scored correct or incorrect — no tapping, no guessing.' },
  { title: 'Watch progress build', text: 'Sessions, repetitions and accuracy are saved to your dashboard, so improvement over days and weeks is visible.' },
]

export default function Home({ user }) {
  return (
    <main>
      <section className="hero">
        <div className="container">
          <p className="eyebrow">Vision Based Rehabilitation Assistance</p>
          <h1>Physiotherapy exercises, checked by your camera — at home.</h1>
          <p className="lead">
            RehabAssist watches your movement through an ordinary camera, tells you the moment your
            form drifts, counts every repetition, and keeps a clear record of your recovery.
          </p>
          <div className="hero-actions">
            {user ? (
              <>
                <Link to="/session" className="btn">Start a live session</Link>
                <Link to="/dashboard" className="btn secondary">View my progress</Link>
              </>
            ) : (
              <>
                <Link to="/register" className="btn">Create a free account</Link>
                <Link to="/exercises" className="btn secondary">Browse the exercises</Link>
              </>
            )}
          </div>
          <div className="hero-stats" aria-label="Project facts">
            <div><span className="num">5</span><span className="lbl">guided exercises</span></div>
            <div><span className="num">33</span><span className="lbl">pose landmarks tracked</span></div>
            <div><span className="num">100%</span><span className="lbl">in-browser — video stays private</span></div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container grid cols-2" style={{ alignItems: 'start' }}>
          <div>
            <p className="eyebrow">The problem</p>
            <h2>Home exercises fail without supervision</h2>
            <p>
              Physiotherapy only works when exercises are done correctly and consistently. At home
              there is usually nobody watching: patients bend too little, rush, or compensate with
              the wrong muscles. Wrong form slows recovery — and can cause a fresh injury.
            </p>
            <p>
              RehabAssist closes that gap with computer vision. It measures the angles that matter
              for each exercise and gives the kind of immediate correction a therapist would give
              in the clinic.
            </p>
          </div>
          <div className="card">
            <h3>Why it helps</h3>
            <ul>
              <li><strong>Instant correction</strong> — feedback while you move, not after.</li>
              <li><strong>Honest counts</strong> — shallow reps are scored incorrect, not hidden.</li>
              <li><strong>Motivation</strong> — accuracy and improvement you can actually see.</li>
              <li><strong>No special hardware</strong> — just the camera you already own.</li>
              <li><strong>Private by design</strong> — pose processing runs on your device.</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <p className="eyebrow">How RehabAssist works</p>
          <h2>From camera to progress in five steps</h2>
          <div className="grid cols-3 steps" style={{ marginTop: 24 }}>
            {STEPS.map((s, i) => (
              <article className="card" key={s.title}>
                <div className="step-num" aria-hidden="true">{i + 1}</div>
                <h3>{s.title}</h3>
                <p className="muted" style={{ margin: 0 }}>{s.text}</p>
              </article>
            ))}
            <article className="card" style={{ background: 'var(--brand-soft)', borderColor: 'var(--brand-tint)' }}>
              <h3>Ready when you are</h3>
              <p className="muted">Open the exercise library, pick a movement, and start your first guided session.</p>
              <Link to="/exercises" className="btn">Browse the exercises</Link>
            </article>
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <p className="eyebrow">Exercise library</p>
          <h2>Five exercises, measured properly</h2>
          <div className="grid cols-5" style={{ marginTop: 24 }}>
            {EXERCISES.map((e) => (
              <article className="card" key={e.id}>
                <span className="chip">{e.joint}</span>
                <h3 style={{ marginTop: 12 }}>{e.name}</h3>
                <p className="muted small">{e.focus}</p>
                <p className="small" style={{ margin: 0 }}>{e.targetSummary}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container grid cols-2">
          <article className="card">
            <span className="chip">SDG 3</span>
            <h3 style={{ marginTop: 12 }}>Good Health and Well-Being</h3>
            <p className="muted" style={{ margin: 0 }}>
              Safer, better-supervised rehabilitation at home supports recovery and reduces
              avoidable re-injury — especially where therapist time is scarce.
            </p>
          </article>
          <article className="card">
            <span className="chip">SDG 9</span>
            <h3 style={{ marginTop: 12 }}>Industry, Innovation and Infrastructure</h3>
            <p className="muted" style={{ margin: 0 }}>
              Applied computer vision on commodity hardware shows how AI innovation can extend
              healthcare infrastructure without expensive new equipment.
            </p>
          </article>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container grid cols-2" style={{ alignItems: 'start' }}>
          <div className="card">
            <p className="eyebrow">Project team</p>
            <h3>Final Year Project — Lahore Garrison University</h3>
            <ul style={{ margin: 0 }}>
              <li><strong>Abdul Sami</strong> — FA23-BSCS-194</li>
              <li><strong>Faraz Ashir</strong> — FA23-BSCS-195</li>
              <li><strong>Supervisor:</strong> Sir Haseeb Ur Rehman</li>
              <li><strong>Co-Supervisor:</strong> Muhammad Nauman</li>
            </ul>
            <p className="muted small" style={{ marginTop: 12 }}>
              Department of Computer Science · Computer Vision (AI/ML) · Industrial Research &amp; Development
            </p>
          </div>
          <div className="disclaimer" role="note">
            <strong>Important:</strong> RehabAssist is an exercise-form assistant, not a medical
            device. It does not diagnose, treat, or replace the judgement of a qualified
            physiotherapist. Always follow the exercise programme prescribed for you, and stop
            and seek professional advice if you feel pain or dizziness.
          </div>
        </div>
      </section>
    </main>
  )
}
