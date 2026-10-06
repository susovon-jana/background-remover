import { Download, Loader2, RotateCcw } from 'lucide-react'
import { cn } from '@/lib/utils'

export type OutputFormat = 'png' | 'jpeg' | 'webp'

interface ExportControlsProps {
  format: OutputFormat
  onFormatChange: (f: OutputFormat) => void
  quality: number
  onQualityChange: (q: number) => void
  onDownload: () => void
  onReset: () => void
  busy: boolean
  disabled: boolean
  originalName: string
}

export function ExportControls({
  format,
  onFormatChange,
  quality,
  onQualityChange,
  onDownload,
  onReset,
  busy,
  disabled,
  originalName,
}: ExportControlsProps) {
  return (
    <div className="space-y-4">
      {/* Format */}
      <div>
        <label className="mb-2 block text-[11px] font-medium uppercase tracking-wider text-white/45">
          Output format
        </label>
        <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-white/5 p-1">
          {(['png', 'jpeg', 'webp'] as OutputFormat[]).map((f) => (
            <button
              key={f}
              onClick={() => onFormatChange(f)}
              className={cn(
                'rounded-lg px-2 py-1.5 text-xs font-semibold uppercase transition',
                format === f
                  ? 'bg-gradient-to-br from-brand-500/80 to-magenta-500/80 text-white'
                  : 'text-white/60 hover:text-white',
              )}
            >
              {f === 'jpeg' ? 'JPG' : f}
            </button>
          ))}
        </div>
      </div>

      {/* Quality (only for lossy formats) */}
      {format !== 'png' && (
        <div className="animate-fade-up">
          <div className="mb-2 flex items-center justify-between">
            <label className="text-[11px] font-medium uppercase tracking-wider text-white/45">
              Quality
            </label>
            <span className="text-xs font-semibold text-white">{Math.round(quality * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.4}
            max={1}
            step={0.05}
            value={quality}
            onChange={(e) => onQualityChange(Number(e.target.value))}
            className="w-full accent-brand-400"
          />
        </div>
      )}

      {format === 'png' && (
        <p className="text-[11px] leading-relaxed text-white/45">
          PNG preserves full transparency — perfect when you want the subject cutout
          with no background at all.
        </p>
      )}

      {/* Action buttons */}
      <div className="space-y-2 pt-2">
        <button
          onClick={onDownload}
          disabled={disabled || busy}
          className="btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold"
        >
          {busy ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              Processing…
            </>
          ) : (
            <>
              <Download size={18} />
              Download {originalName ? `(${format.toUpperCase()})` : ''}
            </>
          )}
        </button>

        <button
          onClick={onReset}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] py-2.5 text-xs font-medium text-white/65 transition hover:bg-white/5 hover:text-white"
        >
          <RotateCcw size={14} />
          Start over
        </button>
      </div>
    </div>
  )
}
