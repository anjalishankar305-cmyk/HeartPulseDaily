import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  Activity,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Download,
  Flame,
  Heart,
  HeartPulse,
  Loader2,
  LogOut,
  Palette,
  Settings,
  Sliders,
  Sparkles,
  Sun,
} from 'lucide-react'
import { apiUrl } from './api'
import AuthPage from './components/AuthPage'
import ReportUploader from './components/ReportUploader'
import VoiceLogger from './components/VoiceLogger'
import VerificationGate from './components/VerificationGate'
import RiskGaugeCard from './components/RiskGaugeCard'
import ShapWaterfallChart from './components/ShapWaterfallChart'
import EmaTrendChart from './components/EmaTrendChart'
import CounterfactualSandbox from './components/CounterfactualSandbox'
import ClinicalReportModal from './components/ClinicalReportModal'
import SettingsPanel, { COLOR_THEMES } from './components/SettingsPanel'

const clamp = (val, min, max) => Math.max(min, Math.min(max, val))
const TOKEN_KEY = 'heartpulse_token'

const DEFAULT_SETTINGS = {
  themeId: 'aurora',
  displayName: '',
  quickDailyMode: false,
  showReminderBanner: true,
  celebrations: true,
  goalSleep: 8.0,
  goalExercise: 45,
  goalSodium: 1,
}

const NAV_ITEMS = [
  { id: 'checkin', label: 'Daily Check-In', shortLabel: 'Check-In', icon: Sun, accent: 'from-teal-500 to-emerald-500' },
  { id: 'insights', label: 'Heart Score', shortLabel: 'Score', icon: Heart, accent: 'from-rose-500 to-pink-500' },
  { id: 'trends', label: '7-Day Rhythm', shortLabel: 'Rhythm', icon: CalendarDays, accent: 'from-indigo-500 to-sky-500' },
  { id: 'playground', label: 'Habit Goals', shortLabel: 'Goals', icon: Sliders, accent: 'from-cyan-500 to-teal-500' },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings, accent: 'from-violet-500 to-purple-500' },
]

export default function App() {
  const [authChecking, setAuthChecking] = useState(true)
  const [authToken, setAuthToken] = useState(() => {
    try {
      return localStorage.getItem(TOKEN_KEY) || ''
    } catch {
      return ''
    }
  })
  const [userProfile, setUserProfile] = useState(null)

  const [installPrompt, setInstallPrompt] = useState(null)
  const [isAppInstalled, setIsAppInstalled] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches,
  )

  const [activePage, setActivePage] = useState('checkin')
  const [settings, setSettings] = useState(() => {
    try {
      const raw = localStorage.getItem('heartpulse_settings')
      return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS
    } catch {
      return DEFAULT_SETTINGS
    }
  })

  const [patientId, setPatientId] = useState('')
  const [loggedDaysCount, setLoggedDaysCount] = useState(0)
  const [logs, setLogs] = useState([])

  const [form, setForm] = useState({
    age: 35,
    sex: 'M',
    systolic_bp: 120,
    diastolic_bp: 78,
    total_cholesterol: 188,
    fasting_glucose: 92,
    bmi: 24.5,
    smoking: 0,
    alcohol: 1,
    sleep_hours: 7.0,
    exercise_minutes: 20,
    dietary_sodium_score: 3,
    stress_index: 5,
    transcript: '',
  })

  const [reportPreview, setReportPreview] = useState(null)
  const [reportConfidence, setReportConfidence] = useState(null)
  const [voiceConfidence, setVoiceConfidence] = useState(null)
  const [missingReportFields, setMissingReportFields] = useState([])

  const [ema, setEma] = useState(null)
  const [prediction, setPrediction] = useState(null)
  const [approvedAt, setApprovedAt] = useState(null)
  const [submittingVerify, setSubmittingVerify] = useState(false)
  const [verifyError, setVerifyError] = useState(null)
  const [showCelebration, setShowCelebration] = useState(false)

  const [targets, setTargets] = useState({
    sleep_hours: 7.5,
    exercise_minutes: 40,
    dietary_sodium_score: 2,
    stress_index: 4,
  })
  const [counterfactual, setCounterfactual] = useState(null)
  const [cfLoading, setCfLoading] = useState(false)
  const [reportModalOpen, setReportModalOpen] = useState(false)

  const debounceRef = useRef(null)
  const activeTheme = COLOR_THEMES.find((t) => t.id === settings.themeId) || COLOR_THEMES[0]

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault()
      setInstallPrompt(e)
    }
    const onAppInstalled = () => {
      setIsAppInstalled(true)
      setInstallPrompt(null)
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onAppInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onAppInstalled)
    }
  }, [])

  const handleInstallApp = async () => {
    if (!installPrompt) return
    await installPrompt.prompt()
    const choice = await installPrompt.userChoice.catch(() => null)
    if (choice?.outcome === 'accepted') {
      setInstallPrompt(null)
    }
  }

  const updateSettings = (patch) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch }
      try {
        localStorage.setItem('heartpulse_settings', JSON.stringify(next))
      } catch {
        // ignore
      }
      return next
    })
  }

  const cycleTheme = () => {
    const idx = COLOR_THEMES.findIndex((t) => t.id === settings.themeId)
    const nextTheme = COLOR_THEMES[(idx + 1) % COLOR_THEMES.length]
    updateSettings({ themeId: nextTheme.id })
  }

  const runCounterfactual = useCallback(async (vitals, emaLatest, targetValues) => {
    if (!vitals || !emaLatest) return
    setCfLoading(true)
    try {
      const payload = {
        age: Number(vitals.age),
        sex: vitals.sex,
        systolic_bp: Number(vitals.systolic_bp),
        diastolic_bp: Number(vitals.diastolic_bp),
        total_cholesterol: Number(vitals.total_cholesterol),
        fasting_glucose: Number(vitals.fasting_glucose),
        bmi: Number(vitals.bmi ?? 27.4),
        smoking: Number(vitals.smoking ?? 0),
        alcohol: Number(vitals.alcohol ?? 2),
        baseline_sleep_hours: Number(emaLatest.sleep_hours ?? 6.0),
        baseline_exercise_minutes: Number(emaLatest.exercise_minutes ?? 15),
        baseline_dietary_sodium_score: Number(emaLatest.dietary_sodium_score ?? 3),
        baseline_stress_index: Number(emaLatest.stress_index ?? 5),
        target_sleep_hours: clamp(Number(targetValues.sleep_hours), 4.0, 10.0),
        target_exercise_minutes: clamp(Number(targetValues.exercise_minutes), 0, 90),
        target_dietary_sodium_score: clamp(Math.round(Number(targetValues.dietary_sodium_score)), 1, 5),
        target_stress_index: clamp(Math.round(Number(targetValues.stress_index)), 1, 10),
      }
      const res = await fetch(apiUrl('/api/counterfactual'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (res.ok) {
        const data = await res.json()
        setCounterfactual(data)
      }
    } catch (err) {
      console.error('Goal simulation error:', err)
    } finally {
      setCfLoading(false)
    }
  }, [])

  const applyAuthenticatedBundle = useCallback(
    (data) => {
      if (data.token) {
        setAuthToken(data.token)
        try {
          localStorage.setItem(TOKEN_KEY, data.token)
        } catch {
          // ignore
        }
      }
      const u = data.user || null
      setUserProfile(u)
      setPatientId(data.patient_id)
      setLogs(data.logs || [])
      setLoggedDaysCount(data.logs?.length || 0)
      setEma(data.ema)
      setPrediction(data.prediction)

      const latestLog = data.logs?.[data.logs.length - 1] || {}
      const b = data.baseline || {}
      const accountGender = u?.gender || b.sex || 'M'

      const nextForm = {
        age: b.age ?? u?.age ?? 35,
        sex: accountGender,
        systolic_bp: b.systolic_bp ?? 120,
        diastolic_bp: b.diastolic_bp ?? 78,
        total_cholesterol: b.total_cholesterol ?? 188,
        fasting_glucose: b.fasting_glucose ?? 92,
        bmi: b.bmi ?? 24.5,
        smoking: b.smoking ?? 0,
        alcohol: b.alcohol ?? 1,
        sleep_hours: latestLog.sleep_hours ?? 7.0,
        exercise_minutes: latestLog.exercise_minutes ?? 25,
        dietary_sodium_score: latestLog.dietary_sodium_score ?? 3,
        stress_index: latestLog.stress_index ?? 5,
        transcript: latestLog.transcript ?? '',
      }
      setForm(nextForm)
      setReportConfidence(null)
      setVoiceConfidence(null)
      setMissingReportFields([])
      setApprovedAt(null)
      setShowCelebration(false)
      setActivePage('checkin')

      const latestEma = data.ema?.latest_ema || {}
      const initialTargets = {
        sleep_hours: Number(clamp(Number(latestEma.sleep_hours ?? 7.0) + 1.0, 4.0, 10.0).toFixed(1)),
        exercise_minutes: Math.round(clamp(Number(latestEma.exercise_minutes ?? 20) + 20, 0, 90)),
        dietary_sodium_score: Math.round(clamp(Number(latestEma.dietary_sodium_score ?? 3) - 1, 1, 5)),
        stress_index: Math.round(clamp(Number(latestEma.stress_index ?? 5) - 2, 1, 10)),
      }
      setTargets(initialTargets)
      runCounterfactual(nextForm, latestEma, initialTargets)
    },
    [runCounterfactual],
  )

  useEffect(() => {
    let active = true
    const restoreSession = async () => {
      if (!authToken) {
        if (active) setAuthChecking(false)
        return
      }
      try {
        const res = await fetch(apiUrl('/api/auth/me'), {
          headers: { Authorization: `Bearer ${authToken}` },
        })
        if (!res.ok) throw new Error('Unauthorized')
        const data = await res.json()
        if (active) applyAuthenticatedBundle(data)
      } catch {
        if (active) {
          setAuthToken('')
          setUserProfile(null)
          try {
            localStorage.removeItem(TOKEN_KEY)
          } catch {
            // ignore
          }
        }
      } finally {
        if (active) setAuthChecking(false)
      }
    }
    restoreSession()
    return () => {
      active = false
    }
  }, [authToken, applyAuthenticatedBundle])

  const handleLogout = async () => {
    if (authToken) {
      fetch(apiUrl('/api/auth/logout'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      }).catch(() => {})
    }
    try {
      localStorage.removeItem(TOKEN_KEY)
    } catch {
      // ignore
    }
    setAuthToken('')
    setUserProfile(null)
    setReportPreview(null)
  }

  const handleReportExtracted = (data) => {
    const ext = data.extracted || {}
    setReportConfidence(ext.overall_confidence ?? 0.5)
    const missing = []
    const next = { ...form }

    for (const key of ['age', 'systolic_bp', 'diastolic_bp', 'total_cholesterol', 'fasting_glucose', 'bmi']) {
      if (ext[key] === null || ext[key] === undefined || ext[key] === '') {
        missing.push(key)
      } else {
        next[key] = ext[key]
      }
    }
    setMissingReportFields(missing)
    setForm(next)
    setApprovedAt(null)
  }

  const handleVoiceExtracted = (data) => {
    const ext = data.extracted || {}
    setVoiceConfidence(ext.confidence ?? 0.65)
    setForm((prev) => ({
      ...prev,
      sleep_hours: ext.sleep_hours ?? prev.sleep_hours,
      exercise_minutes: ext.exercise_minutes ?? prev.exercise_minutes,
      dietary_sodium_score: ext.dietary_sodium_score ?? prev.dietary_sodium_score,
      stress_index: ext.stress_index ?? prev.stress_index,
      transcript: ext.transcript ?? prev.transcript,
    }))
    setApprovedAt(null)
  }

  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    setApprovedAt(null)
  }

  const handleConfirmAndApprove = async () => {
    setVerifyError(null)
    setSubmittingVerify(true)
    try {
      const payload = {
        patient_id: patientId,
        age: Number(form.age),
        sex: userProfile?.gender || form.sex || 'M',
        systolic_bp: Number(form.systolic_bp),
        diastolic_bp: Number(form.diastolic_bp),
        total_cholesterol: Number(form.total_cholesterol),
        fasting_glucose: Number(form.fasting_glucose),
        bmi: Number(form.bmi),
        smoking: Number(form.smoking),
        alcohol: Number(form.alcohol),
        sleep_hours: Number(form.sleep_hours),
        exercise_minutes: Math.round(Number(form.exercise_minutes)),
        dietary_sodium_score: Math.round(Number(form.dietary_sodium_score)),
        stress_index: Math.round(Number(form.stress_index)),
        transcript: form.transcript || '',
      }

      const res = await fetch(apiUrl('/api/verify-and-log'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}))
        throw new Error(
          typeof errBody.detail === 'string'
            ? errBody.detail
            : JSON.stringify(errBody.detail || 'Could not save check-in'),
        )
      }
      const data = await res.json()
      setEma(data.ema)
      setPrediction(data.prediction)
      setLoggedDaysCount(data.ema?.series?.length || Math.max(1, loggedDaysCount))
      setApprovedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))
      if (settings.celebrations) {
        setShowCelebration(true)
      }

      fetch(apiUrl(`/api/history/${patientId}`))
        .then((r) => (r.ok ? r.json() : null))
        .then((hist) => {
          if (hist?.logs) {
            setLogs(hist.logs)
            setLoggedDaysCount(hist.logs.length)
          }
        })
        .catch(() => {})

      const latestEma = data.ema?.latest_ema
      runCounterfactual(payload, latestEma, targets)
    } catch (err) {
      setVerifyError(err.message || 'Could not save your check-in.')
    } finally {
      setSubmittingVerify(false)
    }
  }

  const scheduleCounterfactual = (nextTargets) => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      runCounterfactual(form, ema?.latest_ema, nextTargets)
    }, 150)
  }

  const handleTargetChange = (field, value) => {
    const nextTargets = { ...targets, [field]: value }
    setTargets(nextTargets)
    scheduleCounterfactual(nextTargets)
  }

  const handleResetTargets = () => {
    const latest = ema?.latest_ema || {}
    const resetValues = {
      sleep_hours: Number(clamp(Number(latest.sleep_hours ?? 7.0), 4.0, 10.0).toFixed(1)),
      exercise_minutes: Math.round(clamp(Number(latest.exercise_minutes ?? 25), 0, 90)),
      dietary_sodium_score: Math.round(clamp(Number(latest.dietary_sodium_score ?? 3), 1, 5)),
      stress_index: Math.round(clamp(Number(latest.stress_index ?? 5), 1, 10)),
    }
    setTargets(resetValues)
    runCounterfactual(form, latest, resetValues)
  }

  const handleApplyHealthyPreset = () => {
    const preset = {
      sleep_hours: Number(settings.goalSleep ?? 8.0),
      exercise_minutes: Number(settings.goalExercise ?? 45),
      dietary_sodium_score: Number(settings.goalSodium ?? 1),
      stress_index: 2,
    }
    setTargets(preset)
    runCounterfactual(form, ema?.latest_ema, preset)
  }

  if (authChecking) {
    return (
      <div className={`flex min-h-screen items-center justify-center ${activeTheme.bgClass}`}>
        <div className="flex items-center gap-2 rounded-2xl bg-white/90 px-5 py-3 text-sm font-bold text-slate-700 shadow-lg">
          <Loader2 className="h-5 w-5 animate-spin text-teal-600" />
          Loading HeartPulse Daily...
        </div>
      </div>
    )
  }

  if (!userProfile) {
    return <AuthPage onAuthenticated={applyAuthenticatedBundle} themeBgClass={activeTheme.bgClass} />
  }

  const displayName = settings.displayName?.trim() || userProfile.full_name || 'Friend'
  const riskPct = Number(prediction?.probability_pct ?? 0).toFixed(1)
  const riskTier = prediction?.risk_tier || 'Moderate'

  return (
    <div className={`min-h-screen transition-colors duration-500 ${activeTheme.bgClass}`}>
      {/* Top Bar */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md ${
          activeTheme.dark
            ? 'border-slate-800 bg-slate-900/80 text-white'
            : 'border-white/60 bg-white/75 text-slate-900'
        }`}
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 via-emerald-500 to-cyan-500 text-white shadow-md sm:h-10 sm:w-10">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold tracking-tight sm:text-lg">HeartPulse Daily</h1>
              <p className={`text-[11px] sm:text-xs ${activeTheme.dark ? 'text-slate-400' : 'text-slate-500'}`}>
                Hello, <span className="font-semibold">{displayName}</span>!
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {installPrompt && !isAppInstalled && (
              <button
                type="button"
                onClick={handleInstallApp}
                className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-teal-600 to-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:from-teal-700 hover:to-emerald-700"
              >
                <Download className="h-3.5 w-3.5" />
                Install App
              </button>
            )}

            <button
              type="button"
              onClick={() => setActivePage('insights')}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-bold shadow-sm transition sm:px-3 sm:text-xs ${
                activeTheme.dark
                  ? 'border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700'
                  : 'border-rose-200 bg-white/90 text-slate-800 hover:bg-rose-50'
              }`}
            >
              <Activity className="h-3.5 w-3.5 text-rose-500" />
              <span className="tabular-nums">{riskPct}%</span>
              <span className="hidden sm:inline">({riskTier})</span>
            </button>

            <span className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-gradient-to-r from-amber-50 to-orange-50 px-2.5 py-1.5 text-[11px] font-bold text-orange-700 shadow-sm sm:px-3 sm:text-xs">
              <Flame className="h-3.5 w-3.5 text-orange-500" />
              {loggedDaysCount}d
            </span>

            <button
              type="button"
              onClick={cycleTheme}
              title="Switch background color theme"
              className={`hidden items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold shadow-sm transition sm:inline-flex ${
                activeTheme.dark
                  ? 'border-slate-700 bg-slate-800 text-teal-300 hover:bg-slate-700'
                  : 'border-indigo-200 bg-white/90 text-indigo-700 hover:bg-indigo-50'
              }`}
            >
              <Palette className="h-3.5 w-3.5" />
              {activeTheme.name}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold shadow-sm transition ${
                activeTheme.dark
                  ? 'border-slate-700 bg-slate-800 text-rose-300 hover:bg-slate-700'
                  : 'border-rose-200 bg-white/90 text-rose-700 hover:bg-rose-50'
              }`}
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-5 sm:px-6 lg:flex-row lg:py-6">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block lg:w-60 lg:shrink-0">
          <nav
            aria-label="Desktop navigation"
            className={`sticky top-20 flex flex-col gap-2 rounded-2xl border p-2 shadow-sm backdrop-blur-md ${
              activeTheme.dark ? 'border-slate-800 bg-slate-900/75' : 'border-white/70 bg-white/80'
            }`}
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const isActive = activePage === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivePage(item.id)}
                  className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-bold transition ${
                    isActive
                      ? `bg-gradient-to-r ${item.accent} text-white shadow-md`
                      : activeTheme.dark
                        ? 'text-slate-300 hover:bg-slate-800'
                        : 'text-slate-700 hover:bg-slate-100/80'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              )
            })}

            <div
              className={`mt-2 rounded-xl border p-3 text-xs ${
                activeTheme.dark
                  ? 'border-slate-800 bg-slate-800/70 text-slate-300'
                  : 'border-teal-100 bg-gradient-to-br from-teal-50/80 to-cyan-50/80 text-slate-700'
              }`}
            >
              <p className="font-bold">Today&apos;s Quick Glance</p>
              <div className="mt-2 space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span>😴 Sleep</span>
                  <span className="font-bold tabular-nums">{Number(form.sleep_hours).toFixed(1)}h</span>
                </div>
                <div className="flex justify-between">
                  <span>🏃 Activity</span>
                  <span className="font-bold tabular-nums">{Math.round(form.exercise_minutes)}m</span>
                </div>
                <div className="flex justify-between">
                  <span>🧂 Salt</span>
                  <span className="font-bold tabular-nums">{form.dietary_sodium_score}/5</span>
                </div>
                <div className="flex justify-between">
                  <span>🧘 Stress</span>
                  <span className="font-bold tabular-nums">{form.stress_index}/10</span>
                </div>
              </div>
            </div>
          </nav>
        </aside>

        <main className="min-w-0 flex-1 space-y-5 pb-24 lg:pb-6">
          {activePage === 'checkin' && (
            <>
              {settings.showReminderBanner && !approvedAt && (
                <div className={`rounded-2xl bg-gradient-to-r ${activeTheme.banner} p-5 text-white shadow-md`}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-0.5 text-[11px] font-bold backdrop-blur-sm">
                        <Sparkles className="h-3 w-3" />
                        Daily Heart Check-In
                      </span>
                      <h2 className="mt-1.5 text-lg font-extrabold sm:text-xl">
                        Ready for your 30-second check-in, {displayName}?
                      </h2>
                      <p className="mt-0.5 text-xs text-white/90 sm:text-sm">
                        Speak or type how your day went, review your numbers below, and tap Save!
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActivePage('playground')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white/20 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/30"
                    >
                      Try Habit Goals
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {showCelebration && approvedAt && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 p-4 text-emerald-950 shadow-sm">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" />
                    <div>
                      <p className="text-sm font-extrabold">
                        Awesome job! Today&apos;s check-in is saved ({loggedDaysCount}-Day Streak 🔥)
                      </p>
                      <p className="text-xs text-emerald-800">
                        Your updated heart risk score is <strong className="tabular-nums">{riskPct}%</strong> ({riskTier} Risk).
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActivePage('insights')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
                  >
                    View Heart Score
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <VoiceLogger onVoiceExtracted={handleVoiceExtracted} />
                {!settings.quickDailyMode ? (
                  <ReportUploader
                    onReportExtracted={handleReportExtracted}
                    reportPreview={reportPreview}
                    setReportPreview={setReportPreview}
                  />
                ) : (
                  <div className="flex flex-col justify-between rounded-2xl border border-teal-200/80 bg-white/95 p-5 shadow-sm">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Quick Daily Mode Active</h3>
                      <p className="mt-1 text-xs text-slate-500">
                        Lab report scanning is tucked away so you can log your sleep, movement, salt, and stress in seconds!
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateSettings({ quickDailyMode: false })}
                      className="mt-4 inline-flex w-fit items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-bold text-teal-800 hover:bg-teal-100"
                    >
                      Show Lab Report Scanner
                    </button>
                  </div>
                )}
              </div>

              <VerificationGate
                form={form}
                onChangeField={handleFieldChange}
                reportPreview={reportPreview}
                reportConfidence={reportConfidence}
                voiceConfidence={voiceConfidence}
                missingReportFields={missingReportFields}
                onConfirm={handleConfirmAndApprove}
                submitting={submittingVerify}
                approvedAt={approvedAt}
                serverError={verifyError}
              />
            </>
          )}

          {activePage === 'insights' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  <RiskGaugeCard prediction={prediction} userProfile={userProfile} />
                </div>
                <div className="lg:col-span-7">
                  <ShapWaterfallChart prediction={prediction} />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/60 bg-white/90 p-4 shadow-sm backdrop-blur-md">
                <p className="text-xs font-semibold text-slate-700">
                  Curious how more sleep, walking, or less salt could improve this score?
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setActivePage('trends')}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    See 7-Day Rhythm
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePage('playground')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-cyan-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:from-teal-700 hover:to-cyan-700"
                  >
                    Open Habit Playground
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {activePage === 'trends' && <EmaTrendChart ema={ema} logs={logs} />}

          {activePage === 'playground' && (
            <CounterfactualSandbox
              baselineVitals={form}
              userProfile={userProfile}
              emaBaseline={ema?.latest_ema}
              targets={targets}
              onTargetChange={handleTargetChange}
              onResetTargets={handleResetTargets}
              onApplyHealthyPreset={handleApplyHealthyPreset}
              counterfactual={counterfactual}
              loading={cfLoading}
              onOpenReport={() => setReportModalOpen(true)}
            />
          )}

          {activePage === 'settings' && (
            <SettingsPanel
              settings={settings}
              userProfile={userProfile}
              onUpdateSettings={updateSettings}
              onResetSettings={() => {
                setSettings(DEFAULT_SETTINGS)
                try {
                  localStorage.removeItem('heartpulse_settings')
                } catch {
                  // ignore
                }
              }}
              onLogout={handleLogout}
              canInstallApp={Boolean(installPrompt)}
              isAppInstalled={isAppInstalled}
              onInstallApp={handleInstallApp}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className={`fixed inset-x-0 bottom-0 z-40 border-t px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-lg lg:hidden ${
          activeTheme.dark ? 'border-slate-800 bg-slate-900/95' : 'border-slate-200/80 bg-white/95'
        }`}
      >
        <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const isActive = activePage === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActivePage(item.id)
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition ${
                  isActive
                    ? `bg-gradient-to-r ${item.accent} text-white shadow-sm`
                    : activeTheme.dark
                      ? 'text-slate-400 hover:text-white'
                      : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.shortLabel}</span>
              </button>
            )
          })}
        </div>
      </nav>

      <ClinicalReportModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        userProfile={userProfile}
        baselineVitals={form}
        emaBaseline={ema?.latest_ema}
        prediction={prediction}
        targets={targets}
        counterfactual={counterfactual}
      />
    </div>
  )
}
