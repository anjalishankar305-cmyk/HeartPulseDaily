import React, { useState } from 'react'
import { ArrowRight, Dna, HeartPulse, Loader2, Lock, Mail, ShieldCheck, Sparkles, User } from 'lucide-react'
import { apiUrl } from '../api'

export default function AuthPage({ onAuthenticated, themeBgClass = 'bg-theme-aurora' }) {
  const [mode, setMode] = useState('login') // 'login' | 'register'
  const [step, setStep] = useState(1) // for register: 1 = Account & Basics, 2 = Genetic & Health History
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  // Login fields
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')

  // Register + Onboarding fields
  const [reg, setReg] = useState({
    full_name: '',
    email: '',
    password: '',
    age: 35,
    gender: '', // Asked once during onboarding!
    bmi: 24.5,
    smoking: 0,
    alcohol: 1,
    family_heart_disease: 'none',
    family_hypertension: false,
    family_diabetes: false,
    family_high_cholesterol: false,
    genetic_notes: '',
    systolic_bp: 120,
    diastolic_bp: 78,
    total_cholesterol: 188,
    fasting_glucose: 92,
  })

  const handleLogin = async (e) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const res = await fetch(apiUrl('/api/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.detail || 'Could not sign in.')
      onAuthenticated(data)
    } catch (err) {
      setError(err.message || 'Sign in failed.')
    } finally {
      setLoading(false)
    }
  }

  const handleNextStep = (e) => {
    e.preventDefault()
    setError(null)
    if (reg.full_name.trim().length < 2) {
      setError('Please enter your name.')
      return
    }
    if (!reg.email.includes('@')) {
      setError('Please enter a valid email address.')
      return
    }
    if (reg.password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }
    if (!['M', 'F'].includes(reg.gender)) {
      setError('Please select Male or Female to set up your profile.')
      return
    }
    if (Number(reg.age) < 18 || Number(reg.age) > 100) {
      setError('Age must be between 18 and 100.')
      return
    }
    setStep(2)
  }

  const handleRegister = async (e) => {
    e.preventDefault()
    setError(null)
    if (Number(reg.diastolic_bp) >= Number(reg.systolic_bp)) {
      setError('Lower blood pressure must be less than upper blood pressure.')
      return
    }
    setLoading(true)
    try {
      const payload = {
        ...reg,
        age: Number(reg.age),
        bmi: Number(reg.bmi),
        smoking: Number(reg.smoking),
        alcohol: Number(reg.alcohol),
        systolic_bp: Number(reg.systolic_bp),
        diastolic_bp: Number(reg.diastolic_bp),
        total_cholesterol: Number(reg.total_cholesterol),
        fasting_glucose: Number(reg.fasting_glucose),
      }
      const res = await fetch(apiUrl('/api/auth/register'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(typeof data.detail === 'string' ? data.detail : 'Could not create account.')
      }
      onAuthenticated(data)
    } catch (err) {
      setError(err.message || 'Registration failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={`flex min-h-screen items-center justify-center px-4 py-8 ${themeBgClass}`}>
      <div className="w-full max-w-4xl overflow-hidden rounded-3xl border border-white/70 bg-white/90 shadow-2xl backdrop-blur-xl">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left Colorful Welcome Panel */}
          <div className="flex flex-col justify-between bg-gradient-to-br from-teal-600 via-emerald-600 to-cyan-600 p-7 text-white lg:col-span-5">
            <div>
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm">
                  <HeartPulse className="h-6 w-6" />
                </div>
                <div>
                  <h1 className="text-xl font-extrabold tracking-tight">HeartPulse Daily</h1>
                  <p className="text-xs text-teal-100">Personal Heart Wellness Companion</p>
                </div>
              </div>

              <h2 className="mt-8 text-2xl font-extrabold leading-snug">
                Build healthier heart habits in 30 seconds a day.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-teal-50">
                Sign in or set up your personal profile once — including your gender and family health history — so your daily check-ins stay effortless and tailored to you.
              </p>

              <div className="mt-6 space-y-2.5 text-xs">
                <div className="flex items-center gap-2.5 rounded-xl bg-white/15 px-3.5 py-2.5 backdrop-blur-sm">
                  <Sparkles className="h-4 w-4 shrink-0 text-amber-200" />
                  <span>Voice &amp; photo check-ins that auto-fill your numbers</span>
                </div>
                <div className="flex items-center gap-2.5 rounded-xl bg-white/15 px-3.5 py-2.5 backdrop-blur-sm">
                  <Dna className="h-4 w-4 shrink-0 text-cyan-200" />
                  <span>One-time genetic &amp; family history setup — never asked twice</span>
                </div>
              </div>
            </div>

            <div className="mt-8 flex items-start gap-2.5 rounded-2xl bg-white/15 p-3.5 text-xs backdrop-blur-sm">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-200" />
              <div>
                <p className="font-bold text-white">Private &amp; Personal</p>
                <p className="mt-0.5 text-teal-100">
                  Your check-ins, lab readings, and habit trends are saved securely to your personal account.
                </p>
              </div>
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="p-6 sm:p-8 lg:col-span-7">
            {/* Mode Switcher */}
            <div className="mb-6 flex rounded-2xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login')
                  setError(null)
                }}
                className={`flex-1 rounded-xl py-2 text-xs font-bold transition ${mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                  }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register')
                  setStep(1)
                  setError(null)
                }}
                className={`flex-1 rounded-xl py-2 text-xs font-bold transition ${mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                  }`}
              >
                Create Account
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            {/* LOGIN FORM */}
            {mode === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">Welcome back!</h3>
                  <p className="text-xs text-slate-500">Sign in to continue your daily streak.</p>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Email Address</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-200"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-200"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 py-2.5 text-sm font-bold text-white shadow-md transition hover:from-teal-700 hover:to-emerald-700 disabled:opacity-60"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Sign In'}
                </button>

                <p className="text-center text-xs text-slate-500">
                  New here?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register')
                      setStep(1)
                      setError(null)
                    }}
                    className="font-bold text-teal-700 hover:underline"
                  >
                    Create your account
                  </button>
                </p>
              </form>
            )}

            {/* REGISTER + ONE-TIME PROFILE & GENETIC HISTORY */}
            {mode === 'register' && step === 1 && (
              <form onSubmit={handleNextStep} className="space-y-3.5">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">Create Your Wellness Account</h3>
                  <p className="text-xs text-slate-500">
                    Tell us a few basics once so we never have to ask again during your daily check-ins.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Full Name</label>
                    <div className="relative">
                      <User className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        type="text"
                        required
                        value={reg.full_name}
                        onChange={(e) => setReg({ ...reg, full_name: e.target.value })}
                        placeholder="e.g., Priya Sharma"
                        className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-200"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Email</label>
                    <input
                      type="email"
                      required
                      value={reg.email}
                      onChange={(e) => setReg({ ...reg, email: e.target.value })}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-200"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Password (min 6 chars)</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={reg.password}
                      onChange={(e) => setReg({ ...reg, password: e.target.value })}
                      placeholder="Create a password"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-200"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Age (years)</label>
                    <input
                      type="number"
                      min="18"
                      max="100"
                      required
                      value={reg.age}
                      onChange={(e) => setReg({ ...reg, age: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-200"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Gender <span className="font-normal text-slate-400">(asked once)</span>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { val: 'M', label: 'Male' },
                        { val: 'F', label: 'Female' },
                      ].map((g) => (
                        <button
                          key={g.val}
                          type="button"
                          onClick={() => setReg({ ...reg, gender: g.val })}
                          className={`rounded-xl border py-2 text-xs font-bold transition ${reg.gender === g.val
                              ? 'border-teal-600 bg-teal-50 text-teal-800 shadow-sm'
                              : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                            }`}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-cyan-600 py-2.5 text-sm font-bold text-white shadow-md transition hover:from-teal-700 hover:to-cyan-700"
                >
                  Next: Family &amp; Genetic History
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            )}

            {mode === 'register' && step === 2 && (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">Family &amp; Genetic Background</h3>
                  <p className="text-xs text-slate-500">
                    Share any family history so your wellness summary gives the fullest picture.
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    🧬 Family History of Heart Disease
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { val: 'none', label: 'None' },
                      { val: 'parent_sibling', label: 'Parent / Sibling' },
                      { val: 'extended', label: 'Grandparent / Aunt / Uncle' },
                    ].map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() => setReg({ ...reg, family_heart_disease: opt.val })}
                        className={`rounded-xl border px-2 py-2 text-[11px] font-bold transition ${reg.family_heart_disease === opt.val
                            ? 'border-teal-600 bg-teal-50 text-teal-800 shadow-sm'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                          }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Other Conditions in Your Family
                  </span>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {[
                      { key: 'family_hypertension', label: 'High Blood Pressure' },
                      { key: 'family_diabetes', label: 'Diabetes' },
                      { key: 'family_high_cholesterol', label: 'High Cholesterol' },
                    ].map((item) => (
                      <label
                        key={item.key}
                        className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${reg[item.key]
                            ? 'border-teal-500 bg-teal-50 text-teal-900'
                            : 'border-slate-200 bg-white text-slate-600'
                          }`}
                      >
                        <input
                          type="checkbox"
                          checked={reg[item.key]}
                          onChange={(e) => setReg({ ...reg, [item.key]: e.target.checked })}
                          className="h-3.5 w-3.5 accent-teal-600"
                        />
                        {item.label}
                      </label>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">BMI (approx)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="10"
                      max="70"
                      value={reg.bmi}
                      onChange={(e) => setReg({ ...reg, bmi: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">Smoking</label>
                    <select
                      value={String(reg.smoking)}
                      onChange={(e) => setReg({ ...reg, smoking: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                    >
                      <option value="0">Non-Smoker</option>
                      <option value="1">Smoker</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">Alcohol/mo</label>
                    <input
                      type="number"
                      min="0"
                      max="30"
                      value={reg.alcohol}
                      onChange={(e) => setReg({ ...reg, alcohol: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Additional Genetic or Health Notes (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={400}
                    value={reg.genetic_notes}
                    onChange={(e) => setReg({ ...reg, genetic_notes: e.target.value })}
                    placeholder="e.g., Mother has high blood pressure, known cholesterol trait..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-200"
                  />
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 py-2.5 text-sm font-bold text-white shadow-md transition hover:from-teal-700 hover:to-emerald-700 disabled:opacity-60"
                  >
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Finish & Enter Dashboard'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
