import { Link } from 'react-router-dom'
import { currentUser } from '../lib/store'
import { EXERCISES } from '../lib/exercises'

export default function Home() {
  const user = currentUser()
  return (
    <>
      <section className="hero">
        <div className="container">
          <span className="tag">SDG 3 · Good Health and Well-Being</span>
          <span className="tag">SDG 9 · Innovation</span>
          <h1>Physiotherapy exercises, checked by your camera — at home.</h1>
          <p>RehabAssist uses computer vision (MediaPipe Pose) to watch your rehabilitation exercises in real time, tell you whether your form is correct, count your repetitions automatically, and track your recovery progress — without a physiotherapist having to stand next to you for every session.</p>
          <div style={{ marginTop: 20 }}>
            {user ? (
              <><Link className="btn" to="/session">Start a live session</Link><Link className="btn secondary" to="/dashboard">View my progress</Link></>
            ) : (
              <><Link className="btn" to="/register">Create a free account</Link><Link className="btn secondary" to="/exercises">Browse the exercises</Link></>
            )}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <h2>The problem</h2>
          <p style={{ maxWidth: 760 }}>Most rehabilitation happens at home, unsupervised. When an exercise is performed with the wrong form, recovery slows down — and a wrong movement can cause re-injury. Clinics cannot watch every home session, and patients cannot tell on their own whether their knee reached the right angle or their arm rose high enough. RehabAssist closes that gap with nothing more than a standard webcam or a smartphone camera.</p>
        </div>
      </section>

      <section className="section alt">
        <div className="container">
          <h2>How it works</h2>
          <div className="grid cols-3" style={{ marginTop: 18 }}>
            <div className="card"><div className="step-num">1</div><h3>Camera captures you</h3><p>Your webcam or phone camera streams video in the browser. The video never has to leave your device — pose detection runs locally on your machine.</p></div>
            <div className="card"><div className="step-num">2</div><h3>Pose is analysed</h3><p>MediaPipe Pose detects 33 body landmarks — shoulders, hips, knees, elbows, ankles. Joint angles are calculated with simple trigonometry, for example whether your knee reaches 90° during a squat.</p></div>
            <div className="card"><div className="step-num">3</div><h3>Instant feedback</h3><p>The skeleton overlay turns <strong style={{ color: 'var(--emerald)' }}>green for correct form</strong> and <strong style={{ color: 'var(--red)' }}>red for incorrect form</strong>, with voice and text guidance telling you exactly what to fix.</p></div>
            <div className="card"><div className="step-num">4</div><h3>Reps counted for you</h3><p>A per-exercise state machine counts every repetition automatically and records whether it was performed correctly.</p></div>
            <div className="card"><div className="step-num">5</div><h3>Progress you can see</h3><p>Every session is saved. Your dashboard shows sessions, repetitions, accuracy and how your form is improving over time.</p></div>
            <div className="card"><div className="step-num">6</div><h3>Five guided exercises</h3><p>{EXERCISES.map((e) => e.name).join(' · ')} — each with clear instructions, target angles and the common mistakes to avoid.</p></div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <h2>Why it matters</h2>
          <div className="grid cols-2" style={{ marginTop: 14 }}>
            <div className="card"><h3>SDG 3 — Good Health and Well-Being</h3><p>Safer, more effective home rehabilitation supports recovery and reduces the risk of re-injury, especially for patients who cannot travel to a clinic for every session.</p></div>
            <div className="card"><h3>SDG 9 — Industry, Innovation and Infrastructure</h3><p>The system applies modern AI and computer-vision research to a real healthcare problem using commodity hardware — no sensors, wearables or special equipment.</p></div>
          </div>
          <div className="disclaimer" style={{ marginTop: 22 }}>
            <strong>Important:</strong> RehabAssist is an exercise-form assistant built as a university research project. It is <strong>not a medical device</strong>, it does not diagnose any condition, and it is not a replacement for a qualified physiotherapist. Always follow the exercise programme prescribed by your own clinician, and stop and seek advice if an exercise causes pain.
          </div>
        </div>
      </section>

      <section className="section alt">
        <div className="container">
          <h2>Project team</h2>
          <p style={{ marginTop: 10 }}>Lahore Garrison University — Department of Computer Science · Final Year Project (Industrial · Research and Development · Computer Vision / AI-ML)</p>
          <div className="grid cols-2" style={{ marginTop: 14 }}>
            <div className="card"><h3>Group members</h3><p>Abdul Sami — FA23-BSCS-194<br />Faraz Ashir — FA23-BSCS-195</p></div>
            <div className="card"><h3>Supervision</h3><p>Supervisor: Sir Haseeb Ur Rehman<br />Co-Supervisor: Muhammad Nauman</p></div>
          </div>
        </div>
      </section>
    </>
  )
}
