import React from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Scale } from 'lucide-react'

const FRIENDLY_LABELS = {
  age: 'Age',
  sex: 'Gender',
  systolic_bp: 'Upper Blood Pressure',
  diastolic_bp: 'Lower Blood Pressure',
  total_cholesterol: 'Cholesterol',
  fasting_glucose: 'Blood Sugar',
  bmi: 'Body Mass Index (BMI)',
  sleep_hours: 'Sleep Duration',
  exercise_minutes: 'Daily Activity',
  dietary_sodium_score: 'Salt in Meals',
  stress_index: 'Stress Level',
  smoking: 'Smoking',
  alcohol: 'Alcohol Intake',
}

function formatFriendlyValue(item) {
  if (item.feature === 'sex') return item.value >= 0.5 ? 'Male' : 'Female'
  if (item.feature === 'smoking') return item.value >= 0.5 ? 'Smoker' : 'Non-Smoker'
  return `${Number(item.value).toFixed(item.feature === 'sleep_hours' || item.feature === 'bmi' ? 1 : 0)} ${item.unit}`
}

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  const increases = d.shap_value >= 0
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg">
      <p className="font-bold text-slate-900">{d.friendlyLabel}</p>
      <p className="text-slate-500">Your number: {formatFriendlyValue(d)}</p>
      <p className={`mt-1 font-semibold ${increases ? 'text-rose-600' : 'text-teal-700'}`}>
        {increases ? '⬆ Putting extra pressure on your score' : '⬇ Helping protect your heart'}
      </p>
    </div>
  )
}

export default function ShapWaterfallChart({ prediction }) {
  const contributions = (prediction?.shap_contributions || []).slice(0, 9)

  const chartData = contributions.map((c) => ({
    ...c,
    friendlyLabel: FRIENDLY_LABELS[c.feature] || c.label,
    displayName: `${FRIENDLY_LABELS[c.feature] || c.label} (${
      c.feature === 'sex'
        ? c.value >= 0.5
          ? 'M'
          : 'F'
        : c.feature === 'smoking'
          ? c.value >= 0.5
            ? 'Yes'
            : 'No'
          : Number(c.value).toFixed(c.feature === 'sleep_hours' ? 1 : 0)
    })`,
  }))

  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white/95 p-5 shadow-sm">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-rose-500 text-white shadow-sm">
            <Scale className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">What&apos;s Shaping Your Score</h3>
            <p className="text-xs text-slate-500">
              See which habits &amp; numbers protect your heart vs. add pressure
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 text-rose-600">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
            Adds Risk
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-1 text-teal-700">
            <span className="h-2.5 w-2.5 rounded-full bg-teal-600" />
            Protects Heart
          </span>
        </div>
      </div>

      <div className="min-h-[300px] flex-1">
        {chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
              <XAxis
                type="number"
                tick={{ fontSize: 11, fill: '#64748B' }}
                tickFormatter={(v) => (v === 0 ? 'Neutral' : v > 0 ? 'Higher Risk →' : '← Lower Risk')}
              />
              <YAxis
                type="category"
                dataKey="displayName"
                width={175}
                tick={{ fontSize: 11, fill: '#334155', fontWeight: 500 }}
              />
              <ReferenceLine x={0} stroke="#64748B" strokeWidth={1.5} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="shap_value" radius={[6, 6, 6, 6]} barSize={19}>
                {chartData.map((entry, idx) => (
                  <Cell
                    key={`cell-${idx}`}
                    fill={entry.shap_value >= 0 ? '#F43F5E' : '#0D9488'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-slate-400">
            Save your daily check-in to view what&apos;s shaping your score.
          </div>
        )}
      </div>
    </div>
  )
}
