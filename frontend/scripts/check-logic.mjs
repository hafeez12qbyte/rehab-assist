// Node check for the angle maths + rep-counting state machine.
// Run: node scripts/check-logic.mjs
import { calculateAngle, RepCounter, EXERCISES, evaluateForm, getExercise } from '../src/lib/exercises.js'

let failures = 0
const eq = (label, got, want) => {
  const ok = got === want
  if (!ok) failures++
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}: got ${got}, want ${want}`)
}

// --- angle maths (points on a plane) ---
// Straight line: a(0,1) b(0,0) c(0,-1) -> 180
eq('straight line angle', calculateAngle({ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 0, y: -1 }), 180)
// Right angle: a(0,1) b(0,0) c(1,0) -> 90
eq('right angle', calculateAngle({ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 1, y: 0 }), 90)
// 45 degrees
eq('45 degree angle', calculateAngle({ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 1, y: -1 }), 135)

// --- rep counting: squat (direction down) ---
function runAngles(exerciseId, angles) {
  const counter = new RepCounter(getExercise(exerciseId).counter)
  const events = []
  angles.forEach((a) => { const e = counter.update(a); if (e) events.push(e) })
  return { counter, events }
}
const feed = (seq, steps = 5) => {
  // expand a keyframe sequence into smooth steps so thresholds are crossed gradually
  const out = []
  for (let i = 0; i < seq.length - 1; i++) {
    for (let s = 0; s < steps; s++) out.push(Math.round(seq[i] + ((seq[i + 1] - seq[i]) * s) / steps))
  }
  out.push(seq[seq.length - 1])
  return out
}

// One good squat: 170 -> 85 (good depth) -> 170
let r = runAngles('squat', feed([170, 85, 170]))
eq('squat good rep total', r.counter.total, 1)
eq('squat good rep correct', r.counter.correct, 1)
// One shallow squat: 170 -> 130 (crosses mid 140, never reaches 110) -> 170 = incorrect rep
r = runAngles('squat', feed([170, 130, 170]))
eq('squat shallow rep total', r.counter.total, 1)
eq('squat shallow rep correct', r.counter.correct, 0)
// Small wobble that never crosses mid threshold = no rep
r = runAngles('squat', feed([170, 155, 170]))
eq('squat wobble no rep', r.counter.total, 0)
// Three good squats in a row
r = runAngles('squat', feed([170, 90, 170, 88, 170, 95, 170]))
eq('squat x3 total', r.counter.total, 3)
eq('squat x3 correct', r.counter.correct, 3)

// Bicep curl (down): good curl to 45
r = runAngles('bicep-curl', feed([170, 45, 170]))
eq('curl good rep', r.counter.correct, 1)
// Shoulder abduction (up): raise to 120 = correct, raise to 65 = incorrect
r = runAngles('shoulder-abduction', feed([15, 120, 15]))
eq('abduction good rep', r.counter.correct, 1)
r = runAngles('shoulder-abduction', feed([15, 65, 15]))
eq('abduction low rep total', r.counter.total, 1)
eq('abduction low rep correct', r.counter.correct, 0)
// Knee extension (up): straighten to 172 = correct
r = runAngles('knee-extension', feed([90, 172, 90]))
eq('knee extension good rep', r.counter.correct, 1)
// Leg raise (down): hip to 85 = correct
r = runAngles('leg-raise', feed([175, 85, 175]))
eq('leg raise good rep', r.counter.correct, 1)

// --- form evaluation ---
eq('squat deep is correct', evaluateForm(getExercise('squat'), 95).status, 'correct')
eq('squat shallow is incorrect', evaluateForm(getExercise('squat'), 130).status, 'incorrect')
eq('squat standing is neutral', evaluateForm(getExercise('squat'), 170).status, 'neutral')
eq('abduction high is correct', evaluateForm(getExercise('shoulder-abduction'), 110).status, 'correct')
eq('all exercises present', EXERCISES.length, 5)

console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL CHECKS PASSED')
process.exit(failures ? 1 : 0)
