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
Accounts and sessions are stored in the browser's localStorage (demo auth,
clearly labelled in the UI). Production build: `npm run build`; preview it
with `npm run preview`.

### Backend API (optional in the demo, required for real accounts)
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

The frontend's `src/lib/store.js` record shapes mirror the API exactly, so
connecting the two means replacing that one module's internals with `fetch`
calls — no component changes.

| Frontend (localStorage) | Backend |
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

`frontend/vercel.json` ships with the project: it rewrites every route to
`/index.html`, so deep links (`/exercises`, `/session`, …) load the SPA
directly instead of returning a host 404. The Docker nginx config does the
same via `try_files`.

## Layout

```
rehab-assist-v2/
├── docker-compose.yml        frontend (nginx) + backend + PostgreSQL 16
├── frontend/                 React + Vite
│   ├── vercel.json           SPA rewrite for Vercel
│   ├── scripts/check-logic.mjs
│   └── src/
│       ├── lib/exercises.js  exercise rules, angle maths, RepCounter (pure)
│       ├── lib/store.js      localStorage accounts + sessions
│       ├── components/       Nav, ErrorBoundary, TrendChart (SVG)
│       └── pages/            Home, Auth, Library, LiveSession, Dashboard, History
└── backend/
    ├── app/main.py           FastAPI + SQLAlchemy, PBKDF2, HMAC tokens
    ├── requirements.txt
    └── Dockerfile
```
