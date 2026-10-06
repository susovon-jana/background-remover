import { Loader2, Sparkles } from 'lucide-react'

interface ProgressViewProps {
  message: string
  percent: number
}

export function ProgressView({ message, percent }: ProgressViewProps) {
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
          {percent < 92
            ? 'First run downloads the AI model (~50MB). It is cached for next time.'
            : 'Running AI segmentation in your browser…'}
        </p>
      </div>

      <div className="h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-gradient-to-r from-brand-400 via-magenta-400 to-accent-400 transition-all duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}
