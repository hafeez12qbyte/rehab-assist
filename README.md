# RehabAssist

RehabAssist is our final year project for the BS Computer Science programme at
Lahore Garrison University. It is a web app that watches a patient exercise
through a normal webcam or phone camera and gives simple feedback on their form.

Project team: Abdul Sami (FA23-BSCS-194) and Faraz Ashir (FA23-BSCS-195)  
Supervisor: Sir Haseeb Ur Rehman  
Co-supervisor: Muhammad Nauman

This is a student project, not a medical device. It does not replace a
physiotherapist.

## What it does

- Uses MediaPipe Pose in the browser to track body landmarks. The video is
  processed on the device and is not uploaded.
- Checks five exercises using joint angles: squat, bicep curl, shoulder
  abduction, seated knee extension, and standing leg raise.
- Shows the skeleton in green or red, counts reps, and gives text and voice
  feedback during a session.
- Lets users register, log in, save sessions, and see their history and
  progress.
- Saves the joint range reached in a session and asks for a pain rating from
  0 to 10 at the end.

## Tech used

- Frontend: React and Vite
- Pose tracking: MediaPipe Pose and HTML canvas
- Backend: FastAPI and SQLAlchemy
- Database: SQLite for local work, PostgreSQL for the deployed site
- Deployment: Vercel, with Docker files also included for local use

## Run the frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

Useful commands:

```bash
npm run check-logic   # tests for the angle and rep-counting code
npm run build         # production build
```

If the API is not running, the frontend uses localStorage. This is mainly for
working on the pages without setting up the backend first.

## Run the backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --port 8000
```

The API uses a local SQLite file by default. To use PostgreSQL, set
`DATABASE_URL`. Set `TOKEN_SECRET` as well when the backend is shared with
anyone else.

There is also a copy of the API in `frontend/api/index.py`. Vercel runs that
copy for the live website. For the live database, `DATABASE_URL` and
`TOKEN_SECRET` are set in the Vercel project settings. If `DATABASE_URL` is
missing there, the API uses a temporary SQLite file, so accounts saved in that
mode should not be treated as permanent.

## Project structure

```text
frontend/          React app
frontend/api/      API copy used by Vercel
frontend/src/lib/  exercise rules and data code
frontend/src/pages/ main screens
backend/           FastAPI app for local use or Docker
```

The important movement code is in `frontend/src/lib/exercises.js`. We kept it
separate from React so we could test the angle calculations and rep counter
without opening a browser.
