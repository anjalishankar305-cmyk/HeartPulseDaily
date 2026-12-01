"""SQLite persistence for user accounts, genetic history, clinical baselines, and daily logs."""

from __future__ import annotations

import hashlib
import hmac
import os
import secrets
import sqlite3
import uuid
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any

DB_PATH = Path(os.getenv("CVD_DB_PATH", str(Path(__file__).resolve().parent / "cvd_platform.db")))


def get_connection() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def _hash_password(password: str, salt: str | None = None) -> str:
    salt_hex = salt or secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt_hex.encode("utf-8"), 120_000)
    return f"{salt_hex}${dk.hex()}"


def _verify_password(password: str, stored: str) -> bool:
    try:
        salt_hex, expected_hex = stored.split("$", 1)
    except ValueError:
        return False
    candidate = _hash_password(password, salt_hex).split("$", 1)[1]
    return hmac.compare_digest(candidate, expected_hex)


def _public_user(row: sqlite3.Row | dict[str, Any]) -> dict[str, Any]:
    d = dict(row)
    d.pop("password_hash", None)
    d["family_hypertension"] = bool(d.get("family_hypertension", 0))
    d["family_diabetes"] = bool(d.get("family_diabetes", 0))
    d["family_high_cholesterol"] = bool(d.get("family_high_cholesterol", 0))
    return d


def init_db() -> None:
    """Create application SQLite tables if missing."""
    with get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                user_id TEXT PRIMARY KEY,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                full_name TEXT NOT NULL,
                gender TEXT NOT NULL,
                age REAL NOT NULL,
                family_heart_disease TEXT NOT NULL DEFAULT 'none',
                family_hypertension INTEGER NOT NULL DEFAULT 0,
                family_diabetes INTEGER NOT NULL DEFAULT 0,
                family_high_cholesterol INTEGER NOT NULL DEFAULT 0,
                genetic_notes TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS patient_baselines (
                patient_id TEXT PRIMARY KEY,
                age REAL NOT NULL,
                sex TEXT NOT NULL,
                systolic_bp REAL NOT NULL,
                diastolic_bp REAL NOT NULL,
                total_cholesterol REAL NOT NULL,
                fasting_glucose REAL NOT NULL,
                bmi REAL NOT NULL,
                smoking INTEGER NOT NULL DEFAULT 0,
                alcohol REAL NOT NULL DEFAULT 2.0,
                updated_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS daily_lifestyle_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                patient_id TEXT NOT NULL,
                log_date TEXT NOT NULL,
                sleep_hours REAL NOT NULL,
                exercise_minutes REAL NOT NULL,
                dietary_sodium_score REAL NOT NULL,
                stress_index REAL NOT NULL,
                transcript TEXT DEFAULT '',
                verified INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL,
                UNIQUE(patient_id, log_date)
            )
            """
        )
        conn.commit()


def create_session(conn: sqlite3.Connection, user_id: str) -> str:
    token = secrets.token_urlsafe(32)
    now_iso = datetime.now(timezone.utc).isoformat()
    conn.execute(
        "INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)",
        (token, user_id, now_iso),
    )
    conn.commit()
    return token


def register_user(payload: dict[str, Any]) -> tuple[str, dict[str, Any]]:
    email = payload["email"].strip().lower()
    now_iso = datetime.now(timezone.utc).isoformat()
    user_id = f"usr-{uuid.uuid4().hex[:12]}"

    with get_connection() as conn:
        existing = conn.execute("SELECT user_id FROM users WHERE email = ?", (email,)).fetchone()
        if existing:
            raise ValueError("An account with this email already exists. Please sign in instead.")

        conn.execute(
            """
            INSERT INTO users (
                user_id, email, password_hash, full_name, gender, age,
                family_heart_disease, family_hypertension, family_diabetes,
                family_high_cholesterol, genetic_notes, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id,
                email,
                _hash_password(payload["password"]),
                payload["full_name"].strip(),
                payload["gender"],
                float(payload["age"]),
                payload.get("family_heart_disease", "none"),
                int(bool(payload.get("family_hypertension", False))),
                int(bool(payload.get("family_diabetes", False))),
                int(bool(payload.get("family_high_cholesterol", False))),
                (payload.get("genetic_notes") or "").strip(),
                now_iso,
            ),
        )

        conn.execute(
            """
            INSERT INTO patient_baselines (
                patient_id, age, sex, systolic_bp, diastolic_bp,
                total_cholesterol, fasting_glucose, bmi, smoking, alcohol, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id,
                float(payload["age"]),
                payload["gender"],
                float(payload.get("systolic_bp", 122.0)),
                float(payload.get("diastolic_bp", 78.0)),
                float(payload.get("total_cholesterol", 190.0)),
                float(payload.get("fasting_glucose", 94.0)),
                float(payload.get("bmi", 24.8)),
                int(payload.get("smoking", 0)),
                float(payload.get("alcohol", 1.0)),
                now_iso,
            ),
        )
        token = create_session(conn, user_id)
        user_row = conn.execute("SELECT * FROM users WHERE user_id = ?", (user_id,)).fetchone()
    return token, _public_user(user_row)


def authenticate_user(email: str, password: str) -> tuple[str, dict[str, Any]] | None:
    clean_email = email.strip().lower()
    with get_connection() as conn:
        user_row = conn.execute("SELECT * FROM users WHERE email = ?", (clean_email,)).fetchone()
        if not user_row or not _verify_password(password, user_row["password_hash"]):
            return None
        token = create_session(conn, user_row["user_id"])
    return token, _public_user(user_row)


def get_user_by_token(token: str) -> dict[str, Any] | None:
    if not token:
        return None
    with get_connection() as conn:
        row = conn.execute(
            """
            SELECT u.*
            FROM sessions s
            JOIN users u ON u.user_id = s.user_id
            WHERE s.token = ?
            """,
            (token,),
        ).fetchone()
    return _public_user(row) if row else None


def delete_session(token: str) -> None:
    if not token:
        return
    with get_connection() as conn:
        conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
        conn.commit()


def upsert_verified_entry(payload: dict[str, Any]) -> dict[str, Any]:
    """Save verified clinical baseline and today's verified lifestyle log."""
    patient_id = payload["patient_id"]
    log_date = payload.get("log_date") or date.today().isoformat()
    now_iso = datetime.now(timezone.utc).isoformat()

    with get_connection() as conn:
        conn.execute(
            """
            INSERT OR REPLACE INTO patient_baselines (
                patient_id, age, sex, systolic_bp, diastolic_bp,
                total_cholesterol, fasting_glucose, bmi, smoking, alcohol, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                patient_id,
                float(payload["age"]),
                str(payload["sex"]),
                float(payload["systolic_bp"]),
                float(payload["diastolic_bp"]),
                float(payload["total_cholesterol"]),
                float(payload["fasting_glucose"]),
                float(payload.get("bmi", 27.4)),
                int(payload.get("smoking", 0)),
                float(payload.get("alcohol", 2.0)),
                now_iso,
            ),
        )
        conn.execute(
            """
            INSERT OR REPLACE INTO daily_lifestyle_logs (
                patient_id, log_date, sleep_hours, exercise_minutes,
                dietary_sodium_score, stress_index, transcript, verified, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
            """,
            (
                patient_id,
                log_date,
                float(payload["sleep_hours"]),
                float(payload["exercise_minutes"]),
                float(payload["dietary_sodium_score"]),
                float(payload["stress_index"]),
                str(payload.get("transcript") or ""),
                now_iso,
            ),
        )
        conn.commit()
    return get_patient_record(patient_id)


def get_patient_record(patient_id: str) -> dict[str, Any]:
    with get_connection() as conn:
        user = conn.execute("SELECT * FROM users WHERE user_id = ?", (patient_id,)).fetchone()
        baseline = conn.execute(
            "SELECT * FROM patient_baselines WHERE patient_id = ?",
            (patient_id,),
        ).fetchone()
        logs = conn.execute(
            """
            SELECT log_date, sleep_hours, exercise_minutes, dietary_sodium_score,
                   stress_index, transcript, verified
            FROM daily_lifestyle_logs
            WHERE patient_id = ?
            ORDER BY log_date ASC
            """,
            (patient_id,),
        ).fetchall()

    return {
        "patient_id": patient_id,
        "user": _public_user(user) if user else None,
        "baseline": dict(baseline) if baseline else None,
        "logs": [dict(r) for r in logs],
    }
