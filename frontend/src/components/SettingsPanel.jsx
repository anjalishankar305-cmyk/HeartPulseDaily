import React from 'react'
import { Bell, Check, Dna, Download, LogOut, Palette, RotateCcw, Settings, Smartphone, Sparkles, Target, User } from 'lucide-react'

export const COLOR_THEMES = [
  {
    id: 'aurora',
    name: 'Ocean Aurora',
    desc: 'Cool mint, sky blue & lavender glow',
    swatch: 'from-teal-400 via-sky-400 to-violet-400',
    banner: 'from-teal-600 via-cyan-600 to-indigo-600',
    bgClass: 'bg-theme-aurora',
    dark: false,
  },
  {
    id: 'sunset',
    name: 'Sunset Glow',
    desc: 'Warm coral, golden peach & violet',
    swatch: 'from-rose-400 via-amber-400 to-fuchsia-400',
    banner: 'from-rose-500 via-orange-500 to-amber-500',
    bgClass: 'bg-theme-sunset',
    dark: false,
  },
  {
    id: 'berry',
    name: 'Berry & Mint',
    desc: 'Playful orchid pink, mint & cobalt',
    swatch: 'from-fuchsia-400 via-emerald-400 to-blue-400',
    banner: 'from-fuchsia-600 via-purple-600 to-teal-500',
    bgClass: 'bg-theme-berry',
    dark: false,
  },
  {
    id: 'midnight',
    name: 'Midnight Pulse',
    desc: 'Deep starry slate with neon accents',
    swatch: 'from-slate-800 via-teal-500 to-violet-600',
    banner: 'from-indigo-600 via-violet-600 to-teal-600',
    bgClass: 'bg-theme-midnight',
    dark: true,
  },
]

export default function SettingsPanel({
  settings,
  userProfile,
  onUpdateSettings,
  onResetSettings,
  onLogout,
  canInstallApp,
  isAppInstalled,
  onInstallApp,
}) {
  const familyList = []
  if (userProfile?.family_heart_disease === 'parent_sibling') familyList.push('Heart disease (parent/sibling)')
  else if (userProfile?.family_heart_disease === 'extended') familyList.push('Heart disease (extended family)')
  if (userProfile?.family_hypertension) familyList.push('High blood pressure')
  if (userProfile?.family_diabetes) familyList.push('Diabetes')
  if (userProfile?.family_high_cholesterol) familyList.push('High cholesterol')

  return (
    <div className="space-y-5">
      {/* Header card */}
      <div className="rounded-2xl border border-white/60 bg-white/90 p-5 shadow-sm backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white shadow-sm">
              <Settings className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Personalize Your Experience</h2>
              <p className="text-xs text-slate-500">
                Pick your favorite background colors, customize your daily goals, and manage your account
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onResetSettings}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Preferences
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </div>

      {/* Install Mobile App Card */}
      <div className="rounded-2xl border border-teal-200 bg-gradient-to-r from-teal-50/90 via-white to-cyan-50/90 p-5 shadow-sm backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white shadow-sm">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Use as a Mobile App</h3>
              <p className="text-xs text-slate-600">
                {isAppInstalled
                  ? 'HeartPulse Daily is installed on this device for full-screen check-ins!'
                  : 'Add HeartPulse Daily to your phone home screen for one-tap full-screen daily check-ins.'}
              </p>
            </div>
          </div>

          {canInstallApp && !isAppInstalled && (
            <button
              type="button"
              onClick={onInstallApp}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:from-teal-700 hover:to-emerald-700"
            >
              <Download className="h-3.5 w-3.5" />
              Install App Now
            </button>
          )}
        </div>
        {!canInstallApp && !isAppInstalled && (
          <p className="mt-2.5 rounded-xl border border-teal-100 bg-white/80 px-3 py-2 text-[11px] text-slate-600">
            <strong>Android Chrome:</strong> Tap the browser menu (⋮) → <em>Add to Home screen</em> / <em>Install app</em>.{' '}
            <strong>iPhone Safari:</strong> Tap <em>Share</em> → <em>Add to Home Screen</em>.
          </p>
        )}
      </div>

      {/* Cool Background Color Themes */}
      <div className="rounded-2xl border border-white/60 bg-white/90 p-5 shadow-sm backdrop-blur-md">
        <div className="mb-3 flex items-center gap-2">
          <Palette className="h-4 w-4 text-teal-600" />
          <h3 className="text-sm font-bold text-slate-900">Background Color Theme</h3>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {COLOR_THEMES.map((theme) => {
            const active = settings.themeId === theme.id
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => onUpdateSettings({ themeId: theme.id })}
                className={`group relative flex flex-col rounded-2xl border-2 p-3 text-left transition ${
                  active
                    ? 'border-teal-500 bg-teal-50/60 shadow-md'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm'
                }`}
              >
                <div className={`mb-2.5 h-16 w-full rounded-xl bg-gradient-to-r ${theme.swatch} shadow-inner`} />
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">{theme.name}</span>
                  {active && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-teal-600 text-white">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </div>
                <span className="mt-0.5 text-[11px] text-slate-500">{theme.desc}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Account, Genetic Summary & Daily Goals */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/60 bg-white/90 p-5 shadow-sm backdrop-blur-md">
          <div className="mb-3 flex items-center gap-2">
            <User className="h-4 w-4 text-sky-600" />
            <h3 className="text-sm font-bold text-slate-900">Account &amp; Check-In Style</h3>
          </div>

          <div className="space-y-4">
            {userProfile && (
              <div className="rounded-xl border border-violet-200/70 bg-violet-50/60 p-3 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-violet-900">
                  <Dna className="h-3.5 w-3.5 text-violet-600" />
                  Saved Account Profile ({userProfile.email})
                </div>
                <p className="mt-1 text-[11px] text-slate-700">
                  Family history: {familyList.length > 0 ? familyList.join(' • ') : 'None noted'}
                </p>
                {userProfile.genetic_notes && (
                  <p className="mt-0.5 text-[11px] text-slate-500">Notes: {userProfile.genetic_notes}</p>
                )}
              </div>
            )}

            <div>
              <label htmlFor="setting-name" className="mb-1 block text-xs font-semibold text-slate-700">
                Nickname / Greeting Name
              </label>
              <input
                id="setting-name"
                type="text"
                maxLength={32}
                value={settings.displayName}
                onChange={(e) => onUpdateSettings({ displayName: e.target.value })}
                placeholder={userProfile?.full_name || 'Friend'}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-200"
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div>
                <p className="text-xs font-bold text-slate-800">Quick Daily Mode</p>
                <p className="text-[11px] text-slate-500">
                  Focus on sleep, activity, salt &amp; stress first during daily check-ins
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.quickDailyMode}
                onChange={(e) => onUpdateSettings({ quickDailyMode: e.target.checked })}
                className="h-4 w-4 accent-teal-600"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div>
                <p className="text-xs font-bold text-slate-800">Daily Reminder Banner</p>
                <p className="text-[11px] text-slate-500">
                  Show a cheerful prompt until today&apos;s check-in is saved
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.showReminderBanner}
                onChange={(e) => onUpdateSettings({ showReminderBanner: e.target.checked })}
                className="h-4 w-4 accent-teal-600"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div>
                <p className="text-xs font-bold text-slate-800">Celebration Feedback</p>
                <p className="text-[11px] text-slate-500">
                  Show upbeat streak celebration banner after saving a check-in
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.celebrations}
                onChange={(e) => onUpdateSettings({ celebrations: e.target.checked })}
                className="h-4 w-4 accent-teal-600"
              />
            </label>
          </div>
        </div>

        {/* Personal Habit Targets */}
        <div className="rounded-2xl border border-white/60 bg-white/90 p-5 shadow-sm backdrop-blur-md">
          <div className="mb-3 flex items-center gap-2">
            <Target className="h-4 w-4 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900">Your Ideal Daily Targets</h3>
          </div>
          <p className="mb-4 text-xs text-slate-500">
            Customize your personal targets — used when you tap &quot;Try Healthy Goal&quot; in Habit Goals!
          </p>

          <div className="space-y-4">
            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="font-semibold text-slate-700">😴 Target Sleep</span>
                <span className="font-bold text-indigo-700 tabular-nums">{settings.goalSleep} hrs/night</span>
              </div>
              <input
                type="range"
                min="5"
                max="10"
                step="0.5"
                value={settings.goalSleep}
                onChange={(e) => onUpdateSettings({ goalSleep: parseFloat(e.target.value) })}
                className="wellness-slider w-full"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="font-semibold text-slate-700">🏃 Target Daily Movement</span>
                <span className="font-bold text-emerald-700 tabular-nums">{settings.goalExercise} min/day</span>
              </div>
              <input
                type="range"
                min="10"
                max="90"
                step="5"
                value={settings.goalExercise}
                onChange={(e) => onUpdateSettings({ goalExercise: parseInt(e.target.value, 10) })}
                className="wellness-slider w-full"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="font-semibold text-slate-700">🧂 Target Salt Level</span>
                <span className="font-bold text-amber-700 tabular-nums">{settings.goalSodium} / 5</span>
              </div>
              <input
                type="range"
                min="1"
                max="5"
                step="1"
                value={settings.goalSodium}
                onChange={(e) => onUpdateSettings({ goalSodium: parseInt(e.target.value, 10) })}
                className="wellness-slider w-full"
              />
            </div>

            <div className="mt-4 flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50/70 p-3 text-xs text-teal-900">
              <Bell className="h-4 w-4 shrink-0 text-teal-600" />
              <span>Your preferences and health records stay saved across sessions.</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-2xl border border-teal-200/70 bg-gradient-to-r from-teal-50/90 to-sky-50/90 p-4 text-xs text-slate-700">
        <Sparkles className="h-4 w-4 shrink-0 text-teal-600" />
        All settings are saved automatically so your favorite theme and goals greet you every day!
      </div>
    </div>
  )
}
