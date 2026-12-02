// Exercise definitions, joint-angle maths and the rep-counting state machine.
// This module is pure JavaScript (no React, no DOM) so it can be unit-checked
// in Node with synthetic landmark angles — see scripts/check-logic.mjs.

// MediaPipe Pose landmark indices
export const LM = {
  LEFT_SHOULDER: 11, RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13, RIGHT_ELBOW: 14,
  LEFT_WRIST: 15, RIGHT_WRIST: 16,
  LEFT_HIP: 23, RIGHT_HIP: 24,
  LEFT_KNEE: 25, RIGHT_KNEE: 26,
  LEFT_ANKLE: 27, RIGHT_ANKLE: 28,
}

/** Angle (degrees, 0–180) at vertex `b` formed by points a–b–c. Points are {x, y}. */
export function calculateAngle(a, b, c) {
  if (!a || !b || !c) return null
  const radians = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x)
  let angle = Math.abs((radians * 180) / Math.PI)
  if (angle > 180) angle = 360 - angle
  return Math.round(angle)
}

/** Pick the body side (left/right triples) whose landmarks are most visible. */
function bestSideAngle(landmarks, leftTriple, rightTriple) {
  const vis = (triple) => triple.reduce((sum, i) => sum + (landmarks[i]?.visibility ?? 0), 0) / triple.length
  const triple = vis(leftTriple) >= vis(rightTriple) ? leftTriple : rightTriple
  const [a, b, c] = triple.map((i) => landmarks[i])
  return calculateAngle(a, b, c)
}

/** Average angle across both sides (used for squats, where both legs matter). */
function bothSidesAngle(landmarks, leftTriple, rightTriple) {
  const l = calculateAngle(...leftTriple.map((i) => landmarks[i]))
  const r = calculateAngle(...rightTriple.map((i) => landmarks[i]))
  if (l === null) return r
  if (r === null) return l
  return Math.round((l + r) / 2)
}

// Rep-counter configuration semantics:
//  direction 'down': the primary angle DECREASES during the effort (squat, curl, leg raise)
//  direction 'up':   the primary angle INCREASES during the effort (arm raise, knee extension)
//  midThreshold:     crossing it (in the effort direction) starts a rep attempt
//  returnThreshold:  coming back past it ends the attempt and scores the rep
//  correctExtreme:   the attempt is a CORRECT rep if the extreme angle reached
//                    passes this value in the effort direction; otherwise incorrect.
export const EXERCISES = [
  {
    id: 'squat',
    name: 'Squat / Knee Bend',
    joint: 'Knee',
    short: 'Lower-body strength and knee mobility',
    targetSummary: 'Knee bends to about 90° at the bottom, then back to standing',
    camera: 'Side or front view, 2–3 metres away, full body in frame, feet shoulder-width apart.',
    instructions: [
      'Stand tall with feet shoulder-width apart, facing slightly side-on to the camera.',
      'Bend your knees and hips as if sitting back into a chair.',
      'Lower until your knee angle reaches about 90°.',
      'Push through your heels and stand back up fully. That is one repetition.',
    ],
    mistakes: [
      'Not going deep enough — partial reps do not reach the target angle.',
      'Knees collapsing inward instead of tracking over the toes.',
      'Leaning the trunk far forward instead of sitting back.',
      'Rushing — move slowly and under control.',
    ],
    landmarksUsed: [LM.LEFT_HIP, LM.LEFT_KNEE, LM.LEFT_ANKLE, LM.RIGHT_HIP, LM.RIGHT_KNEE, LM.RIGHT_ANKLE],
    getAngle: (lm) => bothSidesAngle(lm, [LM.LEFT_HIP, LM.LEFT_KNEE, LM.LEFT_ANKLE], [LM.RIGHT_HIP, LM.RIGHT_KNEE, LM.RIGHT_ANKLE]),
    counter: { direction: 'down', midThreshold: 140, returnThreshold: 160, correctExtreme: 110 },
    targetZoneText: 'Good depth — knee at or below 110°',
    tooShallowText: 'Go deeper — aim for a 90° knee bend',
    restText: 'Stand tall, then sit back into the squat',
  },
  {
    id: 'bicep-curl',
    name: 'Bicep Curl / Elbow Flexion',
    joint: 'Elbow',
    short: 'Elbow range of motion and arm strength',
    targetSummary: 'Elbow bends from near 180° (arm straight) to 60° or less (fully curled)',
    camera: 'Side view of the working arm, upper body in frame, elbow visible at all times.',
    instructions: [
      'Stand or sit tall with your arm hanging straight down by your side.',
      'Keeping your upper arm still, bend the elbow and lift your hand toward your shoulder.',
      'Curl until your elbow angle is 60° or less.',
      'Lower the hand slowly back to a straight arm. That is one repetition.',
    ],
    mistakes: [
      'Swinging the upper arm or shoulder instead of bending only the elbow.',
      'Half curls — not bending far enough at the top.',
      'Not straightening the arm fully between reps.',
      'Moving too fast and using momentum.',
    ],
    landmarksUsed: [LM.LEFT_SHOULDER, LM.LEFT_ELBOW, LM.LEFT_WRIST, LM.RIGHT_SHOULDER, LM.RIGHT_ELBOW, LM.RIGHT_WRIST],
    getAngle: (lm) => bestSideAngle(lm, [LM.LEFT_SHOULDER, LM.LEFT_ELBOW, LM.LEFT_WRIST], [LM.RIGHT_SHOULDER, LM.RIGHT_ELBOW, LM.RIGHT_WRIST]),
    counter: { direction: 'down', midThreshold: 110, returnThreshold: 150, correctExtreme: 60 },
    targetZoneText: 'Full curl — elbow at or below 60°',
    tooShallowText: 'Curl further — bring your hand closer to your shoulder',
    restText: 'Straighten your arm fully, then curl again',
  },
  {
    id: 'shoulder-abduction',
    name: 'Shoulder Abduction',
    joint: 'Shoulder',
    short: 'Shoulder mobility — raising the arm out to the side',
    targetSummary: 'Arm raises sideways from your side to at least 90° (shoulder height) or higher',
    camera: 'Front view, both shoulders and the working arm fully in frame.',
    instructions: [
      'Stand tall with your arms resting by your sides.',
      'Raise one arm straight out to the side, keeping the elbow nearly straight.',
      'Lift until the arm reaches at least shoulder height (90°), higher if comfortable.',
      'Lower the arm slowly back to your side. That is one repetition.',
    ],
    mistakes: [
      'Shrugging the shoulder up toward the ear while raising.',
      'Bending the elbow a lot instead of raising a straight arm.',
      'Stopping well below shoulder height.',
      'Leaning the trunk sideways to fake the height.',
    ],
    landmarksUsed: [LM.LEFT_HIP, LM.LEFT_SHOULDER, LM.LEFT_ELBOW, LM.RIGHT_HIP, LM.RIGHT_SHOULDER, LM.RIGHT_ELBOW],
    getAngle: (lm) => bestSideAngle(lm, [LM.LEFT_HIP, LM.LEFT_SHOULDER, LM.LEFT_ELBOW], [LM.RIGHT_HIP, LM.RIGHT_SHOULDER, LM.RIGHT_ELBOW]),
    counter: { direction: 'up', midThreshold: 50, returnThreshold: 30, correctExtreme: 85 },
    targetZoneText: 'Good height — arm at or above 85°',
    tooShallowText: 'Raise higher — aim for at least shoulder height (90°)',
    restText: 'Lower your arm to your side, then raise again',
  },
  {
    id: 'knee-extension',
    name: 'Seated Knee Extension',
    joint: 'Knee',
    short: 'Quadriceps strength and knee straightening range',
    targetSummary: 'Seated knee straightens from about 90° to near 180° (fully straight)',
    camera: 'Side view of the seated leg, hip, knee and ankle all visible.',
    instructions: [
      'Sit on a sturdy chair with your feet flat and knees bent at about 90°.',
      'Slowly straighten one knee until the leg is as straight as you can make it (near 180°).',
      'Hold the straight position briefly, squeezing the front of the thigh.',
      'Lower the foot back down under control. That is one repetition.',
    ],
    mistakes: [
      'Not straightening fully — stopping well short of a straight leg.',
      'Swinging the leg with momentum instead of lifting slowly.',
      'Leaning back or lifting the hip off the chair.',
      'Dropping the foot back down instead of lowering slowly.',
    ],
    landmarksUsed: [LM.LEFT_HIP, LM.LEFT_KNEE, LM.LEFT_ANKLE, LM.RIGHT_HIP, LM.RIGHT_KNEE, LM.RIGHT_ANKLE],
    getAngle: (lm) => bestSideAngle(lm, [LM.LEFT_HIP, LM.LEFT_KNEE, LM.LEFT_ANKLE], [LM.RIGHT_HIP, LM.RIGHT_KNEE, LM.RIGHT_ANKLE]),
    counter: { direction: 'up', midThreshold: 130, returnThreshold: 105, correctExtreme: 165 },
    targetZoneText: 'Fully straight — knee at or above 165°',
    tooShallowText: 'Straighten further — aim for a completely straight leg',
    restText: 'Bend the knee back to about 90°, then straighten again',
  },
  {
    id: 'leg-raise',
    name: 'Standing Leg Raise',
    joint: 'Hip',
    short: 'Hip strength and balance',
    targetSummary: 'Leg raises forward until the hip angle reaches about 100° or less',
    camera: 'Side view, full body in frame, a chair or wall within reach for balance.',
    instructions: [
      'Stand tall, holding a chair or wall lightly for balance if needed.',
      'Keeping the knee fairly straight, raise one leg forward in front of you.',
      'Lift until your hip angle is about 100° or less (thigh well raised).',
      'Lower the leg slowly back to standing. That is one repetition.',
    ],
    mistakes: [
      'Bending the knee a lot instead of raising a straighter leg.',
      'Leaning the trunk backwards as the leg rises.',
      'Only lifting the leg a small distance off the floor.',
      'Swinging the leg instead of lifting under control.',
    ],
    landmarksUsed: [LM.LEFT_SHOULDER, LM.LEFT_HIP, LM.LEFT_KNEE, LM.RIGHT_SHOULDER, LM.RIGHT_HIP, LM.RIGHT_KNEE],
    getAngle: (lm) => bestSideAngle(lm, [LM.LEFT_SHOULDER, LM.LEFT_HIP, LM.LEFT_KNEE], [LM.RIGHT_SHOULDER, LM.RIGHT_HIP, LM.RIGHT_KNEE]),
    counter: { direction: 'down', midThreshold: 140, returnThreshold: 160, correctExtreme: 100 },
    targetZoneText: 'Good lift — hip at or below 100°',
    tooShallowText: 'Lift higher — raise the thigh further in front of you',
    restText: 'Lower the leg to standing, then raise again',
  },
]

export function getExercise(id) {
  return EXERCISES.find((e) => e.id === id) || EXERCISES[0]
}

/**
 * Live form evaluation for one frame.
 * Returns { status: 'correct' | 'incorrect' | 'neutral', message }
 * Green in the UI maps to 'correct', red maps to 'incorrect'.
 */
export function evaluateForm(exercise, angle) {
  if (angle === null || angle === undefined) return { status: 'neutral', message: 'Position yourself so your body is visible to the camera.' }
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

/**
 * Rep-counting state machine. Feed it the primary joint angle each frame.
 * update(angle) returns { correct: boolean } on the frame a rep completes, otherwise null.
 */
export class RepCounter {
  constructor(config) {
    this.config = config
    this.phase = 'rest' // 'rest' | 'active'
    this.extreme = null
    this.total = 0
    this.correct = 0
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

    // active: track the extreme reached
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

  get incorrect() {
    return this.total - this.correct
  }

  reset() {
    this.phase = 'rest'
    this.extreme = null
    this.total = 0
    this.correct = 0
  }
}

/** Mean visibility (0–1) of the landmarks an exercise depends on. */
export function framingScore(landmarks, exercise) {
  if (!landmarks) return 0
  const vals = exercise.landmarksUsed.map((i) => landmarks[i]?.visibility ?? 0)
  return vals.reduce((s, v) => s + v, 0) / vals.length
}

export function accuracyOf(session) {
  if (!session || !session.totalReps) return 0
  return Math.round((session.correctReps / session.totalReps) * 100)
}
