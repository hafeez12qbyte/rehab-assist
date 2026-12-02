"""RehabAssist backend — FastAPI + SQLAlchemy.

Vision Based Rehabilitation Assistance (Lahore Garrison University FYP).
Runs on local SQLite by default; set DATABASE_URL to a PostgreSQL URL
(e.g. postgresql+psycopg2://user:pass@host:5432/rehabassist) for production,
as declared on the FYP registration form (PostgreSQL / Cloud RDS).

Password hashing uses PBKDF2-HMAC-SHA256 from the Python standard library
(hashlib), so no extra auth dependency is required. Auth tokens are
HMAC-signed with the stdlib as well (set SECRET_KEY in production).
"""
import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import Depends, FastAPI, Header, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, create_engine
from sqlalchemy.orm import Session as DbSession, declarative_base, relationship, sessionmaker

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./rehabassist.db")
SECRET_KEY = os.getenv("SECRET_KEY", "dev-only-secret-change-in-production")
TOKEN_TTL_SECONDS = 7 * 24 * 3600

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


# ---------------------------------------------------------------- models
class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    sessions = relationship("ExerciseSession", back_populates="user", cascade="all, delete-orphan")


class ExerciseSession(Base):
    __tablename__ = "sessions"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    exercise_id = Column(String(60), nullable=False)
    exercise_name = Column(String(120), nullable=False)
    date = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    duration_seconds = Column(Integer, default=0)
    total_reps = Column(Integer, nullable=False)
    correct_reps = Column(Integer, nullable=False)
    target_reps = Column(Integer, default=10)
    user = relationship("User", back_populates="sessions")


Base.metadata.create_all(bind=engine)


# ---------------------------------------------------------------- security
def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 200_000).hex()
    return f"pbkdf2_sha256$200000${salt}${digest}"


def verify_password(password: str, stored: str) -> bool:
    try:
        _algo, iterations, salt, digest = stored.split("$")
        candidate = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), int(iterations)).hex()
        return hmac.compare_digest(candidate, digest)
    except Exception:
        return False


def make_token(user_id: int) -> str:
    payload = {"sub": user_id, "exp": int(time.time()) + TOKEN_TTL_SECONDS}
    body = base64.urlsafe_b64encode(json.dumps(payload).encode()).decode().rstrip("=")
    sig = hmac.new(SECRET_KEY.encode(), body.encode(), hashlib.sha256).hexdigest()
    return f"{body}.{sig}"


def read_token(token: str) -> int:
    try:
        body, sig = token.split(".")
        expected = hmac.new(SECRET_KEY.encode(), body.encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected):
            raise ValueError("bad signature")
        payload = json.loads(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4)))
        if payload["exp"] < int(time.time()):
            raise ValueError("expired")
        return int(payload["sub"])
    except Exception:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")


# ---------------------------------------------------------------- schemas
class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=6, max_length=128)


class LoginIn(BaseModel):
    email: str
    password: str


class UserOut(BaseModel):
    id: int
    name: str
    email: str


class AuthOut(BaseModel):
    token: str
    user: UserOut


class SessionIn(BaseModel):
    exercise_id: str
    exercise_name: str
    duration_seconds: int = 0
    total_reps: int = Field(ge=0)
    correct_reps: int = Field(ge=0)
    target_reps: int = 10
    date: Optional[datetime] = None


class SessionOut(BaseModel):
    id: int
    exercise_id: str
    exercise_name: str
    date: datetime
    duration_seconds: int
    total_reps: int
    correct_reps: int
    target_reps: int
    accuracy: int


class SummaryOut(BaseModel):
    total_sessions: int
    total_reps: int
    correct_reps: int
    avg_accuracy: int
    total_seconds: int


# ---------------------------------------------------------------- app
app = FastAPI(title="RehabAssist API", version="1.0.0",
              description="Backend for Vision Based Rehabilitation Assistance (LGU FYP).")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_current_user(authorization: str = Header(default=""), db: DbSession = Depends(get_db)) -> User:
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing bearer token")
    user_id = read_token(authorization.removeprefix("Bearer ").strip())
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    return user


def to_session_out(s: ExerciseSession) -> SessionOut:
    accuracy = round(s.correct_reps / s.total_reps * 100) if s.total_reps else 0
    return SessionOut(id=s.id, exercise_id=s.exercise_id, exercise_name=s.exercise_name,
                      date=s.date, duration_seconds=s.duration_seconds or 0,
                      total_reps=s.total_reps, correct_reps=s.correct_reps,
                      target_reps=s.target_reps or 10, accuracy=accuracy)


@app.get("/health")
def health():
    return {"status": "ok", "service": "rehabassist-api"}


@app.post("/auth/register", response_model=AuthOut, status_code=201)
def register(body: RegisterIn, db: DbSession = Depends(get_db)):
    email = body.email.strip().lower()
    if "@" not in email or "." not in email:
        raise HTTPException(status_code=422, detail="Invalid email address")
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=409, detail="An account with this email already exists")
    user = User(name=body.name.strip(), email=email, password_hash=hash_password(body.password))
    db.add(user)
    db.commit()
    db.refresh(user)
    return AuthOut(token=make_token(user.id), user=UserOut(id=user.id, name=user.name, email=user.email))


@app.post("/auth/login", response_model=AuthOut)
def login(body: LoginIn, db: DbSession = Depends(get_db)):
    user = db.query(User).filter(User.email == body.email.strip().lower()).first()
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    return AuthOut(token=make_token(user.id), user=UserOut(id=user.id, name=user.name, email=user.email))


@app.post("/sessions", response_model=SessionOut, status_code=201)
def create_session(body: SessionIn, user: User = Depends(get_current_user), db: DbSession = Depends(get_db)):
    if body.correct_reps > body.total_reps:
        raise HTTPException(status_code=422, detail="correct_reps cannot exceed total_reps")
    s = ExerciseSession(user_id=user.id, exercise_id=body.exercise_id, exercise_name=body.exercise_name,
                        date=body.date or datetime.now(timezone.utc), duration_seconds=body.duration_seconds,
                        total_reps=body.total_reps, correct_reps=body.correct_reps, target_reps=body.target_reps)
    db.add(s)
    db.commit()
    db.refresh(s)
    return to_session_out(s)


@app.get("/sessions", response_model=List[SessionOut])
def list_sessions(user: User = Depends(get_current_user), db: DbSession = Depends(get_db)):
    rows = db.query(ExerciseSession).filter(ExerciseSession.user_id == user.id).order_by(ExerciseSession.date.desc()).all()
    return [to_session_out(s) for s in rows]


@app.delete("/sessions/{session_id}", status_code=204)
def delete_session(session_id: int, user: User = Depends(get_current_user), db: DbSession = Depends(get_db)):
    s = db.query(ExerciseSession).filter(ExerciseSession.id == session_id, ExerciseSession.user_id == user.id).first()
    if not s:
        raise HTTPException(status_code=404, detail="Session not found")
    db.delete(s)
    db.commit()
    return None


@app.get("/sessions/summary", response_model=SummaryOut)
def summary(user: User = Depends(get_current_user), db: DbSession = Depends(get_db)):
    rows = db.query(ExerciseSession).filter(ExerciseSession.user_id == user.id).all()
    total_reps = sum(s.total_reps for s in rows)
    correct = sum(s.correct_reps for s in rows)
    return SummaryOut(total_sessions=len(rows), total_reps=total_reps, correct_reps=correct,
                      avg_accuracy=round(correct / total_reps * 100) if total_reps else 0,
                      total_seconds=sum(s.duration_seconds or 0 for s in rows))
