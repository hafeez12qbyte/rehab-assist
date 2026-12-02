import { useEffect, useRef, useState, useCallback } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Pose, POSE_CONNECTIONS } from '@mediapipe/pose'
import { Camera } from '@mediapipe/camera_utils'
import { drawConnectors, drawLandmarks } from '@mediapipe/drawing_utils'
import { EXERCISES, getExercise, RepCounter, evaluateForm, framingScore, accuracyOf } from '../lib/exercises'
import { currentUser, saveSession } from '../lib/store'

function speak(text, force = false) {
  if (!('speechSynthesis' in window)) return
  const now = Date.now()
  if (!force && now - (speak._last || 0) < 3500) return
  if (!force && speak._lastText === text) return
  speak._last = now
  speak._lastText = text
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.rate = 1.02
  window.speechSynthesis.speak(u)
}

export default function LiveSession() {
  const user = currentUser()
  const [params] = useSearchParams()
  const [exerciseId, setExerciseId] = useState(params.get('exercise') || 'squat')
  const exercise = getExercise(exerciseId)

  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const poseRef = useRef(null)
  const cameraRef = useRef(null)
  const counterRef = useRef(new RepCounter(exercise.counter))
  const pausedRef = useRef(false)
  const voiceRef = useRef(true)
  const statusRef = useRef('neutral')
  const lastUiRef = useRef(0)

  const [cameraOn, setCameraOn] = useState(false)
  const [paused, setPaused] = useState(false)
  const [angle, setAngle] = useState(null)
  const [feedback, setFeedback] = useState({ status: 'neutral', message: 'Start the camera, step back so your full body is in frame, then begin.' })
  const [reps, setReps] = useState({ total: 0, correct: 0 })
  const [targetReps, setTargetReps] = useState(10)
  const [seconds, setSeconds] = useState(0)
  const [framingBad, setFramingBad] = useState(false)
  const [voiceOn, setVoiceOn] = useState(true)
  const [error, setError] = useState('')
  const [savedSummary, setSavedSummary] = useState(null)

  // Timer
  useEffect(() => {
    if (!cameraOn || paused) return undefined
    const t = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [cameraOn, paused])

  const resetCounts = useCallback((exId) => {
    counterRef.current = new RepCounter(getExercise(exId).counter)
    setReps({ total: 0, correct: 0 })
    setSeconds(0)
    setAngle(null)
    setSavedSummary(null)
    setFeedback({ status: 'neutral', message: 'Start the camera, step back so your full body is in frame, then begin.' })
  }, [])

  const changeExercise = (id) => { setExerciseId(id); resetCounts(id) }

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
    if (landmarks) {
      const color = statusRef.current === 'correct' ? '#22c55e' : statusRef.current === 'incorrect' ? '#ef4444' : '#e2e8f0'
      drawConnectors(ctx, landmarks, POSE_CONNECTIONS, { color, lineWidth: 4 })
      drawLandmarks(ctx, landmarks, { color: '#ffffff', fillColor: color, lineWidth: 2, radius: 4 })

      const exNow = getExercise(exerciseIdRef.current)
      const a = exNow.getAngle(landmarks)
      const score = framingScore(landmarks, exNow)
      const now = Date.now()
      if (now - lastUiRef.current > 120) {
        lastUiRef.current = now
        setAngle(a)
        setFramingBad(score < 0.5)
        if (score < 0.5) {
          setFeedback({ status: 'incorrect', message: 'I cannot see you clearly — step back and make sure your full body is in frame, with good lighting.' })
          statusRef.current = 'incorrect'
        } else if (!pausedRef.current) {
          const fb = evaluateForm(exNow, a)
          statusRef.current = fb.status
          setFeedback(fb)
          if (voiceRef.current && fb.status === 'incorrect') speak(fb.message)
        }
      }
      if (!pausedRef.current && score >= 0.5 && a !== null) {
        const event = counterRef.current.update(a)
        if (event) {
          const total = counterRef.current.total
          const correct = counterRef.current.correct
          setReps({ total, correct })
          if (voiceRef.current) {
            speak(event.correct ? `Rep ${total}. Good form.` : `Rep ${total}. Check your form.`, true)
          }
        }
      }
    }
    ctx.restore()
  }, [])

  const exerciseIdRef = useRef(exerciseId)
  exerciseIdRef.current = exerciseId

  const startCamera = async () => {
    setError('')
    try {
      if (!poseRef.current) {
        const pose = new Pose({ locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}` })
        pose.setOptions({ modelComplexity: 1, smoothLandmarks: true, enableSegmentation: false, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 })
        pose.onResults(onResults)
        poseRef.current = pose
      } else {
        poseRef.current.onResults(onResults)
      }
      if (!cameraRef.current) {
        const cam = new Camera(videoRef.current, {
          onFrame: async () => { await poseRef.current.send({ image: videoRef.current }) },
          width: 960, height: 720,
        })
        cameraRef.current = cam
      }
      await cameraRef.current.start()
      setCameraOn(true)
      setPaused(false)
      pausedRef.current = false
      if (voiceRef.current) speak('Camera started. Step back so your full body is in frame.', true)
    } catch (err) {
      console.error(err)
      setError('Camera could not be started. Please allow camera permission in your browser and try again. RehabAssist needs camera access for pose detection — the video is processed on this device only.')
    }
  }

  const stopCamera = () => {
    if (cameraRef.current) cameraRef.current.stop()
    setCameraOn(false)
    setPaused(false)
    pausedRef.current = false
  }

  useEffect(() => () => {
    if (cameraRef.current) cameraRef.current.stop()
    if (poseRef.current) poseRef.current.close()
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }, [])

  const togglePause = () => {
    const next = !paused
    setPaused(next)
    pausedRef.current = next
  }

  const toggleVoice = () => {
    const next = !voiceOn
    setVoiceOn(next)
    voiceRef.current = next
    if (!next && 'speechSynthesis' in window) window.speechSynthesis.cancel()
  }

  const endSession = () => {
    stopCamera()
    if (reps.total === 0) {
      setError('No repetitions were recorded, so there is nothing to save yet. Start the camera and complete at least one rep, then end the session.')
      return
    }
    setError('')
    const record = saveSession(user.email, {
      exerciseId,
      exerciseName: exercise.name,
      date: new Date().toISOString(),
      durationSeconds: seconds,
      totalReps: reps.total,
      correctReps: reps.correct,
      targetReps,
    })
    setSavedSummary(record)
    if (voiceRef.current) speak(`Session saved. ${reps.total} repetitions, ${accuracyOf(record)} percent correct.`, true)
  }

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0')
  const ss = String(seconds % 60).padStart(2, '0')
  const accuracy = reps.total ? Math.round((reps.correct / reps.total) * 100) : 0
  const targetPct = Math.min(100, Math.round((reps.total / Math.max(1, targetReps)) * 100))

  return (
    <section className="section">
      <div className="container">
        <h1 style={{ fontSize: '2rem' }}>Live Session</h1>
        <p style={{ color: 'var(--slate)', maxWidth: 760 }}>Your camera video is processed on this device by MediaPipe Pose — nothing is uploaded. The skeleton turns <strong style={{ color: 'var(--emerald)' }}>green when your form is correct</strong> and <strong style={{ color: 'var(--red)' }}>red when it needs fixing</strong>.</p>

        <div className="session-layout" style={{ marginTop: 20 }}>
          <div>
            <div className="camera-box">
              <video ref={videoRef} playsInline muted />
              <canvas ref={canvasRef} width={960} height={720} />
              {cameraOn && <span className={`status-pill ${feedback.status}`}>{feedback.status === 'correct' ? 'CORRECT FORM' : feedback.status === 'incorrect' ? 'CHECK YOUR FORM' : 'GET READY'}</span>}
              {cameraOn && angle !== null && <span className="angle-badge">{exercise.joint}: {angle}°</span>}
              {!cameraOn && (
                <div className="camera-placeholder">
                  <div>
                    <p style={{ fontSize: '1.1rem', fontWeight: 700 }}>Camera is off</p>
                    <p>Choose your exercise, then start the camera.<br />{exercise.camera}</p>
                    <button className="btn" onClick={startCamera}>Start camera</button>
                  </div>
                </div>
              )}
            </div>
            {framingBad && cameraOn && <div className="framing-warning">Step back — make sure your full body is in frame and the room is well lit, so the camera can track your joints.</div>}
            <div className={`feedback-box ${feedback.status}`} aria-live="polite">{feedback.message}</div>
            {error && <div className="form-error">{error}</div>}
            {savedSummary && (
              <div className="form-ok">
                Session saved: {savedSummary.totalReps} reps · {savedSummary.correctReps} correct · {accuracyOf(savedSummary)}% accuracy.
                {' '}<Link to="/dashboard">View dashboard</Link> · <Link to="/history">View history</Link>
              </div>
            )}
          </div>

          <div className="card">
            <div className="form">
              <label htmlFor="exercise">Exercise</label>
              <select id="exercise" value={exerciseId} onChange={(e) => changeExercise(e.target.value)} disabled={cameraOn}>
                {EXERCISES.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
              <label htmlFor="target">Target repetitions</label>
              <select id="target" value={targetReps} onChange={(e) => setTargetReps(Number(e.target.value))}>
                {[5, 8, 10, 12, 15, 20].map((n) => <option key={n} value={n}>{n} reps</option>)}
              </select>
            </div>

            <div className="stat-row">
              <div className="stat"><div className="num">{reps.total}</div><div className="lbl">Reps</div></div>
              <div className="stat"><div className="num" style={{ color: 'var(--emerald)' }}>{reps.correct}</div><div className="lbl">Correct</div></div>
              <div className="stat"><div className="num" style={{ color: 'var(--red)' }}>{reps.total - reps.correct}</div><div className="lbl">Incorrect</div></div>
            </div>
            <div className="stat-row" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <div className="stat"><div className="num">{accuracy}%</div><div className="lbl">Accuracy</div></div>
              <div className="stat"><div className="num">{mm}:{ss}</div><div className="lbl">Time</div></div>
            </div>
            <p style={{ fontWeight: 600, fontSize: '.9rem', marginBottom: 6 }}>Target progress: {reps.total} / {targetReps} reps{reps.total >= targetReps ? ' — target reached, well done!' : ''}</p>
            <div className="progress-track"><div className="progress-fill" style={{ width: `${targetPct}%` }} /></div>

            <div className="controls-row">
              {!cameraOn ? (
                <button className="btn" onClick={startCamera}>Start camera</button>
              ) : (
                <>
                  <button className="btn secondary" onClick={togglePause}>{paused ? 'Resume' : 'Pause'}</button>
                  <button className="btn danger" onClick={endSession}>End &amp; save session</button>
                </>
              )}
              <button className="btn ghost" onClick={toggleVoice}>{voiceOn ? 'Voice: On' : 'Voice: Off'}</button>
              <button className="btn ghost" onClick={() => resetCounts(exerciseId)} disabled={cameraOn}>Reset counts</button>
            </div>

            <div style={{ marginTop: 18 }}>
              <h3 style={{ fontSize: '1rem' }}>Target for this exercise</h3>
              <p style={{ fontSize: '.93rem' }}>{exercise.targetSummary}</p>
              <h3 style={{ fontSize: '1rem' }}>Watch out for</h3>
              <ul style={{ fontSize: '.93rem', paddingLeft: 18, margin: 0 }}>
                {exercise.mistakes.slice(0, 3).map((m) => <li key={m}>{m}</li>)}
              </ul>
              <p style={{ fontSize: '.85rem', color: 'var(--muted)', marginTop: 12 }}>Full instructions are in the <Link to="/exercises">Exercise Library</Link>. Stop if any movement causes pain.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
