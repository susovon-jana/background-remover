import { Loader2, Sparkles, Zap } from 'lucide-react'
import type { Progress } from '@/lib/bg-remover'

interface ProgressViewProps {
  progress: Progress
}

function formatEta(seconds: number): string {
  if (!seconds || !isFinite(seconds)) return 'calculating…'
  if (seconds < 1) return 'less than a second'
  if (seconds < 60) return `~${Math.ceil(seconds)}s`
  const m = Math.floor(seconds / 60)
  const s = Math.ceil(seconds % 60)
  return `~${m}m ${s}s`
}

function formatSpeed(mbps: number): string {
  if (!mbps || !isFinite(mbps) || mbps <= 0) return '—'
  if (mbps >= 1) return `${mbps.toFixed(1)} MB/s`
  return `${(mbps * 1024).toFixed(0)} KB/s`
}

function formatBytes(b: number): string {
  if (!b) return '0 B'
  const k = 1024
  const units = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(b) / Math.log(k))
  return `${(b / Math.pow(k, i)).toFixed(i >= 2 ? 1 : 0)} ${units[i]}`
}

export function ProgressView({ progress }: ProgressViewProps) {
  const { message, percent, stage, loaded, total, speedMBps, etaSeconds } = progress
  const isDownloading = stage === 'loading-model' && (total ?? 0) > 0
  const isProcessing = stage === 'processing' || (stage === 'loading-model' && percent >= 88)

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-5 p-6 text-center">
      <div className="relative">
        <div className="absolute -inset-3 rounded-full bg-brand-500/30 blur-2xl" />
        <div className="relative flex h-20 w-20 items-center justify-center rounded-full border border-white/10 bg-gradient-to-br from-brand-500/40 to-magenta-500/40">
          {percent >= 90 ? (
            <Sparkles size={32} className="text-white animate-pulse" />
          ) : (
            <Loader2 size={28} className="animate-spin text-white" />
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <p className="text-sm font-semibold text-white">{message}</p>
        <p className="text-[11px] text-white/45">
          {isDownloading
            ? 'One-time download — cached for future visits on this browser'
            : isProcessing
              ? 'Running AI segmentation in your browser…'
              : 'Preparing AI model…'}
        </p>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-gradient-to-r from-brand-400 via-magenta-400 to-accent-400 transition-all duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>

      {/* Live stats during download */}
      {isDownloading && (
        <div className="grid w-full max-w-sm grid-cols-3 gap-2 text-center animate-fade-up">
          <Stat label="Downloaded" value={`${formatBytes(loaded ?? 0)} / ${formatBytes(total ?? 0)}`} />
          <Stat label="Speed" value={formatSpeed(speedMBps ?? 0)} />
          <Stat label="ETA" value={formatEta(etaSeconds ?? 0)} />
        </div>
      )}

      {/* "What's happening" explainer */}
      {isDownloading && (percent ?? 0) < 30 && (
        <div className="mt-2 max-w-sm rounded-xl border border-white/10 bg-white/[0.03] p-3 text-left text-[11px] leading-relaxed text-white/55 animate-fade-up">
          <div className="mb-1 flex items-center gap-1.5 font-semibold text-white/80">
            <Zap size={11} className="text-accent-400" />
            Why is there a download?
          </div>
          The AI model that powers the background removal (~44 MB) is fetched once
          from a free public CDN and cached by your browser. After this one-time
          download, future visits — and any other image you process — are instant.
          The model never leaves your device; image data is processed locally.
        </div>
      )}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-white/5 px-2 py-1.5">
      <div className="text-[9px] uppercase tracking-wider text-white/40">{label}</div>
      <div className="text-xs font-semibold text-white">{value}</div>
    </div>
  )
}
