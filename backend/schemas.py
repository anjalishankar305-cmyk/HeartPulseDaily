"""Pydantic v2 validation schemas & Gemini structured output schemas."""

from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel, Field, model_validator


# ── Gemini Structured Output Schemas (flat BaseModels) ────────────────────────


class LabReportExtraction(BaseModel):
    """Flat structured output schema passed to Gemini response_schema for Stage 1A."""

    age: Optional[int] = Field(default=None, description="Patient age in years, or null if absent")
    sex: Optional[str] = Field(default=None, description="Biological sex: 'M' or 'F', or null if absent")
    systolic_bp: Optional[float] = Field(default=None, description="Systolic blood pressure in mmHg, or null if absent")
    diastolic_bp: Optional[float] = Field(default=None, description="Diastolic blood pressure in mmHg, or null if absent")
    total_cholesterol: Optional[float] = Field(
        default=None,
        description="Total cholesterol converted to mg/dL (multiply mmol/L by 38.67), or null if absent",
    )
    fasting_glucose: Optional[float] = Field(
        default=None,
        description="Fasting blood glucose converted to mg/dL (multiply mmol/L by 18.016), or null if absent",
    )
    bmi: Optional[float] = Field(default=None, description="Body mass index in kg/m^2, or null if absent")
    overall_confidence: float = Field(
        default=0.0,
        ge=0.0,
        le=1.0,
        description="Overall extraction confidence from 0.0 to 1.0",
    )


class VoiceLifestyleExtraction(BaseModel):
    """Flat structured output schema passed to Gemini response_schema for Stage 1B."""

    transcript: str = Field(description="Exact transcription of the patient's spoken daily routine")
    sleep_hours: float = Field(ge=0.0, le=24.0, description="Hours slept last night (0.0-24.0)")
    exercise_minutes: int = Field(ge=0, le=300, description="Minutes of physical exercise today (0-300)")
    dietary_sodium_score: int = Field(
        ge=1,
        le=5,
        description="Dietary sodium intake score 1-5 (1=very low salt/home-cooked, 5=high fast-food/salty)",
    )
    stress_index: int = Field(
        ge=1,
        le=10,
        description="Perceived stress index 1-10 (1=completely relaxed, 10=extreme acute stress)",
    )
    confidence: float = Field(ge=0.0, le=1.0, description="Extraction confidence from 0.0 to 1.0")


# ── Auth & Onboarding Schemas ─────────────────────────────────────────────────


class RegisterRequest(BaseModel):
    """Account registration + one-time profile & genetic history intake."""

    full_name: str = Field(min_length=2, max_length=80)
    email: str = Field(min_length=5, max_length=120)
    password: str = Field(min_length=6, max_length=128)
    age: float = Field(ge=18, le=100)
    gender: Literal["M", "F"]
    bmi: float = Field(default=24.8, ge=10, le=70)
    smoking: int = Field(default=0, ge=0, le=1)
    alcohol: float = Field(default=1.0, ge=0, le=30)

    # Family & genetic history collected during onboarding
    family_heart_disease: Literal["none", "parent_sibling", "extended"] = "none"
    family_hypertension: bool = False
    family_diabetes: bool = False
    family_high_cholesterol: bool = False
    genetic_notes: str = Field(default="", max_length=500)

    # Optional known baseline vitals (sensible healthy defaults if unknown at signup)
    systolic_bp: float = Field(default=122.0, ge=60, le=260)
    diastolic_bp: float = Field(default=78.0, ge=40, le=160)
    total_cholesterol: float = Field(default=190.0, ge=80, le=500)
    fasting_glucose: float = Field(default=94.0, ge=40, le=500)

    @model_validator(mode="after")
    def check_bp_order(self) -> "RegisterRequest":
        if self.diastolic_bp >= self.systolic_bp:
            raise ValueError("diastolic_bp must be strictly lower than systolic_bp")
        return self


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=120)
    password: str = Field(min_length=1, max_length=128)


# ── API Request / Response Schemas ────────────────────────────────────────────


class TextNoteRequest(BaseModel):
    note: str = Field(min_length=3, max_length=2000)


class PatientVerifiedPayload(BaseModel):
    """Stage 2 Human-in-the-Loop verified clinical + daily lifestyle input."""

    patient_id: str = Field(min_length=1, max_length=64)
    age: float = Field(ge=18, le=100)
    sex: Literal["M", "F"]
    systolic_bp: float = Field(ge=60, le=260)
    diastolic_bp: float = Field(ge=40, le=160)
    total_cholesterol: float = Field(ge=80, le=500)
    fasting_glucose: float = Field(ge=40, le=500)
    bmi: float = Field(default=27.4, ge=10, le=70)
    smoking: int = Field(default=0, ge=0, le=1)
    alcohol: float = Field(default=2.0, ge=0, le=30)
    sleep_hours: float = Field(ge=0.0, le=24.0)
    exercise_minutes: int = Field(ge=0, le=300)
    dietary_sodium_score: int = Field(ge=1, le=5)
    stress_index: int = Field(ge=1, le=10)
    transcript: Optional[str] = None
    log_date: Optional[str] = None

    @model_validator(mode="after")
    def check_blood_pressure_order(self) -> "PatientVerifiedPayload":
        if self.diastolic_bp >= self.systolic_bp:
            raise ValueError("diastolic_bp must be strictly lower than systolic_bp")
        return self


class PredictRequest(BaseModel):
    """Stage 4 deterministic risk prediction request."""

    patient_id: str = Field(default="")
    age: float = Field(ge=18, le=100)
    sex: Literal["M", "F"]
    systolic_bp: float = Field(ge=60, le=260)
    diastolic_bp: float = Field(ge=40, le=160)
    total_cholesterol: float = Field(ge=80, le=500)
    fasting_glucose: float = Field(ge=40, le=500)
    bmi: float = Field(default=27.4, ge=10, le=70)
    smoking: int = Field(default=0, ge=0, le=1)
    alcohol: float = Field(default=2.0, ge=0, le=30)
    sleep_hours: float = Field(ge=0.0, le=24.0)
    exercise_minutes: float = Field(ge=0, le=300)
    dietary_sodium_score: float = Field(ge=1, le=5)
    stress_index: int = Field(ge=1, le=10)
    use_ema_from_db: bool = Field(default=False)

    @model_validator(mode="after")
    def check_bp(self) -> "PredictRequest":
        if self.diastolic_bp >= self.systolic_bp:
            raise ValueError("diastolic_bp must be strictly lower than systolic_bp")
        return self


class ShapFeatureContribution(BaseModel):
    feature: str
    label: str
    unit: str
    value: float
    shap_value: float
    impact_pct: float
    direction: Literal["increases_risk", "reduces_risk"]


class PredictResponse(BaseModel):
    probability: float
    probability_pct: float
    risk_tier: Literal["Low", "Moderate", "High"]
    base_value: float
    base_probability_pct: float
    shap_contributions: list[ShapFeatureContribution]
    inference_latency_ms: float
    features_used: dict[str, float]


class CounterfactualRequest(BaseModel):
    """Stage 5 bounded lifestyle intervention request with locked immutable traits."""

    age: float = Field(ge=18, le=100)
    sex: Literal["M", "F"]
    systolic_bp: float = Field(ge=60, le=260)
    diastolic_bp: float = Field(ge=40, le=160)
    total_cholesterol: float = Field(ge=80, le=500)
    fasting_glucose: float = Field(ge=40, le=500)
    bmi: float = Field(default=27.4, ge=10, le=70)
    smoking: int = Field(default=0, ge=0, le=1)
    alcohol: float = Field(default=2.0, ge=0, le=30)

    # Current (EMA) baseline lifestyle values
    baseline_sleep_hours: float = Field(ge=0.0, le=24.0)
    baseline_exercise_minutes: float = Field(ge=0.0, le=300.0)
    baseline_dietary_sodium_score: float = Field(ge=1.0, le=5.0)
    baseline_stress_index: float = Field(ge=1.0, le=10.0)

    # Bounded counterfactual slider targets
    target_sleep_hours: float = Field(ge=4.0, le=10.0)
    target_exercise_minutes: float = Field(ge=0.0, le=90.0)
    target_dietary_sodium_score: float = Field(ge=1.0, le=5.0)
    target_stress_index: float = Field(ge=1.0, le=10.0)


class CounterfactualResponse(BaseModel):
    baseline_probability: float
    baseline_probability_pct: float
    baseline_risk_tier: Literal["Low", "Moderate", "High"]
    projected_probability: float
    projected_probability_pct: float
    projected_risk_tier: Literal["Low", "Moderate", "High"]
    risk_delta_pct: float
    locked_features: list[str]
    base_value: float
    shap_contributions: list[ShapFeatureContribution]
    inference_latency_ms: float
