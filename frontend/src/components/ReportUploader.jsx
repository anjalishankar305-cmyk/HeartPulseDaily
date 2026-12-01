import React, { useEffect, useRef, useState } from 'react'
import { FileText, Image as ImageIcon, Loader2, Upload, CheckCircle2, AlertCircle, X, FileCheck } from 'lucide-react'
import { apiUrl } from '../api'

async function compressImageFile(file, maxDim = 1280, quality = 0.85) {
  if (!file.type.startsWith('image/')) return file
  // Skip tiny images already under 180 KB
  if (file.size <= 180 * 1024) return file

  return new Promise((resolve) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      URL.revokeObjectURL(url)
      let { width, height } = img
      if (width <= maxDim && height <= maxDim && file.size <= 300 * 1024) {
        resolve(file)
        return
      }
      if (Math.max(width, height) > maxDim) {
        const scale = maxDim / Math.max(width, height)
        width = Math.max(1, Math.round(width * scale))
        height = Math.max(1, Math.round(height * scale))
      }
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        resolve(file)
        return
      }
      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(0, 0, width, height)
      ctx.drawImage(img, 0, 0, width, height)
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file)
            return
          }
          const baseName = file.name.replace(/\.[^.]+$/, '')
          resolve(new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' }))
        },
        'image/jpeg',
        quality,
      )
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      resolve(file)
    }
    img.src = url
  })
}

export default function ReportUploader({ onReportExtracted, reportPreview, setReportPreview }) {
  const fileInputRef = useRef(null)
  const [dragActive, setDragActive] = useState(false)
  const [loading, setLoading] = useState(false)
  const [elapsedSec, setElapsedSec] = useState(0)
  const [statusInfo, setStatusInfo] = useState(null)
  const [error, setError] = useState(null)
  const timerRef = useRef(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [])

  const handleFile = async (file) => {
    if (!file) return
    setError(null)
    setStatusInfo(null)
    setLoading(true)
    setElapsedSec(0)
    const startMs = performance.now()
    timerRef.current = setInterval(() => {
      setElapsedSec(((performance.now() - startMs) / 1000).toFixed(1))
    }, 200)

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
    const objectUrl = isPdf ? null : URL.createObjectURL(file)
    setReportPreview({
      name: file.name,
      sizeKb: Math.max(1, Math.round(file.size / 1024)),
      isPdf,
      url: objectUrl,
    })

    try {
      const uploadFile = isPdf ? file : await compressImageFile(file)
      const formData = new FormData()
      formData.append('file', uploadFile)
      const res = await fetch(apiUrl('/api/ingest/report'), {
        method: 'POST',
        body: formData,
      })
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}))
        throw new Error(errBody.detail || `Could not read file (${res.status})`)
      }
      const data = await res.json()
      const totalSec = ((performance.now() - startMs) / 1000).toFixed(1)
      const filledCount = Object.entries(data.extracted || {}).filter(
        ([k, v]) => k !== 'overall_confidence' && v !== null && v !== undefined,
      ).length
      setStatusInfo({
        ok: data.status === 'ok' && filledCount > 0,
        message:
          data.status === 'ok' && filledCount > 0
            ? `Read ${filledCount} health numbers in ${totalSec}s! Please review below.`
            : 'Report attached! Please double-check or type in any missing health numbers below.',
      })
      onReportExtracted(data)
    } catch (err) {
      setError(err.message || 'Could not upload your checkup file.')
    } finally {
      if (timerRef.current) clearInterval(timerRef.current)
      setLoading(false)
    }
  }

  const clearFile = () => {
    if (reportPreview?.url) {
      URL.revokeObjectURL(reportPreview.url)
    }
    setReportPreview(null)
    setStatusInfo(null)
    setError(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  return (
    <div className="rounded-2xl border border-sky-200/80 bg-white/95 p-5 shadow-sm transition hover:shadow-md">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-500 text-white shadow-sm">
            <FileCheck className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Scan a Lab or Checkup Report</h3>
            <p className="text-xs text-slate-500">Optional — drop a photo or PDF to auto-fill your numbers</p>
          </div>
        </div>
        {reportPreview && (
          <button
            type="button"
            onClick={clearFile}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            <X className="h-3.5 w-3.5" />
            Remove
          </button>
        )}
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragActive(true)
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragActive(false)
          if (e.dataTransfer.files?.[0]) handleFile(e.dataTransfer.files[0])
        }}
        onClick={() => fileInputRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-5 text-center transition ${
          dragActive
            ? 'border-sky-500 bg-sky-50'
            : 'border-sky-200 bg-gradient-to-br from-sky-50/60 to-indigo-50/40 hover:border-sky-400 hover:bg-sky-50'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,.pdf,image/*,application/pdf"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.[0]) handleFile(e.target.files[0])
          }}
        />
        {loading ? (
          <div className="flex flex-col items-center gap-2 py-2">
            <Loader2 className="h-7 w-7 animate-spin text-sky-600" />
            <p className="text-xs font-semibold text-sky-900 tabular-nums">
              Reading your checkup numbers... ({elapsedSec}s)
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1.5">
            <div className="rounded-full bg-white p-2.5 text-sky-600 shadow-sm">
              <Upload className="h-5 w-5" />
            </div>
            <p className="text-xs font-semibold text-slate-700">
              Drop your report photo or PDF here, or <span className="text-sky-600 underline">choose file</span>
            </p>
            <p className="text-[11px] text-slate-400">
              Supports JPG, PNG, WEBP &amp; PDF (auto-compressed for instant reading)
            </p>
          </div>
        )}
      </div>

      {reportPreview && (
        <div className="mt-3 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
          {reportPreview.isPdf ? (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
              <FileText className="h-5 w-5" />
            </div>
          ) : (
            <img
              src={reportPreview.url}
              alt="Report thumbnail"
              className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-cover"
            />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-slate-800">{reportPreview.name}</p>
            <p className="text-[11px] text-slate-500">{reportPreview.sizeKb} KB attached</p>
          </div>
          <ImageIcon className="h-4 w-4 shrink-0 text-slate-400" />
        </div>
      )}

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
