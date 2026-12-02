# RehabAssist — Vision Based Rehabilitation Assistance

Final Year Project, Department of Computer Science, **Lahore Garrison University**
Industrial · Research and Development · Computer Vision (AI/ML) · SDG 3 & SDG 9

- **Abdul Sami** — FA23-BSCS-194
- **Faraz Ashir** — FA23-BSCS-195
- **Supervisor:** Sir Haseeb Ur Rehman · **Co-Supervisor:** Muhammad Nauman

An AI physiotherapy assistant: a patient performs rehabilitation exercises in front of a
webcam or phone camera. MediaPipe Pose detects 33 body landmarks, joint angles are
calculated with trigonometry, and predefined per-exercise rules decide whether the form
is correct (**green overlay**) or incorrect (**red overlay**). The system gives voice and
text feedback, counts repetitions automatically, saves every session, and shows progress
over time on a dashboard.

> **Disclaimer:** RehabAssist is an exercise-form assistant built as a university research
> project. It is **not a medical device**, does not diagnose any condition, and is not a
> replacement for a qualified physiotherapist.

## Project structure

```
rehab-assist-app/
├── frontend/                 React + Vite app (works standalone)
│   ├── src/
│   │   ├── pages/            Home, Auth (Register/Login), Library, LiveSession,
│   │   │                     Dashboard, History
│   │   ├── lib/exercises.js  Exercise rules, angle maths, RepCounter state machine
│   │   ├── lib/store.js      localStorage auth + per-user session storage
│   │   └── components/Nav.jsx
│   ├── scripts/check-logic.mjs   Node checks for angle maths + rep counting
│   └── Dockerfile            Node build → nginx static serve (SPA routing)
├── backend/
│   ├── app/main.py           FastAPI API (auth, sessions, summary)
│   ├── requirements.txt
│   └── Dockerfile
└── docker-compose.yml        frontend + backend + PostgreSQL 16
```

## The five exercises

| Exercise | Joint | Correct-rep rule |
|---|---|---|
| Squat / Knee Bend | Knee | Bottom of squat reaches ≤ 110° (target ~90°) |
| Bicep Curl / Elbow Flexion | Elbow | Curl reaches ≤ 60°, arm fully straightens between reps |
| Shoulder Abduction | Shoulder | Arm raises to ≥ 85° (target shoulder height 90°+) |
| Seated Knee Extension | Knee | Leg straightens to ≥ 165° |
| Standing Leg Raise | Hip | Raised leg brings hip angle to ≤ 100° |

Rep counting is a state machine (`RepCounter` in `lib/exercises.js`): crossing the
mid-threshold starts a rep attempt, the extreme angle reached scores it correct or
incorrect, and returning past the rest threshold completes the rep.

## Run the frontend (standalone — no backend needed)

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
npm run build      # production build into dist/
npm run preview    # serve the production build on http://localhost:4173
node scripts/check-logic.mjs   # verify angle maths + rep counting (21 checks)
```

Accounts and sessions are stored in the browser's localStorage, per user.
**Demo auth note:** passwords are stored locally as a simple non-cryptographic hash
placeholder — adequate for an offline FYP demo, not for production. The backend below
implements proper server-side auth.

Camera notes: the Live Session page needs camera permission and an internet connection
on first use (the MediaPipe Pose model files load from the jsDelivr CDN, as the
`@mediapipe/pose` package expects). Video is processed entirely on the device; no video
is uploaded anywhere.

## Run the backend (FastAPI)

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
# API docs: http://localhost:8000/docs   Health: http://localhost:8000/health
```

- Default database is local SQLite (`rehabassist.db`). For PostgreSQL (as declared on
  the FYP form), set `DATABASE_URL`, e.g.
  `DATABASE_URL=postgresql+psycopg2://user:pass@host:5432/rehabassist`
- Set `SECRET_KEY` to a long random value in any real deployment.
- Passwords are hashed with PBKDF2-HMAC-SHA256 (Python stdlib `hashlib`, 200k rounds);
  auth tokens are HMAC-signed (stdlib) bearer tokens.

### API endpoints

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/health` | – | Service health |
| POST | `/auth/register` | – | Create account → token |
| POST | `/auth/login` | – | Log in → token |
| POST | `/sessions` | Bearer | Save a finished session |
| GET | `/sessions` | Bearer | List my sessions (newest first) |
| DELETE | `/sessions/{id}` | Bearer | Delete one of my sessions |
| GET | `/sessions/summary` | Bearer | Totals: sessions, reps, avg accuracy, seconds |

### How the backend maps to the frontend data model

The frontend's localStorage session record and the backend `sessions` table carry the
same fields: `exercise_id`, `exercise_name`, `date`, `duration_seconds`, `total_reps`,
`correct_reps`, `target_reps`, plus a computed `accuracy` (correct ÷ total × 100).
The frontend user `{ name, email }` maps to the backend `users` table. To switch the
frontend from localStorage to the API later, replace the four functions in
`src/lib/store.js` (`registerUser`, `loginUser`, `saveSession`, `getSessions`,
`deleteSession`) with `fetch` calls to the endpoints above — no page changes are needed,
because all pages go through that one module. This indirection is deliberate: the FYP
demo runs anywhere with zero server setup, while the declared FastAPI/PostgreSQL stack
is present, working, and tested.

## Run everything with Docker

```bash
docker compose up --build
# Frontend: http://localhost:8080   Backend: http://localhost:8000/docs   Postgres: :5432
```

## Tech stack (as declared on the FYP registration form)

React.js · JavaScript · MediaPipe Pose · HTML5 Canvas · FastAPI · Python ·
PostgreSQL / Cloud (RDS) · REST API · Docker
