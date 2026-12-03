// Node checks for the pure movement logic in src/lib/exercises.js.
// Run: node scripts/check-logic.mjs  (no dependencies required)
import {
  EXERCISES, RepCounter, calculateAngle, createRomTracker, evaluateForm, framingScore, getExercise, LM,
} from '../src/lib/exercises.js'

let passed = 0
let failed = 0
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected)
  if (ok) { passed += 1; console.log(`  PASS  ${label}`) }
  else { failed += 1; console.log(`  FAIL  ${label} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`) }
}

// --- calculateAngle ---------------------------------------------------------
console.log('calculateAngle')
check('straight line = 180', calculateAngle({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }), 180)
check('right angle = 90', calculateAngle({ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 1, y: 0 }), 90)
check('45 degrees', calculateAngle({ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 1, y: 1 }), 45)
check('missing point = null', calculateAngle(null, { x: 0, y: 0 }, { x: 1, y: 0 }), null)

// --- RepCounter + evaluateForm, generically for every exercise --------------
function feed(counter, angles) {
  let completions = []
  for (const a of angles) {
    const r = counter.update(a)
    if (r) completions.push(r)
  }
  return completions
}

for (const ex of EXERCISES) {
  console.log(`\n${ex.name}`)
  const { direction, midThreshold, returnThreshold, correctExtreme } = ex.counter
  const down = direction === 'down'
  const rest = down ? returnThreshold + 15 : returnThreshold - 15
  const goodExtreme = down ? correctExtreme - 15 : correctExtreme + 15
  const shallowExtreme = down ? correctExtreme + 12 : correctExtreme - 12
  // sanity: the shallow attempt must actually start (cross mid) but not score correct
  const shallowStarts = down ? shallowExtreme <= midThreshold : shallowExtreme >= midThreshold

  let c = new RepCounter(ex.counter)
  let done = feed(c, [rest, rest, goodExtreme, goodExtreme, rest])
  check('one good rep completes once', done.length, 1)
  check('one good rep is correct', done[0]?.correct, true)
  check('counter totals after good rep', [c.total, c.correct, c.incorrect], [1, 1, 0])

  if (shallowStarts) {
    c = new RepCounter(ex.counter)
    done = feed(c, [rest, shallowExtreme, rest])
    check('one shallow rep completes once', done.length, 1)
    check('shallow rep is incorrect', done[0]?.correct, false)
  }

  c = new RepCounter(ex.counter)
  done = feed(c, [rest, goodExtreme, rest, goodExtreme, rest, goodExtreme, rest])
  check('three good reps counted', [done.length, c.total, c.correct], [3, 3, 3])

  c = new RepCounter(ex.counter)
  done = feed(c, [rest, rest, rest])
  check('no movement = no reps', [done.length, c.total], [0, 0])

  c = new RepCounter(ex.counter)
  done = feed(c, [null, rest, undefined, goodExtreme, null, rest])
  check('null angles are ignored safely', [done.length, c.total], [1, 1])

  check('evaluateForm at good extreme = correct', evaluateForm(ex, goodExtreme).status, 'correct')
  if (shallowStarts) check('evaluateForm at shallow extreme = incorrect', evaluateForm(ex, shallowExtreme).status, 'incorrect')
  check('evaluateForm at rest = neutral', evaluateForm(ex, rest).status, 'neutral')
  check('evaluateForm with no angle = neutral', evaluateForm(ex, null).status, 'neutral')
}

// --- getAngle from synthetic landmarks --------------------------------------
console.log('\ngetAngle from synthetic landmarks')
function landmarksWith(map) {
  const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.99 }))
  for (const [idx, pt] of Object.entries(map)) lm[Number(idx)] = { ...pt, visibility: 0.99 }
  return lm
}
// Both knees bent at exactly 90°: hip above knee, ankle to the side of knee.
const squatLm = landmarksWith({
  [LM.LEFT_HIP]: { x: 0.4, y: 0.3 }, [LM.LEFT_KNEE]: { x: 0.4, y: 0.55 }, [LM.LEFT_ANKLE]: { x: 0.65, y: 0.55 },
  [LM.RIGHT_HIP]: { x: 0.6, y: 0.3 }, [LM.RIGHT_KNEE]: { x: 0.6, y: 0.55 }, [LM.RIGHT_ANKLE]: { x: 0.85, y: 0.55 },
})
check('squat getAngle at 90° knees', getExercise('squat').getAngle(squatLm), 90)
// Left elbow fully straight (180°): shoulder–elbow–wrist colinear.
const curlLm = landmarksWith({
  [LM.LEFT_SHOULDER]: { x: 0.3, y: 0.3 }, [LM.LEFT_ELBOW]: { x: 0.3, y: 0.5 }, [LM.LEFT_WRIST]: { x: 0.3, y: 0.7 },
})
check('curl getAngle with straight arm', getExercise('bicep-curl').getAngle(curlLm), 180)
check('framingScore with visible landmarks = ~0.99', Math.round(framingScore(squatLm, getExercise('squat')) * 100), 99)
check('framingScore with no landmarks = 0', framingScore(null, getExercise('squat')), 0)
check('getExercise falls back to first exercise', getExercise('nope').id, 'squat')

// --- createRomTracker ---------------------------------------------------------
console.log('\ncreateRomTracker')
{
  const t = createRomTracker()
  check('empty tracker has no min/max/rom', [t.min, t.max, t.rom], [null, null, null])
  t.update(null); t.update(undefined); t.update(NaN)
  check('null/undefined/NaN angles are ignored', [t.min, t.max, t.rom], [null, null, null])
  t.update(170)
  check('single angle sets min and max, rom 0', [t.min, t.max, t.rom], [170, 170, 0])
  t.update(95); t.update(150); t.update(88)
  check('min/max track the extremes seen', [t.min, t.max], [88, 170])
  check('rom = max - min', t.rom, 82)
  const fresh = createRomTracker()
  check('a new tracker starts empty (no shared state)', [fresh.min, fresh.max, fresh.rom], [null, null, null])
}

console.log(`\n${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
