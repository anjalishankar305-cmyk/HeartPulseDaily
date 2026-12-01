import React, { useEffect, useRef, useState } from 'react'
import { Mic, Square, Loader2, CheckCircle2, AlertCircle, Wand2 } from 'lucide-react'
import { apiUrl } from '../api'

const QUICK_DAYS = [
  {
    label: 'Busy & Stressed Day',
    emoji: '😓',
    classes: 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100',
    note: 'Slept 5.5 hours last night, walked 15 minutes at lunch, ate takeout ramen for dinner, feeling quite stressed from deadlines.',
  },
  {
    label: 'Active & Relaxed Day',
    emoji: '🌿',
    classes: 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100',
    note: 'Slept 7.5 hours, brisk 40 minute morning walk, home-cooked low-salt salmon and vegetables, feeling calm and focused.',
  },
]

export default function VoiceLogger({ onVoiceExtracted }) {
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [loading, setLoading] = useState(false)
  const [noteText, setNoteText] = useState('')
  const [liveSpoken, setLiveSpoken] = useState('')
  const [statusInfo, setStatusInfo] = useState(null)
  const [error, setError] = useState(null)

  const mediaRecorderRef = useRef(null)
  const recognitionRef = useRef(null)
  const liveTranscriptRef = useRef('')
  const chunksRef = useRef([])
  const timerRef = useRef(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop()
        } catch {
          // ignore
        }
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop()
      }
    }
  }, [])

  const startLiveSpeechRecognition = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRec) return
    try {
      const rec = new SpeechRec()
      rec.continuous = true
      rec.interimResults = true
      rec.lang = 'en-US'
      let finalText = ''
      rec.onresult = (event) => {
        let interim = ''
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0]?.transcript || ''
          if (event.results[i].isFinal) {
            finalText += piece + ' '
          } else {
            interim += piece
          }
        }
        const combined = (finalText + interim).trim()
        liveTranscriptRef.current = combined
        setLiveSpoken(combined)
        if (combined) setNoteText(combined)
      }
      rec.onerror = () => {
        // Audio blob upload handles transcription even if browser SpeechRecognition errors
      }
      rec.start()
      recognitionRef.current = rec
    } catch {
      // ignore if SpeechRecognition is unavailable
    }
  }

  const startRecording = async () => {
    setError(null)
    setStatusInfo(null)
    liveTranscriptRef.current = ''
    setLiveSpoken('')

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Microphone is not available here — you can type a quick sentence below instead!')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const preferredType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : ''
      const recorder = preferredType
        ? new MediaRecorder(stream, { mimeType: preferredType })
        : new MediaRecorder(stream)
      chunksRef.current = []

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data)
      }

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop())
        if (timerRef.current) clearInterval(timerRef.current)
        if (recognitionRef.current) {
          try {
            recognitionRef.current.stop()
          } catch {
            // ignore
          }
        }
        const mimeType = recorder.mimeType || 'audio/webm'
        const blob = new Blob(chunksRef.current, { type: mimeType })
        await uploadAudioBlob(blob, mimeType, liveTranscriptRef.current)
      }

      mediaRecorderRef.current = recorder
      recorder.start(250)
      startLiveSpeechRecognition()
      setRecording(true)
      setSeconds(0)
      timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000)
    } catch (err) {
      setError('Microphone permission was denied. Please allow mic access or type your day below!')
    }
  }

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop()
    }
    setRecording(false)
  }

  const uploadAudioBlob = async (blob, mimeType, liveTranscript) => {
    setLoading(true)
    setError(null)
    try {
      if (!blob || blob.size === 0) {
        if (liveTranscript.trim()) {
          await parseTextNote(liveTranscript)
          return
        }
        throw new Error('No audio was captured. Please speak for 1–2 seconds and try again.')
      }

      const formData = new FormData()
      const cleanMime = (mimeType || 'audio/webm').split(';')[0]
      const ext = cleanMime.includes('wav') ? 'wav' : cleanMime.includes('mp3') ? 'mp3' : 'webm'
      formData.append('file', blob, `daily_log.${ext}`)
      if (liveTranscript?.trim()) {
        formData.append('live_transcript', liveTranscript.trim())
      }

      const res = await fetch(apiUrl('/api/ingest/voice'), {
        method: 'POST',
        body: formData,
      })
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}))
        throw new Error(errBody.detail || `Could not process voice note (${res.status})`)
      }
      const data = await res.json()
      setStatusInfo({
        ok: data.status === 'ok',
        message: data.message || 'Got it! Your daily habits are filled in below.',
      })
      if (data.extracted?.transcript) {
        setNoteText(data.extracted.transcript)
      }
      onVoiceExtracted(data)
    } catch (err) {
      setError(err.message || 'Could not process voice recording.')
    } finally {
      setLoading(false)
    }
  }

  const parseTextNote = async (textOverride) => {
    const textToSend = (textOverride ?? noteText).trim()
    if (textToSend.length < 3) {
      setError('Tell us a little bit about your sleep, exercise, food, or mood today!')
      return
    }
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(apiUrl('/api/ingest/text'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note: textToSend }),
      })
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}))
        throw new Error(errBody.detail || `Could not read your note (${res.status})`)
      }
      const data = await res.json()
      setStatusInfo({
        ok: true,
        message: 'Awesome! We filled in your daily habits below — review and save when ready.',
      })
      onVoiceExtracted(data)
    } catch (err) {
      setError(err.message || 'Could not understand that note. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="rounded-2xl border border-violet-200/80 bg-white/95 p-5 shadow-sm transition hover:shadow-md">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-sm">
            <Mic className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Quick Daily Voice or Note Check-In</h3>
            <p className="text-xs text-slate-500">Just say or type how you slept, moved, ate &amp; felt today</p>
          </div>
        </div>

        {!recording ? (
          <button
            type="button"
            disabled={loading}
            onClick={startRecording}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:from-violet-700 hover:to-fuchsia-700 disabled:opacity-50"
          >
            <Mic className="h-3.5 w-3.5" />
            Speak Today&apos;s Log
          </button>
        ) : (
          <button
            type="button"
            onClick={stopRecording}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700"
          >
            <Square className="h-3 w-3 fill-current" />
            Stop &amp; Fill ({seconds}s)
          </button>
        )}
      </div>

      {recording && (
        <div className="mb-3 space-y-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 animate-ping rounded-full bg-rose-600" />
            <span>Listening... mention your sleep hours, exercise minutes, meals, and stress!</span>
          </div>
          {liveSpoken && <p className="italic text-rose-900">&ldquo;{liveSpoken}&rdquo;</p>}
        </div>
      )}

      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600">Or pick a quick example / type below:</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_DAYS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setNoteText(preset.note)
                  parseTextNote(preset.note)
                }}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${preset.classes}`}
              >
                <span>{preset.emoji}</span>
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <textarea
          rows={3}
          value={noteText}
          onChange={(e) => setNoteText(e.target.value)}
          placeholder='Example: "Slept 7 hours, went for a 25 minute walk, cooked a fresh low-salt dinner, feeling calm today!"'
          className="w-full rounded-xl border border-violet-200 bg-violet-50/30 p-3 text-xs text-slate-800 placeholder-slate-400 focus:border-violet-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-200"
        />

        <button
          type="button"
          disabled={loading || recording}
          onClick={() => parseTextNote()}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-2 text-xs font-semibold text-violet-800 transition hover:bg-violet-100 disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-700" />
              Listening &amp; filling in your daily habits...
            </>
          ) : (
            <>
              <Wand2 className="h-3.5 w-3.5 text-violet-700" />
              Auto-Fill Habits From My Note
            </>
          )}
        </button>
      </div>

      {statusInfo && (
        <div
          className={`mt-3 flex items-start gap-2 rounded-xl border p-3 text-xs ${
            statusInfo.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          {statusInfo.ok ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          )}
          <p className="font-medium">{statusInfo.message}</p>
        </div>
      )}

      {error && (
        <p className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </p>
      )}
    </div>
  )
}
