import React from 'react'
import { Dna, Heart, ShieldCheck, ShieldAlert, Sun } from 'lucide-react'

const TIER_STYLES = {
  Low: {
    color: '#0D9488',
    bgGlow: 'from-emerald-50 to-teal-50',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    headline: 'Looking Great!',
    note: 'Your heart risk is in the low zone. Keep up your awesome daily routine!',
    icon: ShieldCheck,
  },
  Moderate: {
    color: '#F59E0B',
    bgGlow: 'from-amber-50 to-orange-50',
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
    headline: 'Room to Improve',
    note: 'Small daily tweaks to sleep, movement, or salt can make a big difference.',
    icon: Sun,
  },
  High: {
    color: '#E11D48',
    bgGlow: 'from-rose-50 to-orange-50',
    badge: 'bg-rose-100 text-rose-800 border-rose-200',
    headline: 'Needs Attention',
    note: 'Your score is elevated — try the habit simulator below and share your plan with a doctor.',
    icon: ShieldAlert,
  },
}

export default function RiskGaugeCard({ prediction, userProfile }) {
  if (!prediction) {
    return (
      <div className="flex h-full items-center justify-center rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-400">
        Save your daily check-in to see your heart risk score!
      </div>
    )
  }

  const pct = Math.max(0, Math.min(100, Number(prediction.probability_pct ?? 0)))
  const tier = prediction.risk_tier || 'Moderate'
  const style = TIER_STYLES[tier] || TIER_STYLES.Moderate
  const TierIcon = style.icon

  const radius = 78
  const circumference = Math.PI * radius
  const dashOffset = circumference * (1 - pct / 100)
  const used = prediction.features_used || {}

  const familyTags = []
  if (userProfile?.family_heart_disease === 'parent_sibling') familyTags.push('Heart history (immediate family)')
  else if (userProfile?.family_heart_disease === 'extended') familyTags.push('Heart history (extended family)')
  if (userProfile?.family_hypertension) familyTags.push('High BP in family')
  if (userProfile?.family_diabetes) familyTags.push('Diabetes in family')
  if (userProfile?.family_high_cholesterol) familyTags.push('High cholesterol in family')

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-white/95 p-5 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-pink-500 text-white shadow-sm">
            <Heart className="h-4 w-4 fill-current" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Your Heart Risk Score</h3>
            <p className="text-xs text-slate-500">Based on your checkup &amp; weekly habits</p>
          </div>
        </div>
      </div>

      {/* Semi-circle SVG Gauge */}
      <div className={`my-3 flex flex-col items-center rounded-2xl bg-gradient-to-b ${style.bgGlow} px-4 py-4`}>
        <svg viewBox="0 0 200 116" className="w-56 overflow-visible">
          <path
            d="M 22 100 A 78 78 0 0 1 178 100"
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="16"
            strokeLinecap="round"
          />
          <path
            d="M 22 100 A 78 78 0 0 1 178 100"
            fill="none"
            stroke={style.color}
            strokeWidth="16"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 0.55s ease, stroke 0.3s ease' }}
          />
          <text
            x="100"
            y="84"
            textAnchor="middle"
            className="fill-slate-900 text-3xl font-extrabold tabular-nums"
          >
            {pct.toFixed(1)}%
          </text>
          <text x="100" y="103" textAnchor="middle" className="fill-slate-500 text-[10px] font-semibold">
            {style.headline}
          </text>
        </svg>

        <div className={`mt-1 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${style.badge}`}>
          <TierIcon className="h-3.5 w-3.5" />
          {tier} Risk
        </div>
        <p className="mt-2 text-center text-xs text-slate-600">{style.note}</p>
      </div>

      {familyTags.length > 0 && (
        <div className="mb-3 flex items-start gap-2 rounded-xl border border-violet-200 bg-violet-50/70 px-3 py-2 text-[11px] text-violet-900">
          <Dna className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-600" />
          <div>
            <span className="font-bold">Family History Context:</span> {familyTags.join(' • ')}
          </div>
        </div>
      )}

      {/* Friendly Snapshot Pills */}
      <div className="grid grid-cols-3 gap-2 text-[11px]">
        <div className="rounded-xl bg-sky-50 px-2.5 py-2 text-center">
          <p className="font-medium text-sky-700">Blood Pressure</p>
          <p className="font-bold text-slate-900 tabular-nums">
            {Math.round(used.systolic_bp ?? 0)}/{Math.round(used.diastolic_bp ?? 0)}
          </p>
        </div>
        <div className="rounded-xl bg-indigo-50 px-2.5 py-2 text-center">
          <p className="font-medium text-indigo-700">Cholesterol</p>
          <p className="font-bold text-slate-900 tabular-nums">{Math.round(used.total_cholesterol ?? 0)}</p>
        </div>
        <div className="rounded-xl bg-purple-50 px-2.5 py-2 text-center">
          <p className="font-medium text-purple-700">Blood Sugar</p>
          <p className="font-bold text-slate-900 tabular-nums">{Math.round(used.fasting_glucose ?? 0)}</p>
        </div>
        <div className="rounded-xl bg-teal-50 px-2.5 py-2 text-center">
          <p className="font-medium text-teal-700">😴 Avg Sleep</p>
          <p className="font-bold text-slate-900 tabular-nums">{Number(used.sleep_hours ?? 0).toFixed(1)}h</p>
        </div>
        <div className="rounded-xl bg-emerald-50 px-2.5 py-2 text-center">
          <p className="font-medium text-emerald-700">🏃 Avg Active</p>
          <p className="font-bold text-slate-900 tabular-nums">{Math.round(used.exercise_minutes ?? 0)}m</p>
        </div>
        <div className="rounded-xl bg-amber-50 px-2.5 py-2 text-center">
          <p className="font-medium text-amber-700">🧘 Avg Stress</p>
          <p className="font-bold text-slate-900 tabular-nums">{Number(used.stress_index ?? 0).toFixed(1)}/10</p>
        </div>
      </div>
    </div>
  )
}
