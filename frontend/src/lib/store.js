// RehabAssist v2 — local persistence layer.
//
// Demo build: accounts and sessions live in this browser's localStorage so
// the app runs fully standalone. The record shapes deliberately mirror the
// FastAPI backend (see backend/app/main.py and the mapping table in the
// project README), so wiring the API later means swapping this one module.

const USERS_KEY = 'rehabassist.v2.users'
const CURRENT_KEY = 'rehabassist.v2.currentUserId'
const sessionsKey = (userId) => `rehabassist.v2.sessions.${userId}`

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value))
}

// Demo-only password obfuscation (a salted FNV-1a hash). This is NOT secure
// credential storage — it exists so the demo never keeps plain-text
// passwords in localStorage. Real deployments must use the backend, which
// hashes with PBKDF2-HMAC-SHA256.
function demoHash(password, salt) {
  let h1 = 0x811c9dc5
  let h2 = 0x01000193
  const input = `${salt}::${password}`
  for (let i = 0; i < input.length; i += 1) {
    h1 = Math.imul(h1 ^ input.charCodeAt(i), 0x01000193)
    h2 = Math.imul(h2 + input.charCodeAt(i), 0x85ebca6b)
  }
  return `${(h1 >>> 0).toString(16)}.${(h2 >>> 0).toString(16)}`
}

function newId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

// ---------------------------------------------------------------------------
// Accounts
// ---------------------------------------------------------------------------
export function registerUser({ name, email, password }) {
  const cleanEmail = email.trim().toLowerCase()
  const users = readJson(USERS_KEY, [])
  if (users.some((u) => u.email === cleanEmail)) {
    return { error: 'An account with this email already exists. Try logging in instead.' }
  }
  const salt = newId('s')
  const user = {
    id: newId('u'),
    name: name.trim(),
    email: cleanEmail,
    passwordHash: demoHash(password, salt),
    salt,
    createdAt: new Date().toISOString(),
  }
  users.push(user)
  writeJson(USERS_KEY, users)
  writeJson(CURRENT_KEY, user.id)
  return { user: publicUser(user) }
}

export function loginUser({ email, password }) {
  const cleanEmail = email.trim().toLowerCase()
  const user = readJson(USERS_KEY, []).find((u) => u.email === cleanEmail)
  if (!user) return { error: 'No account found for this email. Please register first.' }
  if (user.passwordHash !== demoHash(password, user.salt)) {
    return { error: 'Incorrect password. Please try again.' }
  }
  writeJson(CURRENT_KEY, user.id)
  return { user: publicUser(user) }
}

export function logoutUser() {
  localStorage.removeItem(CURRENT_KEY)
}

export function getCurrentUser() {
  const id = localStorage.getItem(CURRENT_KEY)
  if (!id) return null
  const user = readJson(USERS_KEY, []).find((u) => u.id === id)
  return user ? publicUser(user) : null
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt }
}

// ---------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------
export function listSessions(userId) {
  return readJson(sessionsKey(userId), []).sort((a, b) => b.startedAt.localeCompare(a.startedAt))
}

export function addSession(userId, session) {
  const sessions = listSessions(userId)
  const record = { id: newId('sess'), ...session }
  sessions.unshift(record)
  writeJson(sessionsKey(userId), sessions)
  return record
}

export function deleteSession(userId, sessionId) {
  const sessions = listSessions(userId).filter((s) => s.id !== sessionId)
  writeJson(sessionsKey(userId), sessions)
}

/** Aggregate stats used by the dashboard. Pure function of the session list. */
export function summarise(sessions) {
  const totalSessions = sessions.length
  const totalReps = sessions.reduce((s, x) => s + x.totalReps, 0)
  const correctReps = sessions.reduce((s, x) => s + x.correctReps, 0)
  const totalSeconds = sessions.reduce((s, x) => s + (x.durationSec || 0), 0)
  const avgAccuracy = totalReps ? Math.round((correctReps / totalReps) * 100) : 0

  let improvement = null
  if (totalSessions >= 4) {
    const chronological = [...sessions].reverse()
    const half = Math.floor(totalSessions / 2)
    const pct = (list) => {
      const reps = list.reduce((s, x) => s + x.totalReps, 0)
      const ok = list.reduce((s, x) => s + x.correctReps, 0)
      return reps ? (ok / reps) * 100 : 0
    }
    improvement = Math.round(pct(chronological.slice(half)) - pct(chronological.slice(0, half)))
  }
  return { totalSessions, totalReps, correctReps, totalSeconds, avgAccuracy, improvement }
}
