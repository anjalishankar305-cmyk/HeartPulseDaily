import React from 'react'
import { ArrowDownRight, ArrowUpRight, FileCheck2, Lock, RotateCcw, Sliders, Sparkles } from 'lucide-react'

const FRIENDLY_NAMES = {
  sleep_hours: '😴 Sleep Duration',
  exercise_minutes: '🏃 Daily Activity',
  dietary_sodium_score: '🧂 Salt in Meals',
  stress_index: '🧘 Stress Level',
  systolic_bp: 'Upper BP',
  age: 'Age',
}

export default function CounterfactualSandbox({
  baselineVitals,
  userProfile,
  emaBaseline,
  targets,
  onTargetChange,
  onResetTargets,
  onApplyHealthyPreset,
  counterfactual,
  loading,
  onOpenReport,
}) {
  const baselinePct = counterfactual?.baseline_probability_pct ?? 0
  const projectedPct = counterfactual?.projected_probability_pct ?? baselinePct
  const deltaPct = counterfactual?.risk_delta_pct ?? 0
  const improved = deltaPct < 0

  const topProjected = (counterfactual?.shap_contributions || []).filter((c) =>
    ['sleep_hours', 'exercise_minutes', 'dietary_sodium_score', 'stress_index', 'systolic_bp', 'age'].includes(
      c.feature,
    ),
  )

  const hasFamilyHistory =
    (userProfile?.family_heart_disease && userProfile.family_heart_disease !== 'none') ||
    userProfile?.family_hypertension ||
    userProfile?.family_diabetes ||
    userProfile?.family_high_cholesterol

  return (
    <div className="rounded-2xl border border-teal-200/80 bg-white/95 p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-cyan-600 text-white shadow-sm">
            <Sliders className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">What-If Habit Playground</h2>
            <p className="text-xs text-slate-500">
              Slide your daily goals below to see how healthier habits can lower your heart risk!
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onResetTargets}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={onApplyHealthyPreset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Try Healthy Goal
          </button>
          <button
            type="button"
            onClick={onOpenReport}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-cyan-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:from-teal-700 hover:to-cyan-700"
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            View &amp; Print My Action Plan
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Fixed Profile + Fun Habit Sliders */}
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Lock className="h-3.5 w-3.5 text-slate-400" />
              Fixed Account Background
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">
                <span className="text-slate-500">Age</span>
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-800 tabular-nums">
                  {baselineVitals?.age ?? 56} yrs
                  <Lock className="h-3 w-3 text-slate-400" />
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">
                <span className="text-slate-500">Family History</span>
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-800">
                  {hasFamilyHistory ? 'Recorded' : 'None noted'}
                  <Lock className="h-3 w-3 text-slate-400" />
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-teal-100 bg-gradient-to-br from-teal-50/40 via-white to-sky-50/40 p-4">
            {/* Sleep */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <label htmlFor="slider-sleep" className="font-bold text-slate-800">
                  😴 Sleep Goal <span className="font-normal text-slate-400">(4 – 10 hrs/night)</span>
                </label>
                <span className="tabular-nums rounded-full bg-indigo-50 px-2.5 py-0.5 font-bold text-indigo-700">
                  {Number(targets.sleep_hours).toFixed(1)} hrs{' '}
                  <span className="font-normal text-indigo-400">
                    (now {Number(emaBaseline?.sleep_hours ?? 6).toFixed(1)})
                  </span>
                </span>
              </div>
              <input
                id="slider-sleep"
                type="range"
                min="4.0"
                max="10.0"
                step="0.1"
                value={targets.sleep_hours}
                onChange={(e) => onTargetChange('sleep_hours', parseFloat(e.target.value))}
                className="wellness-slider w-full"
              />
            </div>

            {/* Exercise */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <label htmlFor="slider-exercise" className="font-bold text-slate-800">
                  🏃 Daily Movement <span className="font-normal text-slate-400">(0 – 90 min/day)</span>
                </label>
                <span className="tabular-nums rounded-full bg-emerald-50 px-2.5 py-0.5 font-bold text-emerald-700">
                  {Math.round(targets.exercise_minutes)} min{' '}
                  <span className="font-normal text-emerald-500">
                    (now {Math.round(emaBaseline?.exercise_minutes ?? 15)})
                  </span>
                </span>
              </div>
              <input
                id="slider-exercise"
                type="range"
                min="0"
                max="90"
                step="1"
                value={targets.exercise_minutes}
                onChange={(e) => onTargetChange('exercise_minutes', parseInt(e.target.value, 10))}
                className="wellness-slider w-full"
              />
            </div>

            {/* Sodium */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <label htmlFor="slider-sodium" className="font-bold text-slate-800">
                  🧂 Salt in Meals <span className="font-normal text-slate-400">(1 Light – 5 Salty)</span>
                </label>
                <span className="tabular-nums rounded-full bg-amber-50 px-2.5 py-0.5 font-bold text-amber-700">
                  {Math.round(targets.dietary_sodium_score)} / 5{' '}
                  <span className="font-normal text-amber-500">
                    (now {Number(emaBaseline?.dietary_sodium_score ?? 4).toFixed(1)})
                  </span>
                </span>
              </div>
              <input
                id="slider-sodium"
                type="range"
                min="1"
                max="5"
                step="1"
                value={targets.dietary_sodium_score}
                onChange={(e) => onTargetChange('dietary_sodium_score', parseInt(e.target.value, 10))}
                className="wellness-slider w-full"
              />
            </div>

            {/* Stress */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <label htmlFor="slider-stress" className="font-bold text-slate-800">
                  🧘 Daily Stress <span className="font-normal text-slate-400">(1 Calm – 10 High)</span>
                </label>
                <span className="tabular-nums rounded-full bg-pink-50 px-2.5 py-0.5 font-bold text-pink-700">
                  {Math.round(targets.stress_index)} / 10{' '}
                  <span className="font-normal text-pink-400">
                    (now {Number(emaBaseline?.stress_index ?? 7).toFixed(1)})
                  </span>
                </span>
              </div>
              <input
                id="slider-stress"
                type="range"
                min="1"
                max="10"
                step="1"
                value={targets.stress_index}
                onChange={(e) => onTargetChange('stress_index', parseInt(e.target.value, 10))}
                className="wellness-slider w-full"
              />
            </div>
          </div>
        </div>

        {/* Right: Before vs After */}
        <div className="flex flex-col justify-between space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 to-teal-50/40 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Your What-If Result
              </span>
              {loading && <span className="text-[11px] font-medium text-teal-600">Updating...</span>}
            </div>

            <div className="mt-3 grid grid-cols-3 items-center gap-2 text-center">
              <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                <p className="text-[11px] font-medium text-slate-500">Now</p>
                <p className="mt-0.5 text-xl font-extrabold text-slate-800 tabular-nums">
                  {baselinePct.toFixed(1)}%
                </p>
                <p className="text-[10px] font-semibold text-slate-500">
                  {counterfactual?.baseline_risk_tier || '—'}
                </p>
              </div>

              <div
                className={`rounded-xl border p-3 shadow-sm ${
                  improved
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : deltaPct > 0
                      ? 'border-rose-200 bg-rose-50 text-rose-700'
                      : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                <p className="text-[11px] font-semibold">Change</p>
                <p className="mt-0.5 inline-flex items-center justify-center gap-0.5 text-xl font-extrabold tabular-nums">
                  {deltaPct < 0 ? (
                    <ArrowDownRight className="h-4 w-4" />
                  ) : deltaPct > 0 ? (
                    <ArrowUpRight className="h-4 w-4" />
                  ) : null}
                  {deltaPct > 0 ? `+${deltaPct.toFixed(1)}%` : `${deltaPct.toFixed(1)}%`}
                </p>
                <p className="text-[10px] font-semibold">
                  {improved ? 'Risk Lowered!' : deltaPct > 0 ? 'Higher Risk' : 'Same'}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                <p className="text-[11px] font-medium text-slate-500">With Goals</p>
                <p
                  className={`mt-0.5 text-xl font-extrabold tabular-nums ${
                    projectedPct < 30
                      ? 'text-teal-700'
                      : projectedPct <= 60
                        ? 'text-amber-600'
                        : 'text-rose-600'
                  }`}
                >
                  {projectedPct.toFixed(1)}%
                </p>
                <p className="text-[10px] font-semibold text-slate-500">
                  {counterfactual?.projected_risk_tier || '—'}
                </p>
              </div>
            </div>
          </div>

          <div className="flex-1 rounded-2xl border border-slate-200 bg-white p-4">
            <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              How Your Goal Habits Help
            </h4>
            <div className="space-y-2">
              {topProjected.map((item) => {
                const isRiskUp = item.shap_value >= 0
                return (
                  <div key={item.feature} className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">
                      {FRIENDLY_NAMES[item.feature] || item.label}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400 tabular-nums">
                        {Number(item.value).toFixed(item.feature === 'sleep_hours' ? 1 : 0)}
                      </span>
                      <span
                        className={`w-24 rounded-full px-2 py-0.5 text-center text-[11px] font-semibold ${
                          isRiskUp ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {isRiskUp ? 'Adds Risk' : 'Helps Heart'}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
