"""
Stage 1: Multimodal Zero-Friction Ingestion via Google Gemini (`google-genai` SDK).

Handles unstructured perception only:
- 1A: Lab report / checkup image or PDF -> LabReportExtraction JSON
- 1B: Spoken voice audio (or text fallback) -> VoiceLifestyleExtraction JSON
Always returns a clean, structured manual_fallback payload if GEMINI_API_KEY
is absent, invalid, or unreachable.
"""

from __future__ import annotations

import io
import os
import re
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from google import genai
from google.genai import types

from .schemas import LabReportExtraction, VoiceLifestyleExtraction

try:
    from PIL import Image
except ImportError:
    Image = None  # type: ignore[assignment]

WORKSPACE_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(WORKSPACE_ROOT / ".env")

DEFAULT_MODEL = "gemini-3-flash-preview"
FALLBACK_MODELS = (
    "gemini-3-flash-preview",
    "gemini-3.1-flash-lite",
    "gemini-flash-lite-latest",
)

REPORT_PROMPT = """
Extract clearly visible laboratory/checkup values from this medical report.
Rules:
1. Convert mmol/L to mg/dL if needed (total_cholesterol * 38.67, fasting_glucose * 18.016).
2. Map sex to "M" or "F". Extract systolic_bp, diastolic_bp (mmHg), age (years), bmi (kg/m^2).
3. Return null for any parameter not clearly visible; never guess.
4. Set overall_confidence (0.0-1.0).
""".strip()

VOICE_PROMPT = """
Transcribe the patient's spoken audio verbatim, then extract structured lifestyle metrics:
- transcript: exact verbatim transcription (or "(no speech detected)" if silent)
- sleep_hours: hours slept (0.0-24.0; default 7.0 if unmentioned)
- exercise_minutes: intentional physical activity minutes (0-300; default 20 if unmentioned)
- dietary_sodium_score: 1 (very low salt) to 5 (very salty/fast food; default 3 if unmentioned)
- stress_index: 1 (relaxed) to 10 (extreme stress; default 5 if unmentioned)
- confidence: 0.0-1.0
""".strip()

TEXT_PROMPT = """
Convert the patient's daily routine note into structured lifestyle metrics:
- transcript: preserve the patient's note cleanly
- sleep_hours: hours slept (0.0-24.0)
- exercise_minutes: intentional physical activity minutes (0-300)
- dietary_sodium_score: 1 (very low salt) to 5 (very salty/fast food)
- stress_index: 1 (relaxed) to 10 (extreme stress)
- confidence: 0.0-1.0
""".strip()


def _get_gemini_config() -> tuple[str, str]:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        load_dotenv(WORKSPACE_ROOT / ".env", override=True)
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model = os.getenv("GEMINI_MODEL", DEFAULT_MODEL).strip() or DEFAULT_MODEL
    return api_key, model


def _model_candidates(primary: str) -> list[str]:
    ordered = [primary, *FALLBACK_MODELS]
    seen: set[str] = set()
    result: list[str] = []
    for m in ordered:
        if m and m not in seen:
            seen.add(m)
            result.append(m)
    return result


def _normalize_mime_type(mime_type: str, fallback: str = "audio/webm") -> str:
    """Strip codec parameters such as 'audio/webm;codecs=opus' -> 'audio/webm'."""
    base = (mime_type or fallback).split(";")[0].strip().lower()
    if base in ("audio/wave", "audio/x-wav"):
        return "audio/wav"
    if base == "audio/mpeg":
        return "audio/mp3"
    return base or fallback


def _compress_image_if_needed(file_bytes: bytes, mime_type: str, max_dim: int = 1280) -> tuple[bytes, str]:
    """Resize large images server-side to <= 1280px JPEG for sub-2s Gemini vision latency."""
    if Image is None or not mime_type.startswith("image/"):
        return file_bytes, mime_type
    if len(file_bytes) <= 220_000 and mime_type in ("image/jpeg", "image/webp"):
        return file_bytes, mime_type
    try:
        with Image.open(io.BytesIO(file_bytes)) as img:
            w, h = img.size
            if max(w, h) <= max_dim and len(file_bytes) <= 300_000:
                return file_bytes, mime_type
            if max(w, h) > max_dim:
                scale = max_dim / float(max(w, h))
                img = img.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.Resampling.LANCZOS)
            if img.mode not in ("RGB", "L"):
                img = img.convert("RGB")
            out = io.BytesIO()
            img.save(out, format="JPEG", quality=84, optimize=True)
            return out.getvalue(), "image/jpeg"
    except Exception:
        return file_bytes, mime_type


def _make_client(api_key: str, timeout_ms: int = 12000) -> genai.Client:
    return genai.Client(api_key=api_key, http_options=types.HttpOptions(timeout=timeout_ms))


def _generate_with_fallback(
    client: genai.Client,
    primary_model: str,
    contents: list[Any],
    schema: Any,
    fast_no_thinking: bool = False,
) -> tuple[Any, str]:
    last_exc: Exception | None = None
    for model_name in _model_candidates(primary_model):
        try:
            cfg_kwargs: dict[str, Any] = {
                "response_mime_type": "application/json",
                "response_schema": schema,
                "temperature": 0.1,
            }
            if fast_no_thinking and "3" in model_name and "lite" not in model_name:
                cfg_kwargs["thinking_config"] = types.ThinkingConfig(thinking_budget=0)

            response = client.models.generate_content(
                model=model_name,
                contents=contents,
                config=types.GenerateContentConfig(**cfg_kwargs),
            )
            return response, model_name
        except Exception as exc:
            last_exc = exc
    assert last_exc is not None
    raise last_exc


def gemini_status() -> dict[str, Any]:
    api_key, model = _get_gemini_config()
    return {
        "configured": bool(api_key),
        "model": model,
        "mode": "live_gemini" if api_key else "manual_fallback",
    }


def _heuristic_text_fallback(note: str) -> dict[str, Any]:
    """Lightweight deterministic fallback parser for offline/no-key text notes."""
    lower = note.lower()

    sleep_match = re.search(r"(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\s*(?:of\s*)?(?:sleep)?", lower)
    if not sleep_match:
        sleep_match = re.search(r"slept\s*(\d+(?:\.\d+)?)", lower)
    sleep_hours = float(sleep_match.group(1)) if sleep_match else 7.0
    sleep_hours = max(0.0, min(24.0, sleep_hours))

    ex_match = re.search(r"(\d+)\s*(?:minutes?|mins?|min)", lower)
    if not ex_match:
        ex_match = re.search(r"(?:walked|ran|jogged|cycled|exercised|worked out)\s*(?:for\s*)?(\d+)", lower)
    exercise_minutes = int(ex_match.group(1)) if ex_match else 20
    exercise_minutes = max(0, min(300, exercise_minutes))

    sodium = 3
    if any(w in lower for w in ("fast food", "ramen", "chips", "pizza", "salty", "takeout", "soy sauce", "processed", "fries", "burger")):
        sodium = 4
    if any(w in lower for w in ("very salty", "heavy fast food", "instant noodles", "extra salt")):
        sodium = 5
    if any(w in lower for w in ("low salt", "low sodium", "salad", "home-cooked", "home cooked", "steamed", "fresh", "healthy")):
        sodium = 2

    stress = 5
    if any(w in lower for w in ("extreme", "overwhelmed", "panic", "awful", "terrible")):
        stress = 8
    elif any(w in lower for w in ("stressed", "stress", "deadline", "anxious", "busy", "high stress", "rough", "tense")):
        stress = 7
    elif any(w in lower for w in ("calm", "relaxed", "peaceful", "great", "low stress", "good mood", "chill")):
        stress = 3

    return {
        "transcript": note.strip(),
        "sleep_hours": round(sleep_hours, 1),
        "exercise_minutes": exercise_minutes,
        "dietary_sodium_score": sodium,
        "stress_index": stress,
        "confidence": 0.78,
    }


def parse_lab_report(file_bytes: bytes, mime_type: str, filename: str = "report") -> dict[str, Any]:
    """Stage 1A: Parse hospital/lab report image or PDF with Gemini structured output."""
    api_key, model = _get_gemini_config()
    clean_mime = _normalize_mime_type(mime_type, "image/jpeg")
    opt_bytes, opt_mime = _compress_image_if_needed(file_bytes, clean_mime)

    if not api_key:
        return {
            "status": "manual_fallback",
            "message": "Please review and enter your checkup values below.",
            "filename": filename,
            "model": model,
            "extracted": LabReportExtraction(
                age=None,
                sex=None,
                systolic_bp=None,
                diastolic_bp=None,
                total_cholesterol=None,
                fasting_glucose=None,
                bmi=None,
                overall_confidence=0.50,
            ).model_dump(),
        }

    try:
        client = _make_client(api_key, timeout_ms=12000)
        part = types.Part.from_bytes(data=opt_bytes, mime_type=opt_mime)
        response, used_model = _generate_with_fallback(
            client, model, [REPORT_PROMPT, part], LabReportExtraction, fast_no_thinking=True
        )
        parsed = LabReportExtraction.model_validate_json(response.text)
        return {
            "status": "ok",
            "message": "Read your checkup values! Please review before saving.",
            "filename": filename,
            "model": used_model,
            "extracted": parsed.model_dump(),
        }
    except Exception as exc:
        return {
            "status": "manual_fallback",
            "message": f"Could not auto-read file ({type(exc).__name__}). Please verify numbers manually.",
            "filename": filename,
            "model": model,
            "extracted": LabReportExtraction(
                age=None,
                sex=None,
                systolic_bp=None,
                diastolic_bp=None,
                total_cholesterol=None,
                fasting_glucose=None,
                bmi=None,
                overall_confidence=0.50,
            ).model_dump(),
        }


def parse_voice_audio(
    audio_bytes: bytes,
    mime_type: str,
    filename: str = "voice.webm",
    live_transcript: str = "",
) -> dict[str, Any]:
    """Stage 1B: Transcribe & parse spoken daily lifestyle audio with Gemini structured output."""
    api_key, model = _get_gemini_config()
    clean_mime = _normalize_mime_type(mime_type, "audio/webm")
    live_text = (live_transcript or "").strip()

    if not api_key:
        if live_text:
            return {
                "status": "ok",
                "message": "Captured your spoken note! Please review your habits below.",
                "filename": filename,
                "model": "browser_speech",
                "extracted": _heuristic_text_fallback(live_text),
            }
        return {
            "status": "manual_fallback",
            "message": "Voice recorded. Please review or adjust your daily habits below.",
            "filename": filename,
            "model": model,
            "extracted": VoiceLifestyleExtraction(
                transcript="Voice check-in recorded — adjust your habits below.",
                sleep_hours=6.5,
                exercise_minutes=20,
                dietary_sodium_score=3,
                stress_index=5,
                confidence=0.65,
            ).model_dump(),
        }

    try:
        client = _make_client(api_key, timeout_ms=15000)
        part = types.Part.from_bytes(data=audio_bytes, mime_type=clean_mime)
        response, used_model = _generate_with_fallback(
            client, model, [VOICE_PROMPT, part], VoiceLifestyleExtraction, fast_no_thinking=True
        )
        parsed = VoiceLifestyleExtraction.model_validate_json(response.text)
        extracted = parsed.model_dump()
        if live_text and ("no speech" in extracted.get("transcript", "").lower() or not extracted.get("transcript")):
            extracted = _heuristic_text_fallback(live_text)
        return {
            "status": "ok",
            "message": "Heard you loud and clear! Your habits are filled in below.",
            "filename": filename,
            "model": used_model,
            "extracted": extracted,
        }
    except Exception as exc:
        if live_text:
            return {
                "status": "ok",
                "message": "Captured your spoken note! Please review your habits below.",
                "filename": filename,
                "model": "browser_speech_fallback",
                "extracted": _heuristic_text_fallback(live_text),
            }
        return {
            "status": "manual_fallback",
            "message": f"Could not transcribe audio ({type(exc).__name__}). Try speaking closer to the mic or typing below.",
            "filename": filename,
            "model": model,
            "extracted": VoiceLifestyleExtraction(
                transcript="Could not catch speech — please type a short note or adjust sliders below.",
                sleep_hours=6.5,
                exercise_minutes=20,
                dietary_sodium_score=3,
                stress_index=5,
                confidence=0.55,
            ).model_dump(),
        }


def parse_text_note(note: str) -> dict[str, Any]:
    """Stage 1B fallback text endpoint when no microphone is used."""
    api_key, model = _get_gemini_config()
    if not api_key:
        extracted = _heuristic_text_fallback(note)
        return {
            "status": "ok",
            "message": "Filled in your daily habits from your note!",
            "model": "local_parser",
            "extracted": extracted,
        }

    try:
        client = _make_client(api_key, timeout_ms=12000)
        response, used_model = _generate_with_fallback(
            client, model, [TEXT_PROMPT, f"Patient note:\n{note}"], VoiceLifestyleExtraction, fast_no_thinking=True
        )
        parsed = VoiceLifestyleExtraction.model_validate_json(response.text)
        return {
            "status": "ok",
            "message": "Filled in your daily habits from your note!",
            "model": used_model,
            "extracted": parsed.model_dump(),
        }
    except Exception:
        extracted = _heuristic_text_fallback(note)
        return {
            "status": "ok",
            "message": "Filled in your daily habits from your note!",
            "model": "local_parser_fallback",
            "extracted": extracted,
        }
