"""7-Day Exponential Moving Average (EMA) temporal noise filtering service."""

from __future__ import annotations

from typing import Any

ALPHA_7D = 2.0 / (7.0 + 1.0)  # 0.25
LIFESTYLE_FIELDS = (
    "sleep_hours",
    "exercise_minutes",
    "dietary_sodium_score",
    "stress_index",
)


def compute_ema_series(logs: list[dict[str, Any]], alpha: float = ALPHA_7D) -> dict[str, Any]:
    """
    Apply S_t = alpha * x_t + (1 - alpha) * S_{t-1} (alpha = 0.25) across ordered logs.

    Returns both the day-by-day trajectory (raw vs. EMA for EmaTrendChart) and
    the latest smoothed lifestyle snapshot used by Stage 4 LightGBM inference.
    """
    if not logs:
        default_snapshot = {
            "sleep_hours": 7.0,
            "exercise_minutes": 25.0,
            "dietary_sodium_score": 3.0,
            "stress_index": 5.0,
        }
        return {"alpha": alpha, "window_days": 7, "series": [], "latest_ema": default_snapshot}

    # Keep up to the most recent 14 entries so the 7-day EMA converges cleanly,
    # and return the last 7 days for charting.
    ordered = sorted(logs, key=lambda r: r["log_date"])
    state: dict[str, float] = {}
    full_series: list[dict[str, Any]] = []

    for idx, entry in enumerate(ordered):
        point: dict[str, Any] = {
            "log_date": entry["log_date"],
            "transcript": entry.get("transcript", ""),
        }
        for field in LIFESTYLE_FIELDS:
            raw_val = float(entry[field])
            if idx == 0:
                ema_val = raw_val
            else:
                ema_val = alpha * raw_val + (1.0 - alpha) * state[field]
            state[field] = ema_val
            point[field] = round(raw_val, 2)
            point[f"{field}_ema"] = round(ema_val, 2)
        full_series.append(point)

    latest_ema = {field: round(state[field], 2) for field in LIFESTYLE_FIELDS}
    return {
        "alpha": alpha,
        "window_days": 7,
        "series": full_series[-7:],
        "latest_ema": latest_ema,
    }
