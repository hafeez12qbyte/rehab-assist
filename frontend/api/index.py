"""RehabAssist API — Vercel serverless variant (FastAPI + SQLAlchemy).

This module is the Vercel Python entrypoint: Vercel serves everything under
/api/* from the `app` object defined here, with the /api prefix stripped, so
the routes below are written WITHOUT the prefix and are publicly reachable
as:

  GET    /api/health            service status + which database is in use
  POST   /api/auth/register     201, duplicate email -> 409
  POST   /api/auth/login        bearer token, wrong password -> 401
  POST   /api/sessions          201 (auth), invalid rep counts -> 422
  GET    /api/sessions          caller's sessions, newest first (auth)
  GET    /api/sessions/summary  aggregate stats (auth)
  DELETE /api/sessions/{id}     204 (auth, own sessions only)

It is a self-contained twin of backend/app/main.py (which remains the
Docker/local variant) with the same endpoints, schemas and semantics.

DATABASE_URL selects the database. On Vercel it must point at PostgreSQL
(the parent project sets it in the Vercel dashboard). If DATABASE_URL is
unset, the function falls back to a SQLite file under /tmp — the only
writable path in a serverless function — so it never crashes on import.
That fallback is per-instance and ephemeral (accounts vanish when the
instance is recycled); it exists only so the deployment stays alive and
honest (see /api/health) until the real database is configured.

Passwords are hashed with PBKDF2-HMAC-SHA256 and auth tokens are
HMAC-signed — both from the Python standard library.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from typing import Annotated

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field, field_validator, model_validator
from sqlalchemy import Float, ForeignKey, Integer, String, create_engine, inspect, select, text
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker

# ---------------------------------------------------------------------------
# Configuration & database
# ---------------------------------------------------------------------------
_raw_url = os.environ.get("DATABASE_URL", "").strip()
if _raw_url.startswith("postgres://"):
    # SQLAlchemy 2.x dropped the bare postgres:// scheme.
    _raw_url = "postgresql://" + _raw_url[len("postgres://"):]
if _raw_url.startswith("postgresql://"):
    # Pin the installed driver explicitly: SQLAlchemy 2.x would otherwise
    # default to psycopg (v3), which is not in requirements.txt — that
    # mismatch crashed the first Vercel deployment at import time.
    _raw_url = "postgresql+psycopg2://" + _raw_url[len("postgresql://"):]

if _raw_url:
    DATABASE_URL = _raw_url
    DB_KIND = "postgres" if _raw_url.startswith("postgresql") else "sqlite"
else:
    # Serverless fallback: /tmp is writable but ephemeral and per-instance.
    DATABASE_URL = "sqlite:////tmp/rehabassist.db"
    DB_KIND = "sqlite-fallback"

# Production sets TOKEN_SECRET in the environment. Without it, use an
# ephemeral per-instance secret so the public dev default can never be
# used to forge tokens (e.g. on preview deployments).
TOKEN_SECRET = os.environ.get("TOKEN_SECRET") or secrets.token_hex(32)
TOKEN_TTL_SECONDS = 7 * 24 * 3600

_connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=_connect_args, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)


class ExerciseSession(Base):
    __tablename__ = "exercise_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    exercise_id: Mapped[str] = mapped_column(String(60), nullable=False)
    exercise_name: Mapped[str] = mapped_column(String(120), nullable=False)
    started_at: Mapped[str] = mapped_column(String(40), nullable=False)
    duration_sec: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_reps: Mapped[int] = mapped_column(Integer, nullable=False)
    correct_reps: Mapped[int] = mapped_column(Integer, nullable=False)
    incorrect_reps: Mapped[int] = mapped_column(Integer, nullable=False)
    # Added after launch: range-of-motion extremes and the patient's pain
    # self-rating. Nullable — sessions saved before they existed read null.
    min_angle: Mapped[float | None] = mapped_column(Float, nullable=True)
    max_angle: Mapped[float | None] = mapped_column(Float, nullable=True)
    pain_rating: Mapped[int | None] = mapped_column(Integer, nullable=True)


_tables_ready = False


# Columns added after the production table was first created. create_all
# never alters an existing table, so ensure_tables() adds any of these that
# are missing — an idempotent, boot-safe mini-migration.
_ADDED_COLUMNS = {
    "min_angle": Float,
    "max_angle": Float,
    "pain_rating": Integer,
}


def _migrate_session_columns() -> None:
    table = ExerciseSession.__table__
    existing = {col["name"] for col in inspect(engine).get_columns(table.name)}
    with engine.begin() as conn:
        for name, type_ in _ADDED_COLUMNS.items():
            if name not in existing:
                compiled = type_().compile(dialect=engine.dialect)
                conn.execute(text(f"ALTER TABLE {table.name} ADD COLUMN {name} {compiled}"))


def ensure_tables() -> None:
    """Create tables if missing. Best-effort at import (a cold function must
    still boot and answer /health even if the database is briefly
    unreachable); retried lazily on the first real request."""
    global _tables_ready
    if _tables_ready:
        return
    try:
        Base.metadata.create_all(bind=engine)
        _migrate_session_columns()
        _tables_ready = True
    except Exception:  # noqa: BLE001 - health must survive a DB outage
        pass


ensure_tables()


def get_db():
    ensure_tables()
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


DbDep = Annotated[Session, Depends(get_db)]

# ---------------------------------------------------------------------------
# Password hashing (PBKDF2-HMAC-SHA256, stdlib) and HMAC bearer tokens
# ---------------------------------------------------------------------------
_PBKDF2_ROUNDS = 260_000


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, _PBKDF2_ROUNDS)
    return f"pbkdf2_sha256${_PBKDF2_ROUNDS}${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        _, rounds, salt_hex, digest_hex = stored.split("$")
        digest = hashlib.pbkdf2_hmac(
            "sha256", password.encode(), bytes.fromhex(salt_hex), int(rounds)
        )
        return hmac.compare_digest(digest.hex(), digest_hex)
    except (ValueError, TypeError):
        return False


# Dummy hash so a login attempt for a non-existent email costs the same
# PBKDF2 work as a real one — response time must not reveal whether the
# email exists.
_DUMMY_HASH = hash_password(secrets.token_hex(16))

# Best-effort failed-login throttle: in-memory only (per-instance on
# serverless), keyed by normalised email -> recent failure timestamps.
_LOGIN_FAILURES: dict[str, list[float]] = {}
_LOGIN_WINDOW_SECONDS = 600
_LOGIN_MAX_FAILURES = 10


def _login_throttled(email: str) -> bool:
    now = time.time()
    recent = [t for t in _LOGIN_FAILURES.get(email, []) if now - t < _LOGIN_WINDOW_SECONDS]
    if recent:
        _LOGIN_FAILURES[email] = recent
    else:
        _LOGIN_FAILURES.pop(email, None)
    return len(recent) >= _LOGIN_MAX_FAILURES


def _record_login_failure(email: str) -> None:
    _LOGIN_FAILURES.setdefault(email, []).append(time.time())


def _b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def create_token(user_id: int) -> str:
    payload = _b64(json.dumps({"sub": user_id, "exp": int(time.time()) + TOKEN_TTL_SECONDS}).encode())
    signature = _b64(hmac.new(TOKEN_SECRET.encode(), payload.encode(), hashlib.sha256).digest())
    return f"{payload}.{signature}"


def read_token(token: str) -> int | None:
    try:
        payload, signature = token.split(".")
        expected = _b64(hmac.new(TOKEN_SECRET.encode(), payload.encode(), hashlib.sha256).digest())
        if not hmac.compare_digest(signature, expected):
            return None
        data = json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))
        if int(data["exp"]) < int(time.time()):
            return None
        return int(data["sub"])
    except (ValueError, KeyError, TypeError):
        return None


bearer = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
    db: DbDep,
) -> User:
    user_id = read_token(credentials.credentials) if credentials else None
    user = db.get(User, user_id) if user_id else None
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid authentication token",
        )
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]

# ---------------------------------------------------------------------------
# Schemas (Pydantic v2)
# ---------------------------------------------------------------------------
class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(max_length=254)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def email_must_look_valid(cls, value: str) -> str:
        value = value.strip().lower()
        if "@" not in value or "." not in value.rsplit("@", 1)[-1]:
            raise ValueError("Enter a valid email address")
        return value

    @field_validator("name")
    @classmethod
    def name_must_not_be_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Name must not be blank")
        return value


class LoginIn(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(max_length=128)

    @field_validator("email")
    @classmethod
    def normalise_email(cls, value: str) -> str:
        return value.strip().lower()


class UserOut(BaseModel):
    id: int
    name: str
    email: str


class AuthOut(BaseModel):
    token: str
    user: UserOut


class SessionIn(BaseModel):
    exercise_id: str = Field(min_length=1, max_length=60)
    exercise_name: str = Field(min_length=1, max_length=120)
    started_at: str = Field(min_length=1, max_length=40)
    duration_sec: int = Field(default=0, ge=0, le=86400)
    total_reps: int = Field(ge=1, le=10000)
    correct_reps: int = Field(ge=0, le=10000)
    incorrect_reps: int = Field(ge=0, le=10000)
    min_angle: float | None = Field(default=None, ge=0, le=180)
    max_angle: float | None = Field(default=None, ge=0, le=180)
    pain_rating: int | None = Field(default=None, ge=0, le=10)

    @model_validator(mode="after")
    def rep_counts_must_reconcile(self) -> "SessionIn":
        if self.correct_reps > self.total_reps:
            raise ValueError("correct_reps cannot exceed total_reps")
        if self.correct_reps + self.incorrect_reps != self.total_reps:
            raise ValueError("correct_reps + incorrect_reps must equal total_reps")
        return self


class SessionOut(BaseModel):
    id: int
    exercise_id: str
    exercise_name: str
    started_at: str
    duration_sec: int
    total_reps: int
    correct_reps: int
    incorrect_reps: int
    min_angle: float | None = None
    max_angle: float | None = None
    pain_rating: int | None = None
    accuracy: int


class SummaryOut(BaseModel):
    total_sessions: int
    total_reps: int
    correct_reps: int
    total_seconds: int
    avg_accuracy: int


def session_out(row: ExerciseSession) -> SessionOut:
    accuracy = round(row.correct_reps / row.total_reps * 100) if row.total_reps else 0
    return SessionOut(
        id=row.id,
        exercise_id=row.exercise_id,
        exercise_name=row.exercise_name,
        started_at=row.started_at,
        duration_sec=row.duration_sec,
        total_reps=row.total_reps,
        correct_reps=row.correct_reps,
        incorrect_reps=row.incorrect_reps,
        min_angle=row.min_angle,
        max_angle=row.max_angle,
        pain_rating=row.pain_rating,
        accuracy=accuracy,
    )


# ---------------------------------------------------------------------------
# Application & routes (public paths gain the /api prefix on Vercel)
# ---------------------------------------------------------------------------
app = FastAPI(title="RehabAssist API", version="2.0.0", docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://rehab-assist.vercel.app"],
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


router = APIRouter()


@router.get("/health")
def health() -> dict[str, str]:
    # Reports WHICH storage is in use, never the URL or any credential.
    return {"status": "ok", "db": DB_KIND}


@router.post("/auth/register", response_model=AuthOut, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterIn, db: DbDep) -> AuthOut:
    existing = db.scalar(select(User).where(User.email == payload.email))
    if existing is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")
    user = User(name=payload.name, email=payload.email, password_hash=hash_password(payload.password))
    db.add(user)
    db.commit()
    db.refresh(user)
    return AuthOut(token=create_token(user.id), user=UserOut(id=user.id, name=user.name, email=user.email))


@router.post("/auth/login", response_model=AuthOut)
def login(payload: LoginIn, db: DbDep) -> AuthOut:
    if _login_throttled(payload.email):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many failed login attempts. Please try again in a few minutes.",
        )
    user = db.scalar(select(User).where(User.email == payload.email))
    if user is None:
        # Equalise timing with the wrong-password path (see _DUMMY_HASH).
        verify_password(payload.password, _DUMMY_HASH)
        _record_login_failure(payload.email)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    if not verify_password(payload.password, user.password_hash):
        _record_login_failure(payload.email)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    _LOGIN_FAILURES.pop(payload.email, None)
    return AuthOut(token=create_token(user.id), user=UserOut(id=user.id, name=user.name, email=user.email))


@router.post("/sessions", response_model=SessionOut, status_code=status.HTTP_201_CREATED)
def create_session(payload: SessionIn, db: DbDep, user: CurrentUser) -> SessionOut:
    row = ExerciseSession(
        user_id=user.id,
        exercise_id=payload.exercise_id,
        exercise_name=payload.exercise_name,
        started_at=payload.started_at,
        duration_sec=payload.duration_sec,
        total_reps=payload.total_reps,
        correct_reps=payload.correct_reps,
        incorrect_reps=payload.incorrect_reps,
        min_angle=payload.min_angle,
        max_angle=payload.max_angle,
        pain_rating=payload.pain_rating,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return session_out(row)


@router.get("/sessions", response_model=list[SessionOut])
def list_sessions(db: DbDep, user: CurrentUser) -> list[SessionOut]:
    rows = db.scalars(
        select(ExerciseSession)
        .where(ExerciseSession.user_id == user.id)
        .order_by(ExerciseSession.id.desc())
    ).all()
    return [session_out(r) for r in rows]


@router.get("/sessions/summary", response_model=SummaryOut)
def summary(db: DbDep, user: CurrentUser) -> SummaryOut:
    rows = db.scalars(select(ExerciseSession).where(ExerciseSession.user_id == user.id)).all()
    total_reps = sum(r.total_reps for r in rows)
    correct_reps = sum(r.correct_reps for r in rows)
    return SummaryOut(
        total_sessions=len(rows),
        total_reps=total_reps,
        correct_reps=correct_reps,
        total_seconds=sum(r.duration_sec for r in rows),
        avg_accuracy=round(correct_reps / total_reps * 100) if total_reps else 0,
    )


@router.delete("/sessions/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_session(session_id: int, db: DbDep, user: CurrentUser) -> Response:
    row = db.get(ExerciseSession, session_id)
    if row is None or row.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")
    db.delete(row)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)

# Serve the same routes with and without the /api prefix: depending on the
# rewrite path taken, the function may receive either form.
app.include_router(router)
app.include_router(router, prefix="/api")
