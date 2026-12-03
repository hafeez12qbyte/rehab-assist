import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  EXERCISES, RepCounter, createRomTracker, evaluateForm, framingScore, getExercise,
} from '../lib/exercises'
import { addSession } from '../lib/store'

const FORM_COLORS = { correct: '#22c55e', incorrect: '#ef4444', neutral: '#e2e8f0' }
const FRAMING_MIN = 0.5
const UI_THROTTLE_MS = 120

// MediaPipe's legacy web packages ship UMD builds whose npm named exports
// break under Vite/Rollup interop — the production bundle threw
// "Pose is not a constructor". The reliable route (MediaPipe's documented
// web setup) is to load the same pinned builds as classic scripts from the
// CDN and use the globals they define: window.Pose, window.Camera,
// window.drawConnectors, window.drawLandmarks, window.POSE_CONNECTIONS.
const MP_POSE_VERSION = '0.5.1675469404'
const MP_SCRIPTS = [
  `https://cdn.jsdelivr.net/npm/@mediapipe/pose@${MP_POSE_VERSION}/pose.js`,
  'https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils@0.3.1675466862/camera_utils.js',
  'https://cdn.jsdelivr.net/npm/@mediapipe/drawing_utils@0.3.1675466124/drawing_utils.js',
]

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const el = document.createElement('script')
    el.src = src
    el.crossOrigin = 'anonymous'
    el.onload = () => resolve()
    el.onerror = () => reject(new Error(`Could not load ${src}`))
    document.head.appendChild(el)
  })
}

let mediaPipePromise = null
function loadMediaPipe() {
  if (window.Pose && window.Camera && window.drawConnectors) return Promise.resolve()
  if (!mediaPipePromise) {
    mediaPipePromise = (async () => {
      for (const src of MP_SCRIPTS) await loadScript(src)
      if (!window.Pose || !window.Camera) throw new Error('Pose library did not initialise after loading.')
    })().catch((err) => { mediaPipePromise = null; throw err })
  }
  return mediaPipePromise
}

const IDLE_SNAPSHOT = {
  angle: null, status: 'neutral', message: 'Press “Start camera” when you are ready.',
  framing: 1, total: 0, correct: 0, incorrect: 0,
}

function formatTime(totalSec) {
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export default function LiveSession({ user }) {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [exerciseId, setExerciseId] = useState(() => getExercise(searchParams.get('exercise')).id)
  const exercise = useMemo(() => getExercise(exerciseId), [exerciseId])

  const [phase, setPhase] = useState('idle') // idle | starting | running | error
  const [paused, setPaused] = useState(false)
  const [voiceOn, setVoiceOn] = useState(true)
  const [targetReps, setTargetReps] = useState(10)
  const [elapsedSec, setElapsedSec] = useState(0)
  const [snapshot, setSnapshot] = useState(IDLE_SNAPSHOT)
  const [errorMsg, setErrorMsg] = useState('')
  const [saveError, setSaveError] = useState('')
  const [showPainPrompt, setShowPainPrompt] = useState(false)
  const [painRating, setPainRating] = useState(null)

  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const poseRef = useRef(null)
  const cameraRef = useRef(null)
  const counterRef = useRef(new RepCounter(exercise.counter))
  const romTrackerRef = useRef(createRomTracker())
  const exerciseRef = useRef(exercise)
  const pausedRef = useRef(false)
  const voiceRef = useRef(true)
  const lastUiRef = useRef(0)
  const lastVoiceWarnRef = useRef(0)
  const startedAtRef = useRef(null)

  // Keep the frame-loop refs in sync with the latest render values.
  useEffect(() => { exerciseRef.current = exercise }, [exercise])
  useEffect(() => { pausedRef.current = paused }, [paused])
  useEffect(() => { voiceRef.current = voiceOn }, [voiceOn])

  const speak = useCallback((text) => {
    if (!voiceRef.current || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const utter = new SpeechSynthesisUtterance(text)
    utter.rate = 1.02
    window.speechSynthesis.speak(utter)
  }, [])

  // Session clock — ticks only while running and unpaused.
  useEffect(() => {
    if (phase !== 'running' || paused) return undefined
    const t = setInterval(() => setElapsedSec((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [phase, paused])

  const resetCounters = useCallback((ex) => {
    counterRef.current = new RepCounter(ex.counter)
    romTrackerRef.current = createRomTracker()
    setSnapshot(IDLE_SNAPSHOT)
    setElapsedSec(0)
    setSaveError('')
    setShowPainPrompt(false)
    setPainRating(null)
    startedAtRef.current = null
  }, [])

  const handleExerciseChange = (e) => {
    const next = getExercise(e.target.value)
    setExerciseId(next.id)
    resetCounters(next)
  }

  const onResults = useCallback((results) => {
    const canvas = canvasRef.current
    const video = videoRef.current
    if (!canvas || !video) return
    const ctx = canvas.getContext('2d')
    if (canvas.width !== video.videoWidth && video.videoWidth) {
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
    }
    ctx.save()
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    const landmarks = results.poseLandmarks
    const ex = exerciseRef.current
    if (landmarks) {
      const angle = ex.getAngle(landmarks)
      const form = evaluateForm(ex, angle)
      const framing = framingScore(landmarks, ex)
      if (!pausedRef.current) romTrackerRef.current.update(angle)
      const completion = pausedRef.current ? null : counterRef.current.update(angle)

      window.drawConnectors(ctx, landmarks, window.POSE_CONNECTIONS, {
        color: FORM_COLORS[form.status], lineWidth: 3,
      })
      window.drawLandmarks(ctx, landmarks, { color: '#ffffff', fillColor: FORM_COLORS[form.status], radius: 3 })

      if (completion) {
        const c = counterRef.current
        speak(completion.correct
          ? `Rep ${c.total}. Good form.`
          : `Rep ${c.total}. ${ex.tooShallowText}`)
      }
      if (framing < FRAMING_MIN && Date.now() - lastVoiceWarnRef.current > 8000) {
        lastVoiceWarnRef.current = Date.now()
        speak('I cannot see you clearly. Step back so your whole body is in the frame.')
      }

      const now = performance.now()
      if (now - lastUiRef.current >= UI_THROTTLE_MS) {
        lastUiRef.current = now
        const c = counterRef.current
        setSnapshot({
          angle, status: form.status, message: form.message, framing,
          total: c.total, correct: c.correct, incorrect: c.incorrect,
        })
      }
    }
    ctx.restore()
  }, [speak])

  const startCamera = async () => {
    setErrorMsg('')
    setSaveError('')
    setPhase('starting')
    try {
      // Probe the camera directly first, so a failure can be named exactly
      // (permission blocked vs no camera vs camera busy) instead of one
      // generic message. MediaPipe opens its own stream right after.
      if (!navigator.mediaDevices?.getUserMedia) {
        throw Object.assign(new Error('getUserMedia is not available in this browser.'), { name: 'UnsupportedError' })
      }
      const probe = await navigator.mediaDevices.getUserMedia({ video: true })
      probe.getTracks().forEach((t) => t.stop())
      await loadMediaPipe()
      if (!poseRef.current) {
        const pose = new window.Pose({
          locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose@${MP_POSE_VERSION}/${file}`,
        })
        pose.setOptions({
          modelComplexity: 1,
          smoothLandmarks: true,
          enableSegmentation: false,
          minDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5,
        })
        pose.onResults(onResults)
        poseRef.current = pose
      }
      if (!cameraRef.current) {
        cameraRef.current = new window.Camera(videoRef.current, {
          onFrame: async () => {
            if (!pausedRef.current && videoRef.current) {
              await poseRef.current.send({ image: videoRef.current })
            }
          },
          width: 640,
          height: 480,
        })
      }
      if (!startedAtRef.current) startedAtRef.current = new Date().toISOString()
      await cameraRef.current.start()
      setPhase('running')
      speak(`Starting ${exerciseRef.current.name}. ${exerciseRef.current.restText}`)
    } catch (err) {
      console.error('Camera start failed:', err)
      setPhase('error')
      const name = err?.name || ''
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
        setErrorMsg('Camera permission is blocked for this site. Click the lock/camera icon in the browser address bar, set Camera to "Allow", then reload this page and press "Start camera" again.')
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') {
        setErrorMsg('No camera was found on this device. Connect a webcam (or open this page on a device with a camera), then press "Start camera" again.')
      } else if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') {
        setErrorMsg('The camera is busy — another app (Zoom, Teams, WhatsApp, another browser tab) is using it. Close that app or tab, then press "Start camera" again.')
      } else if (name === 'UnsupportedError') {
        setErrorMsg('This browser cannot access a camera here. Use the latest Chrome or Edge and open the page over its normal https address.')
      } else {
        setErrorMsg(`The camera or the pose model could not be started. Check your internet connection (the pose model loads once from a CDN) and press "Start camera" again. (Detail: ${err?.message || 'unknown error'})`)
      }
    }
  }

  const stopCamera = useCallback(() => {
    try { cameraRef.current?.stop() } catch { /* already stopped */ }
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    setPhase('idle')
    setPaused(false)
    setShowPainPrompt(false)
    setPainRating(null)
  }, [])

  // Full cleanup on unmount — camera, model and speech never leak.
  useEffect(() => () => {
    try { cameraRef.current?.stop() } catch { /* noop */ }
    try { poseRef.current?.close() } catch { /* noop */ }
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }, [])

  // Ending a session first asks for a pain self-rating (0–10, skippable);
  // the actual save happens in saveSession() once the panel is confirmed.
  const endAndSave = () => {
    const c = counterRef.current
    if (c.total === 0) {
      setSaveError('Nothing to save yet — complete at least one repetition first. A partial movement that returns to the start position counts as one rep.')
      return
    }
    setSaveError('')
    setShowPainPrompt(true)
  }

  const saveSession = async (rating) => {
    const c = counterRef.current
    const rom = romTrackerRef.current
    await addSession(user.id, {
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      startedAt: startedAtRef.current ?? new Date().toISOString(),
      durationSec: elapsedSec,
      totalReps: c.total,
      correctReps: c.correct,
      incorrectReps: c.incorrect,
      minAngle: rom.min === null ? null : Math.round(rom.min),
      maxAngle: rom.max === null ? null : Math.round(rom.max),
      painRating: rating,
    })
    stopCamera()
    navigate('/dashboard')
  }

  const running = phase === 'running' || phase === 'starting'
  const progress = targetReps > 0 ? Math.min(100, Math.round((snapshot.total / targetReps) * 100)) : 0
  const accuracy = snapshot.total ? Math.round((snapshot.correct / snapshot.total) * 100) : null

  return (
    <main className="container">
      <div className="page-head">
        <p className="eyebrow">Live session</p>
        <h2>Camera-checked exercise</h2>
        <p className="lead">Your video is processed on this device only — nothing is uploaded.</p>
      </div>

      <div className="section session-layout" style={{ paddingTop: 24 }}>
        <div>
          <div className="stage">
            <video ref={videoRef} playsInline muted aria-label="Your camera feed" />
            <canvas ref={canvasRef} aria-hidden="true" />
            {!running && phase !== 'error' && (
              <div className="stage-placeholder">
                <strong style={{ fontSize: '1.1rem', color: '#fff' }}>Camera is off</strong>
                <span>Set up using the guidance on the right, then start the camera.<br />Full body in frame, good light, 2–3 metres back.</span>
              </div>
            )}
            {running && (
              <>
                <span className={`pill ${snapshot.status}`} role="status">
                  {paused ? 'PAUSED' : snapshot.status === 'correct' ? '✓ CORRECT FORM' : snapshot.status === 'incorrect' ? '✗ CHECK YOUR FORM' : 'GET READY'}
                </span>
                <span className="angle-badge">
                  <span className="num">{snapshot.angle === null ? '—' : `${snapshot.angle}°`}</span>
                  <span className="lbl">{exercise.joint} angle</span>
                </span>
                {snapshot.framing < FRAMING_MIN && !paused && (
                  <span className="framing-warning">⚠ You are not fully visible — step back and make sure your whole body is in the frame.</span>
                )}
              </>
            )}
          </div>
          {phase === 'error' && <p className="form-error" role="alert" style={{ marginTop: 16 }}>{errorMsg}</p>}
          {saveError && <p className="form-error" role="alert" style={{ marginTop: 16 }}>{saveError}</p>}
          {showPainPrompt ? (
            <div className="card" style={{ marginTop: 16 }} role="group" aria-label="Pain rating">
              <h3 style={{ marginTop: 0 }}>How much pain did you feel during this session?</h3>
              <p className="small muted" style={{ marginTop: 0 }}>
                Tap a number — 0 means no pain at all, 10 means the worst pain imaginable.
                This helps track whether an exercise is right for you.
              </p>
              <div className="button-row" role="radiogroup" aria-label="Pain rating from 0 to 10">
                {Array.from({ length: 11 }, (_, n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={painRating === n}
                    className={`btn small-btn ${painRating === n ? '' : 'ghost'}`}
                    onClick={() => setPainRating(n)}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <div className="toggle-row small" style={{ marginTop: 8 }}>
                <span>0 = No pain</span>
                <span>10 = Worst pain</span>
              </div>
              <div className="button-row" style={{ marginTop: 14 }}>
                <button type="button" className="btn" disabled={painRating === null} onClick={() => saveSession(painRating)}>
                  Save session
                </button>
                <button type="button" className="btn secondary" onClick={() => saveSession(null)}>Skip</button>
                <button type="button" className="btn ghost" onClick={() => setShowPainPrompt(false)}>Keep exercising</button>
              </div>
            </div>
          ) : (
            <div className="button-row" style={{ marginTop: 16 }}>
              {!running ? (
                <button type="button" className="btn" onClick={startCamera}>Start camera</button>
              ) : (
                <>
                  <button type="button" className="btn secondary" onClick={() => setPaused((p) => !p)}>
                    {paused ? 'Resume' : 'Pause'}
                  </button>
                  <button type="button" className="btn ghost" onClick={stopCamera}>Stop camera</button>
                  <button type="button" className="btn" onClick={endAndSave}>End &amp; save session</button>
                </>
              )}
            </div>
          )}
        </div>

        <div className="side-stack">
          <div className="card">
            <div className="field" style={{ marginBottom: 12 }}>
              <label htmlFor="exercise-select">Exercise</label>
              <select id="exercise-select" value={exerciseId} onChange={handleExerciseChange}>
                {EXERCISES.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="target-reps">Target repetitions</label>
              <select id="target-reps" value={targetReps} onChange={(e) => setTargetReps(Number(e.target.value))}>
                {[5, 8, 10, 12, 15, 20].map((n) => <option key={n} value={n}>{n} reps</option>)}
              </select>
            </div>
          </div>

          <div className="card">
            <div className="stat-row">
              <div className="stat-box"><span className="num">{snapshot.total}</span><span className="lbl">Reps</span></div>
              <div className="stat-box"><span className="num good">{snapshot.correct}</span><span className="lbl">Correct</span></div>
              <div className="stat-box"><span className="num bad">{snapshot.incorrect}</span><span className="lbl">Incorrect</span></div>
            </div>
            <div style={{ marginTop: 14 }}>
              <div className="toggle-row small" style={{ marginBottom: 6 }}>
                <span><strong>{snapshot.total}</strong> of {targetReps} target reps</span>
                <span>{accuracy === null ? '—' : `${accuracy}% accuracy`} · {formatTime(elapsedSec)}</span>
              </div>
              <div className="progress-track" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
                <div className="progress-fill" style={{ width: `${progress}%` }} />
              </div>
            </div>
            <div className={`feedback-box ${snapshot.status}`} style={{ marginTop: 14 }} role="status" aria-live="polite">
              {paused ? 'Session paused. Resume when you are ready.' : snapshot.message}
            </div>
            <div className="toggle-row" style={{ marginTop: 14 }}>
              <span className="small"><strong>Voice feedback</strong><br /><span className="muted">Spoken rep counts and corrections</span></span>
              <button type="button" className="btn ghost small-btn" aria-pressed={voiceOn} onClick={() => setVoiceOn((v) => !v)}>
                {voiceOn ? 'On' : 'Off'}
              </button>
            </div>
          </div>

          <div className="card">
            <h3>Camera setup — {exercise.name}</h3>
            <p className="small muted">{exercise.camera}</p>
            <h4 style={{ margin: '10px 0 6px' }}>Target</h4>
            <p className="small" style={{ margin: 0 }}>{exercise.targetSummary}</p>
            <h4 style={{ margin: '12px 0 6px' }}>Remember</h4>
            <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
              {exercise.mistakes.slice(0, 3).map((m) => <li key={m}>{m}</li>)}
            </ul>
          </div>
        </div>
      </div>
    </main>
  )
}
