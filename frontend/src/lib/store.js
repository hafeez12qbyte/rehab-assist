// RehabAssist v2 — persistence layer (API-backed, localStorage fallback).
//
// Primary mode: accounts and sessions live on the server, via the FastAPI
// app in frontend/api/ (served same-origin under /api/* on Vercel), so a
// login created on one device works on every device. The bearer token and
// a cached copy of the signed-in user are kept in localStorage so the app
// can render instantly and survive reloads.
//
// Fallback mode: if the API cannot be reached (network error, 404 — e.g.
// `npm run dev`, where no API exists — or a 5xx), every operation falls
// back to the original localStorage behaviour, so the app never hard-breaks
// in a demo. Meaningful API answers are NOT masked by the fallback: a 409
// (duplicate email), 401 (bad credentials) or 422 (invalid data) from the
// server is surfaced to the user as-is. Session reads/writes additionally
// keep a local cache, which is what the fallback serves.
//
// All exports are async except getCurrentUser/logoutUser/summarise, which
// read only local state. Record shapes match what the pages have always
// used (camelCase); the API's snake_case is mapped at this module's edge.

const USERS_KEY = 'rehabassist.v2.users'
const CURRENT_KEY = 'rehabassist.v2.currentUserId' // legacy: local-mode user id
const SESSION_KEY = 'rehabassist.v2.session' // { token, user } in API mode
const sessionsKey = (userId) => `rehabassist.v2.sessions.${userId}`
const API_TIMEOUT_MS = 8000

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

// ---------------------------------------------------------------------------
// API transport
// ---------------------------------------------------------------------------
// Returns one of:
//   { kind: 'ok', data }        — 2xx with a JSON body (or 204: data = null)
//   { kind: 'http', status }    — server answered with an error status
//   { kind: 'down' }            — network failure, timeout, 404, 5xx, or a
//                                 non-JSON answer (the SPA shell in dev):
//                                 the API is effectively unavailable and the
//                                 caller should use the local fallback.
async function apiFetch(path, { method = 'GET', body, token } = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS)
  let res
  try {
    res = await fetch(path, {
      method,
      signal: controller.signal,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    return { kind: 'down' }
  } finally {
    clearTimeout(timer)
  }
  if (res.status === 404 || res.status >= 500) return { kind: 'down' }
  if (res.status === 204) return { kind: 'ok', data: null }
  let data = null
  try {
    data = await res.json()
  } catch {
    return { kind: 'down' }
  }
  if (!res.ok) return { kind: 'http', status: res.status, data }
  return { kind: 'ok', data }
}

function getSession() {
  const s = readJson(SESSION_KEY, null)
  return s && s.token && s.user ? s : null
}

function saveSession(token, user) {
  writeJson(SESSION_KEY, { token, user })
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt }
}

// Field mapping between the API (snake_case) and the app (camelCase).
function fromApiSession(s) {
  return {
    id: s.id,
    exerciseId: s.exercise_id,
    exerciseName: s.exercise_name,
    startedAt: s.started_at,
    durationSec: s.duration_sec,
    totalReps: s.total_reps,
    correctReps: s.correct_reps,
    incorrectReps: s.incorrect_reps,
    minAngle: s.min_angle ?? null,
    maxAngle: s.max_angle ?? null,
    painRating: s.pain_rating ?? null,
  }
}

function toApiSession(s) {
  return {
    exercise_id: s.exerciseId,
    exercise_name: s.exerciseName,
    started_at: s.startedAt,
    duration_sec: s.durationSec || 0,
    total_reps: s.totalReps,
    correct_reps: s.correctReps,
    incorrect_reps: s.incorrectReps,
    min_angle: s.minAngle ?? null,
    max_angle: s.maxAngle ?? null,
    pain_rating: s.painRating ?? null,
  }
}

// ---------------------------------------------------------------------------
// Local fallback (the original standalone behaviour)
// ---------------------------------------------------------------------------
// Demo-only password obfuscation (a salted FNV-1a hash). This is NOT secure
// credential storage — it exists so the fallback never keeps plain-text
// passwords in localStorage. Server accounts use PBKDF2-HMAC-SHA256.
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

function localRegisterUser({ name, email, password }) {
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

function localLoginUser({ email, password }) {
  const cleanEmail = email.trim().toLowerCase()
  const user = readJson(USERS_KEY, []).find((u) => u.email === cleanEmail)
  if (!user) return { error: 'No account found for this email. Please register first.' }
  if (user.passwordHash !== demoHash(password, user.salt)) {
    return { error: 'Incorrect password. Please try again.' }
  }
  writeJson(CURRENT_KEY, user.id)
  return { user: publicUser(user) }
}

function localListSessions(userId) {
  return readJson(sessionsKey(userId), []).sort((a, b) => b.startedAt.localeCompare(a.startedAt))
}

function localAddSession(userId, session) {
  const sessions = localListSessions(userId)
  const record = { id: newId('sess'), ...session }
  sessions.unshift(record)
  writeJson(sessionsKey(userId), sessions)
  return record
}

function localDeleteSession(userId, sessionId) {
  const sessions = localListSessions(userId).filter((s) => s.id !== sessionId)
  writeJson(sessionsKey(userId), sessions)
}

// ---------------------------------------------------------------------------
// Accounts (API first, local fallback)
// ---------------------------------------------------------------------------
export async function registerUser({ name, email, password }) {
  const api = await apiFetch('/api/auth/register', {
    method: 'POST',
    body: { name: name.trim(), email: email.trim().toLowerCase(), password },
  })
  if (api.kind === 'ok') {
    const user = publicUser(api.data.user)
    saveSession(api.data.token, user)
    return { user }
  }
  if (api.kind === 'http') {
    if (api.status === 409) {
      return { error: 'An account with this email already exists. Try logging in instead.' }
    }
    if (api.status === 422) {
      return { error: 'Please check your details — your full name, a valid email address, and a password of at least 6 characters.' }
    }
    return { error: 'Something went wrong while creating your account. Please try again.' }
  }
  return localRegisterUser({ name, email, password })
}

export async function loginUser({ email, password }) {
  const api = await apiFetch('/api/auth/login', {
    method: 'POST',
    body: { email: email.trim().toLowerCase(), password },
  })
  if (api.kind === 'ok') {
    const user = publicUser(api.data.user)
    saveSession(api.data.token, user)
    return { user }
  }
  if (api.kind === 'http') {
    if (api.status === 401) {
      return { error: 'Invalid email or password. Please try again — or register if you do not have an account yet.' }
    }
    if (api.status === 422) {
      return { error: 'Please enter a valid email address and your password.' }
    }
    return { error: 'Something went wrong while logging in. Please try again.' }
  }
  return localLoginUser({ email, password })
}

export function logoutUser() {
  localStorage.removeItem(SESSION_KEY)
  localStorage.removeItem(CURRENT_KEY)
}

export function getCurrentUser() {
  const session = getSession()
  if (session) return session.user
  // Legacy/local mode: CURRENT_KEY holds the local user's id.
  const id = readJson(CURRENT_KEY, null) ?? localStorage.getItem(CURRENT_KEY)
  if (!id) return null
  const user = readJson(USERS_KEY, []).find((u) => u.id === id)
  return user ? publicUser(user) : null
}

// ---------------------------------------------------------------------------
// Sessions (API first when signed in with a token, local cache as fallback;
// every API read/write also refreshes the local cache)
// ---------------------------------------------------------------------------
export async function listSessions(userId) {
  const session = getSession()
  if (session) {
    const api = await apiFetch('/api/sessions', { token: session.token })
    if (api.kind === 'ok' && Array.isArray(api.data)) {
      const mapped = api.data.map(fromApiSession)
      mapped.sort((a, b) => b.startedAt.localeCompare(a.startedAt))
      writeJson(sessionsKey(userId), mapped)
      return mapped
    }
    // API down (or token rejected): serve the last cached copy.
  }
  return localListSessions(userId)
}

export async function addSession(userId, session) {
  const sessionAuth = getSession()
  if (sessionAuth) {
    const api = await apiFetch('/api/sessions', {
      method: 'POST',
      token: sessionAuth.token,
      body: toApiSession(session),
    })
    if (api.kind === 'ok') {
      const record = fromApiSession(api.data)
      const cached = localListSessions(userId).filter((s) => s.id !== record.id)
      cached.unshift(record)
      writeJson(sessionsKey(userId), cached)
      return record
    }
    // Fall through: keep the session locally rather than losing it.
  }
  return localAddSession(userId, session)
}

export async function deleteSession(userId, sessionId) {
  const session = getSession()
  if (session && typeof sessionId === 'number') {
    // Best-effort server delete; the local cache is updated either way, and
    // a 404 from the server (already gone) is treated as success upstream.
    await apiFetch(`/api/sessions/${sessionId}`, { method: 'DELETE', token: session.token })
  }
  localDeleteSession(userId, sessionId)
}

/** Aggregate stats used by the dashboard. Pure function of the session list
 *  (the list itself comes from GET /api/sessions when the API is up; the
 *  server also exposes the same totals at GET /api/sessions/summary). */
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
