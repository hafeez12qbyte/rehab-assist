// RehabAssist v2 — exercise definitions, joint-angle maths, form evaluation
// and the rep-counting state machine.
//
// This module is deliberately pure (no React, no DOM, no storage) so the whole
// movement logic can be verified in Node with synthetic data — see
// scripts/check-logic.mjs. UI components import from here and add no maths
// of their own.

// ---------------------------------------------------------------------------
// MediaPipe Pose landmark indices (33-point model)
// ---------------------------------------------------------------------------
export const LM = Object.freeze({
  LEFT_SHOULDER: 11, RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13, RIGHT_ELBOW: 14,
  LEFT_WRIST: 15, RIGHT_WRIST: 16,
  LEFT_HIP: 23, RIGHT_HIP: 24,
  LEFT_KNEE: 25, RIGHT_KNEE: 26,
  LEFT_ANKLE: 27, RIGHT_ANKLE: 28,
})

const TRIPLES = {
  kneeLeft: [LM.LEFT_HIP, LM.LEFT_KNEE, LM.LEFT_ANKLE],
  kneeRight: [LM.RIGHT_HIP, LM.RIGHT_KNEE, LM.RIGHT_ANKLE],
  elbowLeft: [LM.LEFT_SHOULDER, LM.LEFT_ELBOW, LM.LEFT_WRIST],
  elbowRight: [LM.RIGHT_SHOULDER, LM.RIGHT_ELBOW, LM.RIGHT_WRIST],
  shoulderLeft: [LM.LEFT_HIP, LM.LEFT_SHOULDER, LM.LEFT_ELBOW],
  shoulderRight: [LM.RIGHT_HIP, LM.RIGHT_SHOULDER, LM.RIGHT_ELBOW],
  hipLeft: [LM.LEFT_SHOULDER, LM.LEFT_HIP, LM.LEFT_KNEE],
  hipRight: [LM.RIGHT_SHOULDER, LM.RIGHT_HIP, LM.RIGHT_KNEE],
}

// ---------------------------------------------------------------------------
// Angle maths
// ---------------------------------------------------------------------------

/** Angle in degrees (0–180) at vertex `b` of the points a–b–c. Points: {x, y}. */
export function calculateAngle(a, b, c) {
  if (!a || !b || !c) return null
  const radians =
    Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x)
  let angle = Math.abs((radians * 180) / Math.PI)
  if (angle > 180) angle = 360 - angle
  return Math.round(angle)
}

function angleOfTriple(landmarks, triple) {
  const [a, b, c] = triple.map((i) => landmarks[i])
  return calculateAngle(a, b, c)
}

function meanVisibility(landmarks, triple) {
  return triple.reduce((sum, i) => sum + (landmarks[i]?.visibility ?? 0), 0) / triple.length
}

/** Angle from whichever body side the camera sees more clearly. */
function bestSideAngle(landmarks, leftTriple, rightTriple) {
  const triple =
    meanVisibility(landmarks, leftTriple) >= meanVisibility(landmarks, rightTriple)
      ? leftTriple
      : rightTriple
  return angleOfTriple(landmarks, triple)
}

/** Mean of both sides — for bilateral movements (squats) one bad side shows. */
function bothSidesAngle(landmarks, leftTriple, rightTriple) {
  const l = angleOfTriple(landmarks, leftTriple)
  const r = angleOfTriple(landmarks, rightTriple)
  if (l === null) return r
  if (r === null) return l
  return Math.round((l + r) / 2)
}

// ---------------------------------------------------------------------------
// Exercise catalogue
//
// Rep-counter semantics (shared by every exercise):
//   direction 'down' — the primary angle DECREASES during the effort phase
//                      (squat, curl, leg raise)
//   direction 'up'   — the primary angle INCREASES during the effort phase
//                      (arm raise, knee extension)
//   midThreshold     — crossing it in the effort direction starts an attempt
//   returnThreshold  — coming back past it completes and scores the attempt
//   correctExtreme   — the attempt scores CORRECT when its extreme angle
//                      passes this value in the effort direction
// ---------------------------------------------------------------------------
export const EXERCISES = [
  {
    id: 'squat',
    name: 'Squat / Knee Bend',
    joint: 'Knee',
    focus: 'Lower-body strength · knee mobility',
    targetSummary: 'Knee bends to about 90° at the bottom, then back to standing',
    camera: 'Side or three-quarter view, 2–3 metres away, full body in frame, feet shoulder-width apart.',
    instructions: [
      'Stand tall with feet shoulder-width apart, turned slightly side-on to the camera.',
      'Bend your knees and hips as if sitting back into a chair.',
      'Lower until your knee angle reaches about 90°.',
      'Push through your heels and stand fully upright — that is one repetition.',
    ],
    mistakes: [
      'Stopping halfway — partial reps never reach the target angle.',
      'Knees caving inward instead of tracking over the toes.',
      'Folding the trunk far forward instead of sitting back.',
      'Bouncing or rushing — move slowly and under control.',
    ],
    landmarksUsed: [...TRIPLES.kneeLeft, ...TRIPLES.kneeRight],
    getAngle: (lm) => bothSidesAngle(lm, TRIPLES.kneeLeft, TRIPLES.kneeRight),
    counter: { direction: 'down', midThreshold: 140, returnThreshold: 160, correctExtreme: 110 },
    targetZoneText: 'Good depth — knee at or below 110°',
    tooShallowText: 'Go deeper — aim for a 90° knee bend',
    restText: 'Stand tall, then sit back into the squat',
  },
  {
    id: 'bicep-curl',
    name: 'Bicep Curl / Elbow Flexion',
    joint: 'Elbow',
    focus: 'Elbow range of motion · arm strength',
    targetSummary: 'Elbow bends from near 180° (arm straight) to 60° or less (fully curled)',
    camera: 'Side view of the working arm, upper body in frame, elbow visible throughout.',
    instructions: [
      'Stand or sit tall, arm hanging straight down by your side.',
      'Keeping the upper arm still, bend the elbow and lift your hand toward your shoulder.',
      'Curl until your elbow angle is 60° or less.',
      'Lower slowly to a fully straight arm — that is one repetition.',
    ],
    mistakes: [
      'Swinging the shoulder or upper arm instead of bending only the elbow.',
      'Half curls that stop well short of the shoulder.',
      'Not straightening the arm fully between repetitions.',
      'Using momentum instead of a slow, controlled lift.',
    ],
    landmarksUsed: [...TRIPLES.elbowLeft, ...TRIPLES.elbowRight],
    getAngle: (lm) => bestSideAngle(lm, TRIPLES.elbowLeft, TRIPLES.elbowRight),
    counter: { direction: 'down', midThreshold: 110, returnThreshold: 150, correctExtreme: 60 },
    targetZoneText: 'Full curl — elbow at or below 60°',
    tooShallowText: 'Curl further — bring your hand closer to your shoulder',
    restText: 'Straighten your arm fully, then curl again',
  },
  {
    id: 'shoulder-abduction',
    name: 'Shoulder Abduction',
    joint: 'Shoulder',
    focus: 'Shoulder mobility · side arm raise',
    targetSummary: 'Arm raises out to the side to at least 90° (shoulder height), then lowers',
    camera: 'Front view, both shoulders and the working arm fully in frame.',
    instructions: [
      'Stand tall with your arms resting by your sides.',
      'Raise one arm straight out to the side, elbow nearly straight.',
      'Lift to at least shoulder height (90°) — higher if comfortable.',
      'Lower slowly back to your side — that is one repetition.',
    ],
    mistakes: [
      'Shrugging the shoulder up toward the ear while raising.',
      'Bending the elbow heavily instead of raising a straighter arm.',
      'Stopping well below shoulder height.',
      'Leaning the trunk sideways to fake extra height.',
    ],
    landmarksUsed: [...TRIPLES.shoulderLeft, ...TRIPLES.shoulderRight],
    getAngle: (lm) => bestSideAngle(lm, TRIPLES.shoulderLeft, TRIPLES.shoulderRight),
    counter: { direction: 'up', midThreshold: 50, returnThreshold: 30, correctExtreme: 85 },
    targetZoneText: 'Good height — arm at or above 85°',
    tooShallowText: 'Raise higher — aim for at least shoulder height (90°)',
    restText: 'Lower your arm to your side, then raise again',
  },
  {
    id: 'knee-extension',
    name: 'Seated Knee Extension',
    joint: 'Knee',
    focus: 'Quadriceps strength · knee straightening',
    targetSummary: 'Seated knee straightens from about 90° to near 180° (fully straight)',
    camera: 'Side view of the seated leg — hip, knee and ankle all visible.',
    instructions: [
      'Sit on a sturdy chair, feet flat, knees bent at about 90°.',
      'Slowly straighten one knee until the leg is as straight as you can make it.',
      'Hold briefly, squeezing the front of the thigh.',
      'Lower the foot under control — that is one repetition.',
    ],
    mistakes: [
      'Stopping well short of a straight leg.',
      'Swinging the leg up with momentum.',
      'Leaning back or lifting the hip off the chair.',
      'Dropping the foot down instead of lowering slowly.',
    ],
    landmarksUsed: [...TRIPLES.kneeLeft, ...TRIPLES.kneeRight],
    getAngle: (lm) => bestSideAngle(lm, TRIPLES.kneeLeft, TRIPLES.kneeRight),
    counter: { direction: 'up', midThreshold: 130, returnThreshold: 105, correctExtreme: 165 },
    targetZoneText: 'Fully straight — knee at or above 165°',
    tooShallowText: 'Straighten further — aim for a completely straight leg',
    restText: 'Bend the knee back to about 90°, then straighten again',
  },
  {
    id: 'leg-raise',
    name: 'Standing Leg Raise',
    joint: 'Hip',
    focus: 'Hip strength · balance',
    targetSummary: 'Leg raises forward until the hip angle reaches about 100° or less',
    camera: 'Side view, full body in frame, a chair or wall within reach for balance.',
    instructions: [
      'Stand tall, holding a chair or wall lightly for balance if needed.',
      'Keeping the knee fairly straight, raise one leg forward in front of you.',
      'Lift until your hip angle is about 100° or less.',
      'Lower slowly back to standing — that is one repetition.',
    ],
    mistakes: [
      'Bending the knee heavily instead of raising a straighter leg.',
      'Leaning the trunk backwards as the leg rises.',
      'Lifting only a few centimetres off the floor.',
      'Swinging the leg instead of lifting under control.',
    ],
    landmarksUsed: [...TRIPLES.hipLeft, ...TRIPLES.hipRight],
    getAngle: (lm) => bestSideAngle(lm, TRIPLES.hipLeft, TRIPLES.hipRight),
    counter: { direction: 'down', midThreshold: 140, returnThreshold: 160, correctExtreme: 100 },
    targetZoneText: 'Good lift — hip at or below 100°',
    tooShallowText: 'Lift higher — raise the thigh further in front of you',
    restText: 'Lower the leg to standing, then raise again',
  },
]

export function getExercise(id) {
  return EXERCISES.find((e) => e.id === id) ?? EXERCISES[0]
}

// ---------------------------------------------------------------------------
// Live form evaluation — one frame in, one verdict out.
// 'correct' renders green in the UI, 'incorrect' renders red.
// ---------------------------------------------------------------------------
export function evaluateForm(exercise, angle) {
  if (angle === null || angle === undefined) {
    return { status: 'neutral', message: 'Position yourself so your whole body is visible to the camera.' }
  }
  const { direction, correctExtreme, midThreshold } = exercise.counter
  if (direction === 'down') {
    if (angle <= correctExtreme) return { status: 'correct', message: exercise.targetZoneText }
    if (angle <= midThreshold) return { status: 'incorrect', message: exercise.tooShallowText }
    return { status: 'neutral', message: exercise.restText }
  }
  if (angle >= correctExtreme) return { status: 'correct', message: exercise.targetZoneText }
  if (angle >= midThreshold) return { status: 'incorrect', message: exercise.tooShallowText }
  return { status: 'neutral', message: exercise.restText }
}

// ---------------------------------------------------------------------------
// Rep-counting state machine.
// Feed the primary joint angle once per frame. update() returns
// { correct: boolean } on exactly the frame a repetition completes,
// and null on every other frame.
// ---------------------------------------------------------------------------
export class RepCounter {
  constructor(config) {
    this.config = config
    this.reset()
  }

  reset() {
    this.phase = 'rest' // 'rest' | 'active'
    this.extreme = null
    this.total = 0
    this.correct = 0
  }

  get incorrect() {
    return this.total - this.correct
  }

  update(angle) {
    if (angle === null || angle === undefined) return null
    const { direction, midThreshold, returnThreshold, correctExtreme } = this.config
    const down = direction === 'down'

    if (this.phase === 'rest') {
      const started = down ? angle <= midThreshold : angle >= midThreshold
      if (started) {
        this.phase = 'active'
        this.extreme = angle
      }
      return null
    }

    this.extreme = down ? Math.min(this.extreme, angle) : Math.max(this.extreme, angle)
    const returned = down ? angle >= returnThreshold : angle <= returnThreshold
    if (!returned) return null

    const wasCorrect = down ? this.extreme <= correctExtreme : this.extreme >= correctExtreme
    this.total += 1
    if (wasCorrect) this.correct += 1
    this.phase = 'rest'
    this.extreme = null
    return { correct: wasCorrect }
  }
}

// ---------------------------------------------------------------------------
// Range-of-motion tracker.
// Feed the primary joint angle once per frame; the tracker remembers the
// smallest and largest angles seen, so a finished session can report the
// joint's range of motion (max − min) alongside its rep counts.
// ---------------------------------------------------------------------------
export function createRomTracker() {
  let min = null
  let max = null
  return {
    update(angle) {
      if (angle === null || angle === undefined || Number.isNaN(angle)) return
      if (min === null || angle < min) min = angle
      if (max === null || angle > max) max = angle
    },
    get min() { return min },
    get max() { return max },
    get rom() { return min === null || max === null ? null : max - min },
  }
}

// ---------------------------------------------------------------------------
// Session helpers
// ---------------------------------------------------------------------------

/** Mean visibility (0–1) of the landmarks an exercise depends on. */
export function framingScore(landmarks, exercise) {
  if (!landmarks) return 0
  const values = exercise.landmarksUsed.map((i) => landmarks[i]?.visibility ?? 0)
  return values.reduce((sum, v) => sum + v, 0) / values.length
}

/** Whole-percent accuracy of a saved session record. */
export function accuracyOf(session) {
  if (!session || !session.totalReps) return 0
  return Math.round((session.correctReps / session.totalReps) * 100)
}
