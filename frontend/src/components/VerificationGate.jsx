import React, { useMemo } from 'react'
import { AlertTriangle, CheckCircle2, FileText, Loader2, Sparkles, ClipboardCheck } from 'lucide-react'

function validateFields(form) {
  const errors = {}
  const num = (k) => Number(form[k])

  if (!Number.isFinite(num('age')) || num('age') < 18 || num('age') > 100) {
    errors.age = 'Please enter an age between 18 and 100'
  }
  if (!Number.isFinite(num('systolic_bp')) || num('systolic_bp') < 60 || num('systolic_bp') > 260) {
    errors.systolic_bp = 'Upper BP should be 60–260'
  }
  if (!Number.isFinite(num('diastolic_bp')) || num('diastolic_bp') < 40 || num('diastolic_bp') > 160) {
    errors.diastolic_bp = 'Lower BP should be 40–160'
  } else if (Number.isFinite(num('systolic_bp')) && num('diastolic_bp') >= num('systolic_bp')) {
    errors.diastolic_bp = 'Must be lower than upper BP'
  }
  if (!Number.isFinite(num('total_cholesterol')) || num('total_cholesterol') < 80 || num('total_cholesterol') > 500) {
    errors.total_cholesterol = 'Cholesterol should be 80–500'
  }
  if (!Number.isFinite(num('fasting_glucose')) || num('fasting_glucose') < 40 || num('fasting_glucose') > 500) {
    errors.fasting_glucose = 'Blood sugar should be 40–500'
  }
  if (!Number.isFinite(num('bmi')) || num('bmi') < 10 || num('bmi') > 70) {
    errors.bmi = 'BMI should be 10–70'
  }
  if (!Number.isFinite(num('sleep_hours')) || num('sleep_hours') < 0 || num('sleep_hours') > 24) {
    errors.sleep_hours = 'Sleep should be 0–24 hrs'
  }
  if (!Number.isFinite(num('exercise_minutes')) || num('exercise_minutes') < 0 || num('exercise_minutes') > 300) {
    errors.exercise_minutes = 'Activity should be 0–300 min'
  }
  if (!Number.isFinite(num('dietary_sodium_score')) || num('dietary_sodium_score') < 1 || num('dietary_sodium_score') > 5) {
    errors.dietary_sodium_score = 'Pick 1 to 5'
  }
  if (!Number.isFinite(num('stress_index')) || num('stress_index') < 1 || num('stress_index') > 10) {
    errors.stress_index = 'Pick 1 to 10'
  }
  return errors
}

function ReviewTag({ confidence, isMissing }) {
  if (isMissing) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
        <AlertTriangle className="h-2.5 w-2.5" />
        Check me
      </span>
    )
  }
  if (confidence !== null && confidence !== undefined && confidence < 0.8) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
        <AlertTriangle className="h-2.5 w-2.5" />
        Please check
      </span>
    )
  }
  return null
}

const SALT_CHOICES = [
  { val: 1, label: 'Very Low', emoji: '🥗' },
  { val: 2, label: 'Light', emoji: '🍲' },
  { val: 3, label: 'Moderate', emoji: '🥪' },
  { val: 4, label: 'Salty', emoji: '🍜' },
  { val: 5, label: 'Very Salty', emoji: '🍟' },
]

export default function VerificationGate({
  form,
  onChangeField,
  reportPreview,
  reportConfidence,
  voiceConfidence,
  missingReportFields,
  onConfirm,
  submitting,
  approvedAt,
  serverError,
}) {
  const errors = useMemo(() => validateFields(form), [form])
  const hasErrors = Object.keys(errors).length > 0

  const renderNumberField = ({
    name,
    label,
    unit,
    step = '1',
    min,
    max,
    confidence,
    isMissing = false,
    accent = 'border-slate-200 bg-slate-50/70',
  }) => {
    const lowConf = (confidence !== null && confidence !== undefined && confidence < 0.8) || isMissing
    const err = errors[name]
    return (
      <div
        key={name}
        className={`rounded-xl border p-2.5 transition ${
          err
            ? 'border-rose-300 bg-rose-50/60'
            : lowConf
              ? 'border-amber-300 bg-amber-50/60'
              : accent
        }`}
      >
        <div className="mb-1 flex items-center justify-between gap-1">
          <label htmlFor={`verify-${name}`} className="text-[11px] font-semibold text-slate-700">
            {label} <span className="font-normal text-slate-400">({unit})</span>
          </label>
          <ReviewTag confidence={confidence} isMissing={isMissing} />
        </div>
        <input
          id={`verify-${name}`}
          type="number"
          step={step}
          min={min}
          max={max}
          value={form[name] ?? ''}
          onChange={(e) => onChangeField(name, e.target.value)}
          className="tabular-nums w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-semibold text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-200"
        />
        {err && <p className="mt-1 text-[11px] font-medium text-rose-600">{err}</p>}
      </div>
    )
  }

  return (
    <div className="rounded-2xl border border-teal-200/80 bg-white/95 p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white shadow-sm">
            <ClipboardCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">Review &amp; Save Today&apos;s Numbers</h2>
              {approvedAt && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Saved for today ({approvedAt})
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Make sure your daily habits and checkup numbers look right, then tap save to update your wellness score!
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={hasErrors || submitting}
          onClick={onConfirm}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-md transition hover:from-teal-700 hover:to-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Updating your wellness score...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Save Today&apos;s Check-In
            </>
          )}
        </button>
      </div>

      {serverError && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {serverError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Today's Fun Daily Habits + Optional Attached Note/Preview */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-teal-200/80 bg-gradient-to-br from-teal-50/70 to-emerald-50/50 p-4">
            <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-teal-800">
              Today&apos;s Daily Habits
            </h4>

            <div className="grid grid-cols-2 gap-2.5">
              {renderNumberField({
                name: 'sleep_hours',
                label: '😴 Sleep',
                unit: 'hrs',
                step: '0.1',
                min: 0,
                max: 24,
                confidence: voiceConfidence,
                accent: 'border-indigo-200 bg-white',
              })}
              {renderNumberField({
                name: 'exercise_minutes',
                label: '🏃 Activity',
                unit: 'min',
                step: '1',
                min: 0,
                max: 300,
                confidence: voiceConfidence,
                accent: 'border-emerald-200 bg-white',
              })}
            </div>

            {/* Friendly Salt Selector */}
            <div className="mt-3 rounded-xl border border-amber-200/80 bg-white p-2.5">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-700">🧂 Salt in Today&apos;s Meals</span>
                <span className="text-[11px] font-bold text-amber-700">
                  {SALT_CHOICES.find((s) => s.val === Number(form.dietary_sodium_score))?.label || 'Moderate'} (
                  {form.dietary_sodium_score}/5)
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {SALT_CHOICES.map((opt) => {
                  const active = Number(form.dietary_sodium_score) === opt.val
                  return (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => onChangeField('dietary_sodium_score', opt.val)}
                      className={`flex flex-col items-center rounded-lg border py-1.5 text-[10px] font-semibold transition ${
                        active
                          ? 'border-amber-500 bg-amber-100 text-amber-900 shadow-sm'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-amber-50'
                      }`}
                    >
                      <span className="text-sm">{opt.emoji}</span>
                      <span>{opt.val}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Friendly Stress Picker */}
            <div className="mt-3 rounded-xl border border-rose-200/80 bg-white p-2.5">
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="verify-stress_index" className="text-[11px] font-semibold text-slate-700">
                  🧘 Daily Stress Level <span className="font-normal text-slate-400">(1 Calm – 10 High)</span>
                </label>
                <span className="tabular-nums rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                  {form.stress_index} / 10
                </span>
              </div>
              <input
                id="verify-stress_index"
                type="range"
                min="1"
                max="10"
                step="1"
                value={form.stress_index}
                onChange={(e) => onChangeField('stress_index', Number(e.target.value))}
                className="wellness-slider w-full"
              />
            </div>
          </div>

          {(reportPreview || form.transcript) && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3">
              {reportPreview?.url ? (
                <div className="mb-2 overflow-hidden rounded-lg border border-slate-200 bg-white">
                  <img src={reportPreview.url} alt="Lab report" className="max-h-36 w-full object-contain" />
                </div>
              ) : reportPreview?.isPdf ? (
                <div className="mb-2 flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white p-2.5">
                  <FileText className="h-6 w-6 text-rose-500" />
                  <div className="text-xs">
                    <p className="font-semibold text-slate-800">{reportPreview.name}</p>
                    <p className="text-[11px] text-slate-500">{reportPreview.sizeKb} KB attached</p>
                  </div>
                </div>
              ) : null}
              {form.transcript && (
                <div>
                  <p className="mb-1 text-[11px] font-semibold text-slate-500">Today&apos;s Note</p>
                  <p className="rounded-lg border border-slate-200 bg-white p-2 text-xs text-slate-700">
                    {form.transcript}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Health Numbers (No Gender prompt here — saved from account onboarding) */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Your Health &amp; Checkup Numbers
            </h4>
            <span className="text-[11px] text-slate-400">From your last checkup or uploaded report</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {renderNumberField({
              name: 'systolic_bp',
              label: 'Upper BP',
              unit: 'mmHg',
              min: 60,
              max: 260,
              confidence: reportConfidence,
              isMissing: missingReportFields?.includes('systolic_bp'),
            })}
            {renderNumberField({
              name: 'diastolic_bp',
              label: 'Lower BP',
              unit: 'mmHg',
              min: 40,
              max: 160,
              confidence: reportConfidence,
              isMissing: missingReportFields?.includes('diastolic_bp'),
            })}
            {renderNumberField({
              name: 'total_cholesterol',
              label: 'Cholesterol',
              unit: 'mg/dL',
              min: 80,
              max: 500,
              confidence: reportConfidence,
              isMissing: missingReportFields?.includes('total_cholesterol'),
            })}
            {renderNumberField({
              name: 'fasting_glucose',
              label: 'Blood Sugar',
              unit: 'mg/dL',
              min: 40,
              max: 500,
              confidence: reportConfidence,
              isMissing: missingReportFields?.includes('fasting_glucose'),
            })}
            {renderNumberField({
              name: 'bmi',
              label: 'BMI',
              unit: 'kg/m²',
              step: '0.1',
              min: 10,
              max: 70,
              confidence: reportConfidence,
              isMissing: missingReportFields?.includes('bmi'),
            })}
            {renderNumberField({
              name: 'age',
              label: 'Age',
              unit: 'yrs',
              min: 18,
              max: 100,
              confidence: reportConfidence,
              isMissing: missingReportFields?.includes('age'),
            })}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
              <label htmlFor="verify-smoking" className="mb-1 block text-[11px] font-semibold text-slate-700">
                Smoking
              </label>
              <select
                id="verify-smoking"
                value={String(form.smoking)}
                onChange={(e) => onChangeField('smoking', Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-semibold text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-200"
              >
                <option value="0">Non-Smoker</option>
                <option value="1">Smoker</option>
              </select>
            </div>
            {renderNumberField({
              name: 'alcohol',
              label: 'Alcohol',
              unit: 'drinks/mo',
              step: '1',
              min: 0,
              max: 30,
              confidence: null,
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
