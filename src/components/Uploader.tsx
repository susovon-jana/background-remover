import { useCallback, useRef, useState } from 'react'
import { UploadCloud, ImagePlus } from 'lucide-react'
import { cn } from '@/lib/utils'

interface UploaderProps {
  onFile: (file: File) => void
  disabled?: boolean
}

export function Uploader({ onFile, disabled }: UploaderProps) {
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
  )
}
