// Client-side data layer (localStorage).
// DEMO AUTH ONLY: passwords are stored as a simple non-cryptographic hash so
// they are not plain text, but this is NOT production-grade security. The
// FastAPI backend in /backend implements proper PBKDF2 password hashing —
// see README.md for how the two data models map to each other.

const USERS_KEY = 'rehabassist_users'
const CURRENT_KEY = 'rehabassist_current_user'
const sessionsKey = (email) => `rehabassist_sessions_${email}`

// Simple FNV-1a hash — placeholder only, labelled demo auth in the UI/README.
export function demoHash(text) {
  let h = 0x811c9dc5
  const s = `rehabassist::${text}`
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16)
}

function readUsers() {
  try { return JSON.parse(localStorage.getItem(USERS_KEY)) || [] } catch { return [] }
}
function writeUsers(users) { localStorage.setItem(USERS_KEY, JSON.stringify(users)) }

export function registerUser(name, email, password) {
  const users = readUsers()
  const cleanEmail = email.trim().toLowerCase()
  if (users.some((u) => u.email === cleanEmail)) {
    return { error: 'An account with this email already exists. Try logging in instead.' }
  }
  const user = { name: name.trim(), email: cleanEmail, passwordHash: demoHash(password), createdAt: new Date().toISOString() }
  users.push(user)
  writeUsers(users)
  localStorage.setItem(CURRENT_KEY, JSON.stringify({ name: user.name, email: user.email }))
  return { user: { name: user.name, email: user.email } }
}

export function loginUser(email, password) {
  const users = readUsers()
  const cleanEmail = email.trim().toLowerCase()
  const user = users.find((u) => u.email === cleanEmail)
  if (!user) return { error: 'No account found for this email. Please register first.' }
  if (user.passwordHash !== demoHash(password)) return { error: 'Incorrect password. Please try again.' }
  localStorage.setItem(CURRENT_KEY, JSON.stringify({ name: user.name, email: user.email }))
  return { user: { name: user.name, email: user.email } }
}

export function currentUser() {
  try { return JSON.parse(localStorage.getItem(CURRENT_KEY)) } catch { return null }
}

export function logoutUser() { localStorage.removeItem(CURRENT_KEY) }

export function getSessions(email) {
  try { return JSON.parse(localStorage.getItem(sessionsKey(email))) || [] } catch { return [] }
}

export function saveSession(email, session) {
  const sessions = getSessions(email)
  const record = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, ...session }
  sessions.push(record)
  localStorage.setItem(sessionsKey(email), JSON.stringify(sessions))
  return record
}

export function deleteSession(email, id) {
  const sessions = getSessions(email).filter((s) => s.id !== id)
  localStorage.setItem(sessionsKey(email), JSON.stringify(sessions))
  return sessions
}

export function summarise(sessions) {
  const totalSessions = sessions.length
  const totalReps = sessions.reduce((s, x) => s + (x.totalReps || 0), 0)
  const correctReps = sessions.reduce((s, x) => s + (x.correctReps || 0), 0)
  const avgAccuracy = totalReps ? Math.round((correctReps / totalReps) * 100) : 0
  const totalSeconds = sessions.reduce((s, x) => s + (x.durationSeconds || 0), 0)
  const sorted = [...sessions].sort((a, b) => new Date(a.date) - new Date(b.date))
  let improvement = null
  if (sorted.length >= 2) {
    const acc = (x) => (x.totalReps ? (x.correctReps / x.totalReps) * 100 : 0)
    const firstHalf = sorted.slice(0, Math.ceil(sorted.length / 2))
    const secondHalf = sorted.slice(Math.ceil(sorted.length / 2))
    if (secondHalf.length) {
      const f = firstHalf.reduce((s, x) => s + acc(x), 0) / firstHalf.length
      const l = secondHalf.reduce((s, x) => s + acc(x), 0) / secondHalf.length
      improvement = Math.round(l - f)
    }
  }
  return { totalSessions, totalReps, correctReps, avgAccuracy, totalSeconds, improvement }
}
