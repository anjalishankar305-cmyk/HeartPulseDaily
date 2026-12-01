import React from 'react'
import { Printer, X, HeartHandshake, Info } from 'lucide-react'

const FRIENDLY_LABELS = {
  age: 'Age',
  sex: 'Profile',
  systolic_bp: 'Upper Blood Pressure',
  diastolic_bp: 'Lower Blood Pressure',
  total_cholesterol: 'Cholesterol',
  fasting_glucose: 'Blood Sugar',
  bmi: 'BMI',
  sleep_hours: 'Sleep Duration',
  exercise_minutes: 'Daily Activity',
  dietary_sodium_score: 'Salt in Meals',
  stress_index: 'Stress Level',
  smoking: 'Smoking',
  alcohol: 'Alcohol Intake',
}

function buildHabitPlan({ emaBaseline, targets, counterfactual }) {
  const actions = []
  const baseSleep = Number(emaBaseline?.sleep_hours ?? 6.0)
  const targetSleep = Number(targets?.sleep_hours ?? baseSleep)
  if (Math.abs(targetSleep - baseSleep) >= 0.2) {
    actions.push(
      `${targetSleep > baseSleep ? 'aim for' : 'adjust'} ${targetSleep.toFixed(1)} hours of sleep per night (from ${baseSleep.toFixed(1)} hrs)`,
    )
  }

  const baseEx = Math.round(emaBaseline?.exercise_minutes ?? 15)
  const targetEx = Math.round(targets?.exercise_minutes ?? baseEx)
  if (Math.abs(targetEx - baseEx) >= 2) {
    actions.push(
      `${targetEx > baseEx ? 'build up to' : 'adjust'} ${targetEx} minutes of daily movement (from ${baseEx} min)`,
    )
  }

  const baseSod = Number(emaBaseline?.dietary_sodium_score ?? 4)
  const targetSod = Number(targets?.dietary_sodium_score ?? baseSod)
  if (Math.abs(targetSod - baseSod) >= 0.5) {
    actions.push(
      `${targetSod < baseSod ? 'trim' : 'adjust'} meal salt level to ${targetSod}/5 (from ${baseSod.toFixed(1)}/5)`,
    )
  }

  const baseStress = Number(emaBaseline?.stress_index ?? 7)
  const targetStress = Number(targets?.stress_index ?? baseStress)
  if (Math.abs(targetStress - baseStress) >= 0.5) {
    actions.push(
      `${targetStress < baseStress ? 'bring down' : 'manage'} daily stress to ${targetStress}/10 (from ${baseStress.toFixed(1)}/10)`,
    )
  }

  const delta = Number(counterfactual?.risk_delta_pct ?? 0)
  if (actions.length === 0) {
    return 'Keep following your current healthy daily routine and check in regularly!'
  }
  const joined = actions.length === 1 ? actions[0] : `${actions.slice(0, -1).join(', ')}, and ${actions[actions.length - 1]}`
  const outcomeText = delta < 0 ? `Estimated heart risk drop: ${delta.toFixed(1)}%.` : `Estimated risk change: ${delta > 0 ? '+' : ''}${delta.toFixed(1)}%.`
  return `Try to ${joined}. ${outcomeText}`
}

export default function ClinicalReportModal({
  open,
  onClose,
  userProfile,
  baselineVitals,
  emaBaseline,
  prediction,
  targets,
  counterfactual,
}) {
  if (!open) return null

  const habitPlan = buildHabitPlan({ emaBaseline, targets, counterfactual })
  const topDrivers = (prediction?.shap_contributions || []).slice(0, 6)
  const generatedAt = new Date().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  const familyItems = []
  if (userProfile?.family_heart_disease === 'parent_sibling') familyItems.push('Heart disease in parent/sibling')
  else if (userProfile?.family_heart_disease === 'extended') familyItems.push('Heart disease in extended family')
  if (userProfile?.family_hypertension) familyItems.push('High blood pressure')
  if (userProfile?.family_diabetes) familyItems.push('Diabetes')
  if (userProfile?.family_high_cholesterol) familyItems.push('High cholesterol')

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div
        id="clinical-print-sheet"
        className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <HeartHandshake className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Personal Heart Wellness Summary</h2>
              <p className="text-xs text-slate-500">
                {userProfile?.full_name ? `${userProfile.full_name} • ` : ''}Created on {generatedAt}
              </p>
            </div>
          </div>

          <div className="no-print flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-teal-700"
            >
              <Printer className="h-4 w-4" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-50"
              aria-label="Close summary"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Score Overview */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] font-semibold uppercase text-slate-500">Current Risk</p>
            <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
              {Number(prediction?.probability_pct ?? 0).toFixed(1)}%
            </p>
            <p className="text-xs font-medium text-slate-600">{prediction?.risk_tier} Risk</p>
          </div>
          <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-3">
            <p className="text-[11px] font-semibold uppercase text-teal-700">Goal Risk</p>
            <p className="mt-1 text-2xl font-bold text-teal-700 tabular-nums">
              {Number(counterfactual?.projected_probability_pct ?? prediction?.probability_pct ?? 0).toFixed(1)}%
            </p>
            <p className="text-xs font-medium text-teal-800">
              {counterfactual?.projected_risk_tier || prediction?.risk_tier} Risk
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] font-semibold uppercase text-slate-500">Expected Change</p>
            <p
              className={`mt-1 text-2xl font-bold tabular-nums ${
                (counterfactual?.risk_delta_pct ?? 0) < 0 ? 'text-emerald-700' : 'text-rose-600'
              }`}
            >
              {(counterfactual?.risk_delta_pct ?? 0) > 0 ? '+' : ''}
              {Number(counterfactual?.risk_delta_pct ?? 0).toFixed(1)}%
            </p>
            <p className="text-xs text-slate-500">With daily goal habits</p>
          </div>
        </div>

        {/* Health Numbers + Weekly Habits */}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-3.5">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              Your Health Numbers
            </h3>
            <dl className="grid grid-cols-2 gap-y-1.5 text-xs">
              <dt className="text-slate-500">Age</dt>
              <dd className="font-semibold text-slate-800 tabular-nums">{baselineVitals?.age} yrs</dd>
              <dt className="text-slate-500">Blood Pressure</dt>
              <dd className="font-semibold text-slate-800 tabular-nums">
                {baselineVitals?.systolic_bp}/{baselineVitals?.diastolic_bp} mmHg
              </dd>
              <dt className="text-slate-500">Cholesterol</dt>
              <dd className="font-semibold text-slate-800 tabular-nums">
                {baselineVitals?.total_cholesterol} mg/dL
              </dd>
              <dt className="text-slate-500">Blood Sugar</dt>
              <dd className="font-semibold text-slate-800 tabular-nums">
                {baselineVitals?.fasting_glucose} mg/dL
              </dd>
              <dt className="text-slate-500">BMI</dt>
              <dd className="font-semibold text-slate-800 tabular-nums">{baselineVitals?.bmi} kg/m²</dd>
            </dl>
          </div>

          <div className="rounded-xl border border-slate-200 p-3.5">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              Your 7-Day Habit Averages
            </h3>
            <dl className="grid grid-cols-2 gap-y-1.5 text-xs">
              <dt className="text-slate-500">Sleep</dt>
              <dd className="font-semibold text-slate-800 tabular-nums">
                {Number(emaBaseline?.sleep_hours ?? 0).toFixed(1)} hrs/night
              </dd>
              <dt className="text-slate-500">Movement</dt>
              <dd className="font-semibold text-slate-800 tabular-nums">
                {Number(emaBaseline?.exercise_minutes ?? 0).toFixed(0)} min/day
              </dd>
              <dt className="text-slate-500">Salt Level</dt>
              <dd className="font-semibold text-slate-800 tabular-nums">
                {Number(emaBaseline?.dietary_sodium_score ?? 0).toFixed(1)} / 5
              </dd>
              <dt className="text-slate-500">Stress Level</dt>
              <dd className="font-semibold text-slate-800 tabular-nums">
                {Number(emaBaseline?.stress_index ?? 0).toFixed(1)} / 10
              </dd>
            </dl>
          </div>
        </div>

        {/* Family & Genetic History */}
        <div className="mt-5 rounded-xl border border-violet-200 bg-violet-50/50 p-3.5">
          <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-violet-800">
            Family &amp; Genetic Background
          </h3>
          <p className="text-xs font-medium text-slate-700">
            {familyItems.length > 0 ? familyItems.join(' • ') : 'No specific family history reported.'}
          </p>
          {userProfile?.genetic_notes && (
            <p className="mt-1 text-xs text-slate-600">Notes: {userProfile.genetic_notes}</p>
          )}
        </div>

        {/* Top Factors */}
        <div className="mt-5 rounded-xl border border-slate-200 p-3.5">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            Top Things Affecting Your Heart
          </h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {topDrivers.map((d) => (
              <div
                key={d.feature}
                className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-xs"
              >
                <span className="font-semibold text-slate-700">{FRIENDLY_LABELS[d.feature] || d.label}</span>
                <span className={`font-semibold ${d.shap_value >= 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                  {d.shap_value >= 0 ? 'Adds Risk' : 'Protects Heart'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Action Plan */}
        <div className="mt-5 rounded-xl border border-teal-200 bg-teal-50/70 p-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-teal-800">
            Your Daily Habit Action Plan
          </h3>
          <p className="mt-1.5 text-sm font-semibold leading-relaxed text-slate-900">{habitPlan}</p>
        </div>

        {/* Friendly Disclaimer */}
        <div className="mt-5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-[11px] text-amber-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p>
            <strong>Helpful Note:</strong> This summary is for everyday heart wellness tracking and habit planning.
            Please share it with your doctor for personal medical advice or treatment decisions.
          </p>
        </div>
      </div>
    </div>
  )
}
