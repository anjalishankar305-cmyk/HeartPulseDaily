import React, { useState } from 'react'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { CalendarDays, NotebookPen } from 'lucide-react'

const METRICS = [
  { key: 'sleep_hours', emaKey: 'sleep_hours_ema', label: '😴 Sleep', unit: 'hrs/night', domain: [3, 10], color: '#6366F1' },
  { key: 'exercise_minutes', emaKey: 'exercise_minutes_ema', label: '🏃 Activity', unit: 'min/day', domain: [0, 90], color: '#10B981' },
  { key: 'dietary_sodium_score', emaKey: 'dietary_sodium_score_ema', label: '🧂 Salt', unit: '1–5 level', domain: [1, 5], color: '#F59E0B' },
  { key: 'stress_index', emaKey: 'stress_index_ema', label: '🧘 Stress', unit: '1–10 level', domain: [1, 10], color: '#EC4899' },
]

export default function EmaTrendChart({ ema, logs = [] }) {
  const [activeMetric, setActiveMetric] = useState(METRICS[0].key)
  const metric = METRICS.find((m) => m.key === activeMetric) || METRICS[0]
  const series = (ema?.series || []).map((row) => ({
    ...row,
    shortDate: row.log_date ? row.log_date.slice(5) : '',
  }))
  const latest = ema?.latest_ema || {}
  const recentLogs = [...(logs || [])].reverse().slice(0, 7)

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-white/60 bg-white/95 p-5 shadow-sm backdrop-blur-md">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-teal-500 text-white shadow-sm">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Your 7-Day Habit Rhythm</h3>
              <p className="text-xs text-slate-500">
                Watch how your daily choices add up into a steady weekly trend
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {METRICS.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setActiveMetric(m.key)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  activeMetric === m.key
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="h-[260px] w-full">
          {series.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="shortDate" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis domain={metric.domain} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip
                  contentStyle={{
                    fontSize: '12px',
                    borderRadius: '12px',
                    borderColor: '#E2E8F0',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line
                  type="monotone"
                  dataKey={metric.key}
                  name={`Each Day (${metric.unit})`}
                  stroke="#94A3B8"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={{ r: 3.5, fill: '#64748B' }}
                />
                <Line
                  type="monotone"
                  dataKey={metric.emaKey}
                  name={`Weekly Smooth Trend (${metric.unit})`}
                  stroke={metric.color}
                  strokeWidth={3.5}
                  dot={{ r: 4.5, fill: metric.color }}
                  activeDot={{ r: 6.5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-slate-400">
              Log your daily habits to see your 7-day trend!
            </div>
          )}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-3 sm:grid-cols-4">
          <div className="rounded-xl bg-indigo-50/80 px-3 py-2 text-xs">
            <p className="text-[11px] font-medium text-indigo-700">😴 Weekly Avg Sleep</p>
            <p className="font-bold text-slate-900 tabular-nums">{Number(latest.sleep_hours ?? 0).toFixed(1)} hrs</p>
          </div>
          <div className="rounded-xl bg-emerald-50/80 px-3 py-2 text-xs">
            <p className="text-[11px] font-medium text-emerald-700">🏃 Weekly Avg Activity</p>
            <p className="font-bold text-slate-900 tabular-nums">{Number(latest.exercise_minutes ?? 0).toFixed(0)} min</p>
          </div>
          <div className="rounded-xl bg-amber-50/80 px-3 py-2 text-xs">
            <p className="text-[11px] font-medium text-amber-700">🧂 Weekly Avg Salt</p>
            <p className="font-bold text-slate-900 tabular-nums">{Number(latest.dietary_sodium_score ?? 0).toFixed(1)} / 5</p>
          </div>
          <div className="rounded-xl bg-pink-50/80 px-3 py-2 text-xs">
            <p className="text-[11px] font-medium text-pink-700">🧘 Weekly Avg Stress</p>
            <p className="font-bold text-slate-900 tabular-nums">{Number(latest.stress_index ?? 0).toFixed(1)} / 10</p>
          </div>
        </div>
      </div>

      {/* Recent Check-In Journal */}
      {recentLogs.length > 0 && (
        <div className="rounded-2xl border border-white/60 bg-white/95 p-5 shadow-sm backdrop-blur-md">
          <div className="mb-3 flex items-center gap-2">
            <NotebookPen className="h-4 w-4 text-teal-600" />
            <h3 className="text-sm font-bold text-slate-900">Your Recent Check-In Journal</h3>
          </div>
          <div className="space-y-2.5">
            {recentLogs.map((entry) => (
              <div
                key={entry.log_date}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <span className="font-bold text-slate-800">{entry.log_date}</span>
                  {entry.transcript && (
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">{entry.transcript}</p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                  <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-indigo-700">
                    😴 {Number(entry.sleep_hours).toFixed(1)}h
                  </span>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700">
                    🏃 {Math.round(entry.exercise_minutes)}m
                  </span>
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-700">
                    🧂 {Math.round(entry.dietary_sodium_score)}/5
                  </span>
                  <span className="rounded-full bg-pink-50 px-2 py-0.5 text-pink-700">
                    🧘 {Math.round(entry.stress_index)}/10
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
