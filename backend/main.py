"""FastAPI application for Multimodal Explainable AI CVD Risk Platform."""

from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .database import (
    authenticate_user,
    delete_session,
    get_patient_record,
    get_user_by_token,
    init_db,
    register_user,
    upsert_verified_entry,
)
from .ema_service import compute_ema_series
from .gemini_service import gemini_status, parse_lab_report, parse_text_note, parse_voice_audio
from .schemas import (
    CounterfactualRequest,
    CounterfactualResponse,
    LoginRequest,
    PatientVerifiedPayload,
    PredictRequest,
    PredictResponse,
    RegisterRequest,
    TextNoteRequest,
)
from .xai_service import get_xai_service

WORKSPACE_ROOT = Path(__file__).resolve().parent.parent
FRONTEND_DIST = WORKSPACE_ROOT / "frontend" / "dist"


def _extract_bearer_token(authorization: str | None) -> str:
    if not authorization:
        return ""
    parts = authorization.strip().split(" ", 1)
    if len(parts) == 2 and parts[0].lower() == "bearer":
        return parts[1].strip()
    return authorization.strip()


def _build_patient_bundle(record: dict[str, Any]) -> dict[str, Any]:
    baseline = record["baseline"]
    ema_info = compute_ema_series(record["logs"])
    latest_ema = ema_info["latest_ema"]
    xai = get_xai_service()
    prediction = xai.predict_and_explain({**baseline, **latest_ema}) if baseline else None

    return {
        "patient_id": record["patient_id"],
        "user": record.get("user"),
        "baseline": baseline,
        "logs": record["logs"],
        "ema": ema_info,
        "prediction": prediction,
        "gemini": gemini_status(),
        "model_metrics": xai.schema.get("metrics", {}),
    }


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    get_xai_service()
    yield


app = FastAPI(
    title="HeartPulse Daily API",
    version="1.1.0",
    description="Auth + Multimodal Ingestion + 7-Day EMA + LightGBM + Sub-50ms TreeSHAP Counterfactual Engine",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health_check() -> dict[str, Any]:
    xai = get_xai_service()
    return {
        "status": "ok",
        "model_metrics": xai.schema.get("metrics", {}),
        "feature_names": xai.feature_names,
        "gemini": gemini_status(),
    }


# ── Authentication & Onboarding Routes ────────────────────────────────────────


@app.post("/api/auth/register")
async def register_account(payload: RegisterRequest) -> dict[str, Any]:
    try:
        token, user = register_user(payload.model_dump())
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    record = get_patient_record(user["user_id"])
    return {"token": token, **_build_patient_bundle(record)}


@app.post("/api/auth/login")
async def login_account(payload: LoginRequest) -> dict[str, Any]:
    auth = authenticate_user(payload.email, payload.password)
    if not auth:
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    token, user = auth
    record = get_patient_record(user["user_id"])
    return {"token": token, **_build_patient_bundle(record)}


@app.get("/api/auth/me")
async def get_current_account(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    token = _extract_bearer_token(authorization)
    user = get_user_by_token(token)
    if not user:
        raise HTTPException(status_code=401, detail="Session expired or invalid.")
    record = get_patient_record(user["user_id"])
    return _build_patient_bundle(record)


@app.post("/api/auth/logout")
async def logout_account(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    token = _extract_bearer_token(authorization)
    delete_session(token)
    return {"status": "logged_out"}


# ── Clinical Ingestion & Prediction Routes ────────────────────────────────────


@app.post("/api/ingest/report")
async def ingest_report(file: UploadFile = File(...)) -> dict[str, Any]:
    """Stage 1A: Parse uploaded lab report image (.jpg/.png/.webp) or .pdf."""
    allowed_prefixes = ("image/", "application/pdf")
    content_type = (file.content_type or "").lower()
    filename = file.filename or "report"
    if not content_type:
        lower = filename.lower()
        if lower.endswith(".pdf"):
            content_type = "application/pdf"
        elif lower.endswith(".png"):
            content_type = "image/png"
        elif lower.endswith(".webp"):
            content_type = "image/webp"
        else:
            content_type = "image/jpeg"

    if not any(content_type.startswith(p) for p in allowed_prefixes):
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported report media type '{content_type}'. Upload JPG, PNG, WEBP, or PDF.",
        )

    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=400, detail="Uploaded report file is empty.")

    return parse_lab_report(file_bytes, content_type, filename)


@app.post("/api/ingest/voice")
async def ingest_voice(
    file: UploadFile = File(...),
    live_transcript: str = Form(default=""),
) -> dict[str, Any]:
    """Stage 1B: Transcribe & structure spoken daily lifestyle audio."""
    content_type = (file.content_type or "audio/webm").lower()
    filename = file.filename or "voice.webm"
    audio_bytes = await file.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Uploaded audio recording is empty.")

    return parse_voice_audio(audio_bytes, content_type, filename, live_transcript=live_transcript)


@app.post("/api/ingest/text")
async def ingest_text(payload: TextNoteRequest) -> dict[str, Any]:
    """Stage 1B fallback: Parse typed daily lifestyle routine note."""
    return parse_text_note(payload.note)


@app.post("/api/verify-and-log")
async def verify_and_log(payload: PatientVerifiedPayload) -> dict[str, Any]:
    """
    Stage 2 + Stage 3 + Stage 4:
    Persist human-verified clinical vitals & today's lifestyle entry into SQLite,
    compute 7-day EMA smoothing, and run deterministic LightGBM + TreeSHAP inference.
    """
    record = upsert_verified_entry(payload.model_dump())
    ema_info = compute_ema_series(record["logs"])
    latest_ema = ema_info["latest_ema"]

    xai = get_xai_service()
    prediction = xai.predict_and_explain({**record["baseline"], **latest_ema})

    return {
        "status": "verified_and_saved",
        "patient_id": record["patient_id"],
        "baseline": record["baseline"],
        "ema": ema_info,
        "prediction": prediction,
    }


@app.get("/api/history/{patient_id}")
async def get_history(patient_id: str) -> dict[str, Any]:
    record = get_patient_record(patient_id)
    if not record["baseline"]:
        raise HTTPException(status_code=404, detail=f"Patient '{patient_id}' not found.")
    ema_info = compute_ema_series(record["logs"])
    return {
        "patient_id": patient_id,
        "user": record.get("user"),
        "baseline": record["baseline"],
        "logs": record["logs"],
        "ema": ema_info,
    }


@app.post("/api/predict", response_model=PredictResponse)
async def predict_cvd_risk(payload: PredictRequest) -> dict[str, Any]:
    """Stage 4: Deterministic LightGBM risk probability and TreeSHAP attributions."""
    raw = payload.model_dump()
    if payload.use_ema_from_db:
        record = get_patient_record(payload.patient_id)
        if record["logs"]:
            ema_info = compute_ema_series(record["logs"])
            raw.update(ema_info["latest_ema"])

    xai = get_xai_service()
    return xai.predict_and_explain(raw)


@app.post("/api/counterfactual", response_model=CounterfactualResponse)
async def simulate_counterfactual(payload: CounterfactualRequest) -> dict[str, Any]:
    """Stage 5: Clinically bounded lifestyle intervention simulation with locked age & sex."""
    xai = get_xai_service()
    return xai.compute_counterfactual(payload.model_dump())


# ── Optional Production SPA Static Serving (for single-service website deploy) ─

if FRONTEND_DIST.exists() and (FRONTEND_DIST / "assets").exists():
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIST / "assets"), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        if full_path.startswith("api/") or full_path in ("docs", "redoc", "openapi.json"):
            raise HTTPException(status_code=404, detail="Not found")
        candidate = FRONTEND_DIST / full_path
        if full_path and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(FRONTEND_DIST / "index.html")
