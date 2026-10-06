import { useCallback, useRef, useState } from 'react'
import { Loader2, UploadCloud, ImagePlus, CheckCircle2, Zap } from 'lucide-react'
import { cn } from '@/lib/utils'

type WarmupStatus = 'idle' | 'warming' | 'ready' | 'error'

interface UploaderProps {
  onFile: (file: File) => void
  disabled?: boolean
  warmupStatus?: WarmupStatus
}

export function Uploader({ onFile, disabled, warmupStatus = 'idle' }: UploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)

  const handleFiles = useCallback(
    (files: FileList | null) => {
      const file = files?.[0]
      if (!file) return
      if (!file.type.startsWith('image/')) return
      onFile(file)
    },
    [onFile],
  )

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault()
          if (!disabled) setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          if (!disabled) handleFiles(e.dataTransfer.files)
        }}
        onClick={() => !disabled && inputRef.current?.click()}
        className={cn(
          'group relative flex aspect-[4/3] cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed p-6 text-center transition',
          dragOver
            ? 'border-brand-400 bg-brand-500/10'
            : 'border-white/12 bg-white/[0.02] hover:border-brand-400/60 hover:bg-white/[0.04]',
          disabled && 'pointer-events-none opacity-60',
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />

        <div
          className={cn(
            'mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500/30 to-magenta-500/30 text-brand-300 transition group-hover:scale-110',
          )}
        >
          <UploadCloud size={28} strokeWidth={1.8} />
        </div>

        <p className="text-base font-semibold text-white">Drop an image here</p>
        <p className="mt-1 text-sm text-white/55">
          or <span className="text-brand-300 underline-offset-2 group-hover:underline">browse files</span>
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[11px] text-white/40">
          <span className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2 py-0.5">
            <ImagePlus size={11} /> PNG · JPG · WEBP
          </span>
          <span className="rounded-full bg-white/5 px-2 py-0.5">Max ~10MB</span>
          <span className="rounded-full bg-white/5 px-2 py-0.5">100% private</span>
        </div>
      </div>

      {/* Warmup / model status indicator */}
      <WarmupIndicator status={warmupStatus} />
    </div>
  )
}

function WarmupIndicator({ status }: { status: WarmupStatus }) {
  if (status === 'ready') {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-xs animate-fade-up">
        <CheckCircle2 size={14} className="text-emerald-400" />
        <span className="font-medium text-emerald-200">AI model ready</span>
        <span className="text-emerald-300/60">— drop an image to start</span>
      </div>
    )
  }
  if (status === 'warming') {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-brand-400/20 bg-brand-500/10 px-3 py-2 text-xs animate-fade-up">
        <Loader2 size={14} className="animate-spin text-brand-300" />
        <span className="font-medium text-brand-200">Pre-loading AI model…</span>
        <span className="text-brand-300/60">— running silently in background</span>
      </div>
    )
  }
  if (status === 'error') {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-amber-400/20 bg-amber-500/10 px-3 py-2 text-xs animate-fade-up">
        <Zap size={14} className="text-amber-400" />
        <span className="font-medium text-amber-200">Will download model on first image</span>
        <span className="text-amber-300/60">— one-time, then cached forever</span>
      </div>
    )
  }
  return null
}
