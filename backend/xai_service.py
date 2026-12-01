"""
Stage 4 & 5: Deterministic LightGBM Inference, Sub-50ms TreeSHAP Waterfall,
and Clinically Bounded Counterfactual Engine.
"""

from __future__ import annotations

import json
import math
import time
import warnings
from pathlib import Path
from typing import Any, Literal

import joblib
import numpy as np
import pandas as pd
import shap

WORKSPACE_ROOT = Path(__file__).resolve().parent.parent
ARTIFACTS_DIR = WORKSPACE_ROOT / "ml" / "artifacts"


def _sigmoid(x: float) -> float:
    if x >= 0:
        z = math.exp(-x)
        return 1.0 / (1.0 + z)
    z = math.exp(x)
    return z / (1.0 + z)


def _risk_tier(prob: float) -> Literal["Low", "Moderate", "High"]:
    if prob < 0.30:
        return "Low"
    if prob <= 0.60:
        return "Moderate"
    return "High"


class XAIService:
    """Singleton holding the LightGBM classifier, imputer, schema, and TreeExplainer."""

    def __init__(self) -> None:
        model_path = ARTIFACTS_DIR / "model.joblib"
        imputer_path = ARTIFACTS_DIR / "imputer.joblib"
        schema_path = ARTIFACTS_DIR / "feature_schema.json"

        if not model_path.exists() or not schema_path.exists():
            raise FileNotFoundError(
                f"ML artifacts missing in {ARTIFACTS_DIR}. Run `python ml/inspect_and_train.py` first."
            )

        self.model = joblib.load(model_path)
        self.imputer = joblib.load(imputer_path)
        with open(schema_path, encoding="utf-8") as f:
            self.schema: dict[str, Any] = json.load(f)

        self.feature_names: list[str] = self.schema["feature_names"]
        self.feature_meta: dict[str, Any] = self.schema["feature_metadata"]
        self.explainer = shap.TreeExplainer(self.model)

    def _build_feature_row(self, raw_inputs: dict[str, Any]) -> tuple[pd.DataFrame, dict[str, float]]:
        sex_raw = raw_inputs.get("sex", "M")
        if isinstance(sex_raw, str):
            sex_num = 1.0 if sex_raw.strip().upper().startswith("M") else 0.0
        else:
            sex_num = float(sex_raw)

        row_dict: dict[str, float] = {}
        for name in self.feature_names:
            if name == "sex":
                row_dict[name] = sex_num
            else:
                val = raw_inputs.get(name)
                row_dict[name] = float(val) if val is not None else float("nan")

        df_raw = pd.DataFrame([row_dict], columns=self.feature_names)
        imputed_arr = self.imputer.transform(df_raw)
        df_imp = pd.DataFrame(imputed_arr, columns=self.feature_names)
        clean_dict = {k: round(float(df_imp.iloc[0][k]), 4) for k in self.feature_names}
        return df_imp, clean_dict

    def _extract_class1_shap(self, df_imp: pd.DataFrame) -> tuple[float, np.ndarray]:
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", UserWarning)
            raw_shap = self.explainer.shap_values(df_imp)

        if isinstance(raw_shap, list):
            arr = np.asarray(raw_shap[1] if len(raw_shap) > 1 else raw_shap[0], dtype=float)
            shap_vec = arr[0]
        else:
            arr = np.asarray(raw_shap, dtype=float)
            if arr.ndim == 3:
                shap_vec = arr[0, :, 1]
            elif arr.ndim == 2:
                shap_vec = arr[0, :]
            else:
                shap_vec = arr

        ev = self.explainer.expected_value
        if isinstance(ev, (list, tuple, np.ndarray)):
            ev_arr = np.asarray(ev, dtype=float).reshape(-1)
            base_val = float(ev_arr[1] if len(ev_arr) > 1 else ev_arr[0])
        else:
            base_val = float(ev)

        return base_val, shap_vec

    def predict_and_explain(self, raw_inputs: dict[str, Any]) -> dict[str, Any]:
        """Run LightGBM probability + exact TreeSHAP waterfall in < 50 ms."""
        t0 = time.perf_counter()
        df_imp, clean_features = self._build_feature_row(raw_inputs)

        prob = float(self.model.predict_proba(df_imp)[0, 1])
        base_val, shap_vec = self._extract_class1_shap(df_imp)
        latency_ms = (time.perf_counter() - t0) * 1000.0

        base_prob = _sigmoid(base_val)
        total_shap = float(np.sum(shap_vec))
        prob_shift_pct = (prob - base_prob) * 100.0

        contributions: list[dict[str, Any]] = []
        for idx, feat in enumerate(self.feature_names):
            phi = float(shap_vec[idx])
            meta = self.feature_meta.get(feat, {})
            # Allocate probability shift proportionally to log-odds contribution when shift != 0
            if abs(total_shap) > 1e-9:
                impact_pct = (phi / total_shap) * prob_shift_pct
            else:
                impact_pct = phi * prob * (1.0 - prob) * 100.0

            contributions.append(
                {
                    "feature": feat,
                    "label": meta.get("label", feat),
                    "unit": meta.get("unit", ""),
                    "value": clean_features[feat],
                    "shap_value": round(phi, 4),
                    "impact_pct": round(impact_pct, 2),
                    "direction": "increases_risk" if phi >= 0 else "reduces_risk",
                }
            )

        contributions.sort(key=lambda c: abs(c["shap_value"]), reverse=True)

        return {
            "probability": round(prob, 4),
            "probability_pct": round(prob * 100.0, 2),
            "risk_tier": _risk_tier(prob),
            "base_value": round(base_val, 4),
            "base_probability_pct": round(base_prob * 100.0, 2),
            "shap_contributions": contributions,
            "inference_latency_ms": round(latency_ms, 2),
            "features_used": clean_features,
        }

    def compute_counterfactual(self, payload: dict[str, Any]) -> dict[str, Any]:
        """
        Compare baseline lifestyle vs. bounded counterfactual targets while strictly
        locking immutable biological traits (`age`, `sex`).
        """
        t0 = time.perf_counter()

        shared_clinical = {
            "age": payload["age"],
            "sex": payload["sex"],
            "systolic_bp": payload["systolic_bp"],
            "diastolic_bp": payload["diastolic_bp"],
            "total_cholesterol": payload["total_cholesterol"],
            "fasting_glucose": payload["fasting_glucose"],
            "bmi": payload.get("bmi", 27.4),
            "smoking": payload.get("smoking", 0),
            "alcohol": payload.get("alcohol", 2.0),
        }

        baseline_input = {
            **shared_clinical,
            "sleep_hours": payload["baseline_sleep_hours"],
            "exercise_minutes": payload["baseline_exercise_minutes"],
            "dietary_sodium_score": payload["baseline_dietary_sodium_score"],
            "stress_index": payload["baseline_stress_index"],
        }
        target_input = {
            **shared_clinical,
            "sleep_hours": payload["target_sleep_hours"],
            "exercise_minutes": payload["target_exercise_minutes"],
            "dietary_sodium_score": payload["target_dietary_sodium_score"],
            "stress_index": payload["target_stress_index"],
        }

        df_base, _ = self._build_feature_row(baseline_input)
        base_prob = float(self.model.predict_proba(df_base)[0, 1])

        proj = self.predict_and_explain(target_input)
        total_latency_ms = (time.perf_counter() - t0) * 1000.0

        delta_pct = round((proj["probability"] - base_prob) * 100.0, 2)

        return {
            "baseline_probability": round(base_prob, 4),
            "baseline_probability_pct": round(base_prob * 100.0, 2),
            "baseline_risk_tier": _risk_tier(base_prob),
            "projected_probability": proj["probability"],
            "projected_probability_pct": proj["probability_pct"],
            "projected_risk_tier": proj["risk_tier"],
            "risk_delta_pct": delta_pct,
            "locked_features": ["age", "sex"],
            "base_value": proj["base_value"],
            "shap_contributions": proj["shap_contributions"],
            "inference_latency_ms": round(total_latency_ms, 2),
        }


_xai_instance: XAIService | None = None


def get_xai_service() -> XAIService:
    global _xai_instance
    if _xai_instance is None:
        _xai_instance = XAIService()
    return _xai_instance
