# Project Specification: Multimodal Explainable AI Cardiovascular Risk Assessment & Lifestyle Intervention Web Platform

## 1. System Overview & Strict Scope Boundaries
Build a complete, pure-software full-stack web application for early outpatient cardiovascular disease (CVD) risk assessment, local explainability, and interactive lifestyle intervention.
- **STRICT EXCLUSION:** Do **NOT** include any IoT modules, hardware sensors (MAX30102/PPG), Arduino/ESP32 serial readers, or microcontroller code. All inputs enter strictly via web browser file/camera upload, browser microphone audio recording, or manual verification inputs.
- **Architectural Separation of Concerns:**
  - **Gemini Multimodal API (`google-genai` SDK):** Handles **unstructured perception only** (extracting structured JSON from hospital/lab report images/PDFs and daily spoken voice logs).
  - **LightGBM + TreeSHAP:** Handles **deterministic risk prediction and mathematical explainability** locally on the server in `< 50 ms`.

---

## 2. Directory Architecture to Generate
Organize the workspace cleanly into:
```text
├── data/                     # Move or reference the 2 existing dataset files here
├── ml/
│   ├── inspect_and_train.py  # Inspects the 2 datasets, harmonizes features, trains LightGBM, saves artifacts
│   └── artifacts/            # Saved model.joblib, scaler/imputer, feature_schema.json
├── backend/
│   ├── main.py               # FastAPI async application & CORS config
│   ├── schemas.py            # Pydantic v2 validation & Gemini structured output schemas
│   ├── gemini_service.py     # Multimodal report image parser & voice audio parser
│   ├── ema_service.py        # 7-Day Exponential Moving Average (EMA) smoothing logic
│   ├── xai_service.py        # LightGBM inference, TreeSHAP waterfall, & counterfactual engine
│   ├── database.py           # SQLite persistence for patient baselines & daily voice logs
│   └── requirements.txt
└── frontend/                 # React 18 (Vite) + Tailwind CSS + Recharts + Lucide Icons
    ├── src/
    │   ├── components/
    │   │   ├── ReportUploader.jsx        # Stage 1A: Lab report photo/PDF upload & preview
    │   │   ├── VoiceLogger.jsx           # Stage 1B: Web MediaRecorder mic capture & transcript
    │   │   ├── VerificationGate.jsx      # Stage 2: Side-by-side Human-in-the-Loop approval UI
    │   │   ├── RiskGaugeCard.jsx         # Stage 4: Calibrated CVD risk probability gauge
    │   │   ├── ShapWaterfallChart.jsx    # Stage 4: Horizontal TreeSHAP feature attribution plot
    │   │   ├── CounterfactualSandbox.jsx # Stage 5: Locked biological traits + bounded sliders
    │   │   ├── EmaTrendChart.jsx         # Stage 3: 7-day EMA lifestyle trend visualization
    │   │   └── ClinicalReportModal.jsx   # Stage 6: Printable/Downloadable PDF prescription sheet
    │   └── App.jsx
    └── package.json
```

---

## 3. Dataset Inspection & ML Training Pipeline (`ml/inspect_and_train.py`)
1. **Automatic Schema Discovery:** Inspect the **two dataset files** already present in the workspace root (`*.csv`, `*.xlsx`, or `*.xls`). Print their filenames, row counts, column names, and missing value counts.
2. **Feature Harmonization:** Map and align clinical baseline features (`age`, `sex`, `systolic_bp`, `diastolic_bp`, `total_cholesterol`, `fasting_glucose`, `bmi`) and lifestyle features (`sleep_hours`, `exercise_minutes`, `dietary_sodium_score`, `stress_index`, plus `smoking`/`alcohol` if present) across the two datasets into a unified feature schema (`ml/artifacts/feature_schema.json`).
   - Normalize units consistently (age in years, BP in `mmHg`, cholesterol in `mg/dL`, sleep in `hours/day`, exercise in `minutes/day`, sodium on `1–5` scale, stress on `1–10` scale).
   - Handle missing values via median/mode imputation (`SimpleImputer`).
3. **Model Training (`LightGBM`):**
   - Train an `LGBMClassifier` with leaf-wise tree growth (`num_leaves=31`, `learning_rate=0.05`, `n_estimators=200`, `class_weight='balanced'`) tuned to maximize **Recall / Clinical Sensitivity** while maintaining strong ROC-AUC.
   - Evaluate and log Accuracy, Precision, Recall, F1-Score, and ROC-AUC on a held-out 20% stratified test split.
   - Serialize the trained model, imputer, and feature metadata to `ml/artifacts/` using `joblib`.

---

## 4. End-to-End 6-Stage Functional Requirements

### Stage 1: Multimodal Zero-Friction Ingestion (`backend/gemini_service.py`)
Use the official **`google-genai` Python SDK** (`from google import genai`, `from google.genai import types`) with the model configured in `.env` (`GEMINI_MODEL`, defaulting to `gemini-2.5-flash`) and **Structured Outputs** (`response_mime_type="application/json"`, passing the flat Pydantic `BaseModel` class directly to `response_schema`):
- **1A. Clinical Checkup / Lab Report Upload (`POST /api/ingest/report`):**
  - Accepts image uploads (`.jpg`, `.png`, `.webp`) or `.pdf` lab reports.
  - Sends file bytes to Gemini with a flat Pydantic schema extracting: `age` (int, years), `sex` (str, `"M"` or `"F"`), `systolic_bp` (float, `mmHg`), `diastolic_bp` (float, `mmHg`), `total_cholesterol` (float, `mg/dL`), `fasting_glucose` (float, `mg/dL`), and `overall_confidence` (float, `0.0–1.0`).
  - Instruct Gemini in the prompt to convert `mmol/L` values to `mg/dL` automatically and return `null` for any parameter absent from the report rather than guessing.
- **1B. Daily Routine Voice Ingestion (`POST /api/ingest/voice`):**
  - Accepts browser-recorded audio (`audio/webm`, `audio/wav`, `audio/mp3`) from the React `MediaRecorder` API (plus a text-note endpoint `/api/ingest/text` as a fallback when no microphone is used).
  - Transcribes the spoken daily routine and extracts structured lifestyle metrics via Pydantic schema:
    - `transcript` (str: exact speech transcription)
    - `sleep_hours` (float: `0.0–24.0`)
    - `exercise_minutes` (int: `0–300`)
    - `dietary_sodium_score` (int: `1–5`, where 1 = very low salt/home-cooked, 5 = high fast-food/salty intake)
    - `stress_index` (int: `1–10`, where 1 = completely relaxed, 10 = extreme acute stress)
    - `confidence` (float: `0.0–1.0`)
- **Graceful API Fallback:** If `GEMINI_API_KEY` is missing, invalid, or offline, catch the exception cleanly and return a structured fallback JSON (`status: "manual_fallback"`) so the UI never crashes during a live demonstration.

### Stage 2: Human-in-the-Loop Verification & Approval Gate
- Never pass raw AI-extracted values directly to the LightGBM classifier without user confirmation.
- Render a **Side-by-Side Verification Card** in React:
  - **Left Panel:** Preview of the uploaded hospital/lab report image and the voice transcription text.
  - **Right Panel:** Editable, pre-filled numeric input fields with confidence badges (amber highlight if confidence `< 0.80`) and strict Pydantic physiological range validation (`60 <= systolic_bp <= 260`, `0 <= sleep_hours <= 24`).
  - **Action Button:** `"Confirm & Approve Values"` locks the verified values and submits them to Stage 3 & Stage 4.

### Stage 3: Temporal Noise Filtering (`backend/ema_service.py` & SQLite)
- Persist verified daily lifestyle logs in SQLite (`backend/database.py`) with timestamps, and seed 6 days of realistic baseline history for a default demo profile so the 7-day trend chart renders immediately on first launch.
- Compute the **7-Day Exponential Moving Average (EMA)** before ML inference:
  $$S_t = \alpha \cdot x_t + (1 - \alpha) \cdot S_{t-1}, \quad \text{where } \alpha = \frac{2}{7 + 1} = 0.25$$
- Render a 7-day line chart (`EmaTrendChart.jsx`) comparing raw daily voice entries vs. the smoothed EMA trajectory.

### Stage 4: Deterministic Risk Prediction & Sub-50ms TreeSHAP (`backend/xai_service.py`)
- **`POST /api/predict`:** Combines verified Tier-1 clinical baselines with Tier-2 EMA-smoothed lifestyle features.
- Computes calibrated CVD risk probability $P(\text{CVD}) \in [0, 1]$ and risk tier (`Low < 30%`, `Moderate 30%–60%`, `High > 60%`).
- Uses `shap.TreeExplainer(model)` to compute exact local Shapley attributions ($\phi_i$) in `< 50 ms` and returns base value $\mathbb{E}[f(X)]$, per-feature SHAP contributions, and inference latency in milliseconds.
- Render a horizontal **TreeSHAP Waterfall Bar Chart** (`ShapWaterfallChart.jsx`) color-coded in coral/red (factors increasing risk) and teal/emerald (factors reducing risk).

### Stage 5: Clinically Bounded Counterfactual Sandbox (`POST /api/counterfactual`)
- Lock immutable biological traits ($\Delta x_{\text{immutable}} = 0$ for `age` and `sex`) with visible lock icons on the UI.
- Provide smooth, real-time interactive sliders for modifiable lifestyle habits constrained within medically realistic ranges:
  - `Sleep Duration`: `4.0` to `10.0` hours/night
  - `Daily Physical Activity`: `0` to `90` minutes/day
  - `Dietary Sodium Level`: `1` (Low) to `5` (High)
  - `Perceived Stress Index`: `1` (Low) to `10` (High)
- Adjusting any slider debounces (`150 ms`) a call to `/api/counterfactual`, recomputing the projected risk score, percentage risk reduction ($\Delta \text{Risk}$), and updated SHAP drivers in real time without page reloads.

### Stage 6: Clinician-Ready Digital Outcome & PDF Prescription
- Include a **"Generate Clinical Summary & Lifestyle Prescription"** button that opens a clean, formatted clinical report view and triggers a downloadable/printable PDF (`window.print()` with dedicated `@media print` stylesheet) summarizing:
  - Verified Clinical Vitals & 7-Day Smoothed Lifestyle Metrics
  - Current CVD Risk Score & Top TreeSHAP Risk Drivers
  - Target Counterfactual Lifestyle Prescription (e.g., *"Increase daily walking from 15 min to 40 min and sleep from 5.5 hrs to 7.5 hrs -> Projected Risk Reduction: -14.2%"*)
  - Standard Clinical Decision Support disclaimer for healthcare provider review.

---

## 5. UI/UX Design Standards
- **Aesthetic:** Clean, clinical-grade light mode (`#F8FAFC` slate background, crisp white cards with subtle borders, `#0F766E` deep medical teal primary accent, `#E11D48` coral for elevated risk alerts).
- **Dashboard Layout:**
  1. Top status bar showing active model metrics (ROC-AUC, Recall, sub-50ms XAI latency) and a **"Load Demo Patient"** quick-test button alongside the real multimodal uploaders.
  2. **Step 1 & 2 Panel:** Multimodal Lab Report Dropzone + Microphone Voice Recorder -> Side-by-Side Verification Gate.
  3. **Step 3 & 4 Panel:** Calibrated Risk Score Gauge + TreeSHAP Local Feature Waterfall Chart + 7-Day EMA Trend Chart.
  4. **Step 5 & 6 Panel:** Clinically Bounded Counterfactual Sandbox Sliders + Downloadable PDF Prescription Report.

---

## 6. Automated Verification Before Completion
Before finishing, execute and verify:
1. Run `python ml/inspect_and_train.py` and confirm `ml/artifacts/` contains the trained LightGBM model and schema.
2. Start FastAPI (`uvicorn backend.main:app --port 8000`) and verify `/docs`, `/api/predict`, and `/api/counterfactual` return HTTP `200` with `< 50 ms` XAI latency.
3. Start the React frontend (`npm run dev`), open it in the browser, test the multimodal verification flow, drag the counterfactual sliders, and confirm zero console or network errors.