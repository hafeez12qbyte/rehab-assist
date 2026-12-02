# RehabAssist v2 — Vision Based Rehabilitation Assistance

An AI physiotherapy assistant for Lahore Garrison University CS Final Year
Project (Abdul Sami FA23-BSCS-194 · Faraz Ashir FA23-BSCS-195; Supervisor:
Sir Haseeb Ur Rehman; Co-Supervisor: Muhammad Nauman).

A webcam or phone camera watches the patient exercise. MediaPipe Pose tracks
33 body landmarks **in the browser** (video never leaves the device), joint
angles are measured with trigonometry and compared against per-exercise
form rules, the skeleton overlay turns **green for correct form / red for
incorrect**, repetitions are counted automatically, voice + text guidance
corrects the patient live, and every session feeds a progress dashboard.

> RehabAssist is an exercise-form assistant, **not a medical device**, and
> does not replace a qualified physiotherapist.

## Run it

### Frontend (standalone — no backend needed)
```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
```
Production build: `npm run build`; preview it with `npm run preview`.
Standalone (dev/preview), accounts and sessions fall back to the browser's
localStorage — see "Serverless API on Vercel" below for how the live site
stores them on the server instead.

### Serverless API on Vercel (how the live site stores accounts)

The live site serves its API from the **same Vercel project and origin** —
no separate host, no CORS. `frontend/api/index.py` is a self-contained
FastAPI app (a twin of `backend/app/main.py`, same endpoints and semantics)
that Vercel's Python runtime serves under `/api/*`:

| Public path | Route in `api/index.py` |
|---|---|
| `GET /api/health` | `GET /health` → `{"status":"ok","db":…}` (never prints the URL) |
| `POST /api/auth/register` | 201 · duplicate email 409 |
| `POST /api/auth/login` | bearer token · bad credentials 401 |
| `POST /api/sessions` | 201 · rep counts that don't reconcile 422 |
| `GET /api/sessions` · `GET /api/sessions/summary` · `DELETE /api/sessions/{id}` | auth required (401 without a token) |

**Database:** set `DATABASE_URL` in the Vercel project settings to a
PostgreSQL connection string (a `postgres://` prefix is rewritten to
`postgresql://` automatically; `frontend/requirements.txt` carries
`psycopg2-binary`). Tables are created on startup. Set `TOKEN_SECRET` to a
private value too. If `DATABASE_URL` is **unset**, the function falls back
to a SQLite file under `/tmp` so it never crashes — `/api/health` then
reports `"db":"sqlite-fallback"`. That fallback is per-instance and
ephemeral (accounts disappear when the instance is recycled), so it is a
safety net, not a database.

**Frontend behaviour** (`src/lib/store.js`): register/login and session
create/list/delete call the API first, with the token kept in localStorage.
If the API is unreachable (network error, 404, 5xx — e.g. local dev, which
has no API), the app falls back to the original localStorage behaviour, so
a demo never hard-breaks. Meaningful server answers (409/401/422) are shown
to the user, not masked by the fallback. Session reads also refresh a local
cache, which is what the fallback serves.

`frontend/vercel.json` rewrites every route **except** `/api/*` to
`/index.html` (source `/((?!api/).*)`), so deep links load the SPA while API
calls reach the function untouched.

### Backend API (Docker/local variant)
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --port 8000     # interactive docs at /docs
```
SQLite is used by default. For PostgreSQL set
`DATABASE_URL=postgresql+psycopg2://user:pass@host:5432/rehabassist`
(and `TOKEN_SECRET` to a private value).

### Everything with Docker
```bash
docker compose up --build   # web http://localhost:8080 · api :8000 · PostgreSQL :5432
```

## Frontend ↔ backend data model

The frontend's `src/lib/store.js` calls this API (paths gain the `/api`
prefix on Vercel) and maps its snake_case records to the camelCase shapes
the pages use.

| Frontend (store.js) | Backend |
|---|---|
| `registerUser({name, email, password})` | `POST /auth/register` → 201 `{token, user}` (409 on duplicate) |
| `loginUser({email, password})` | `POST /auth/login` → `{token, user}` (401 on bad credentials) |
| `addSession(userId, session)` | `POST /sessions` (Bearer token) → 201 |
| `listSessions(userId)` | `GET /sessions` → newest first |
| `summarise(sessions)` | `GET /sessions/summary` |
| `deleteSession(userId, id)` | `DELETE /sessions/{id}` → 204 |
| session fields `exerciseId, exerciseName, startedAt, durationSec, totalReps, correctReps, incorrectReps` | same names in snake_case: `exercise_id, exercise_name, started_at, duration_sec, total_reps, correct_reps, incorrect_reps`, plus computed `accuracy` |

## Movement logic & tests

All angle maths, form rules and the rep-counting state machine live in one
pure module, `frontend/src/lib/exercises.js` (no React/DOM imports), and are
verified without a browser:

```bash
cd frontend
npm run check-logic    # synthetic angles + landmarks for every exercise
```

## Deployment note

`frontend/vercel.json` ships with the project: it rewrites every route
except `/api/*` to `/index.html`, so deep links (`/exercises`, `/session`,
…) load the SPA directly instead of returning a host 404, while API calls
reach the serverless function. The Docker nginx config does the same via
`try_files`.

## Layout

```
rehab-assist-v2/
├── docker-compose.yml        frontend (nginx) + backend + PostgreSQL 16
├── frontend/                 React + Vite (+ the Vercel serverless API)
│   ├── api/index.py          FastAPI app served by Vercel under /api/*
│   ├── requirements.txt      Python deps for the Vercel runtime
│   ├── vercel.json           SPA rewrite for Vercel (excludes /api/*)
│   ├── scripts/check-logic.mjs
│   └── src/
│       ├── lib/exercises.js  exercise rules, angle maths, RepCounter (pure)
│       ├── lib/store.js      API-backed accounts + sessions, localStorage fallback
│       ├── components/       Nav, ErrorBoundary, TrendChart (SVG)
│       └── pages/            Home, Auth, Library, LiveSession, Dashboard, History
└── backend/
    ├── app/main.py           FastAPI + SQLAlchemy, PBKDF2, HMAC tokens
    ├── requirements.txt
    └── Dockerfile
```
