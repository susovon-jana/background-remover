import { useRef } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export type BackgroundType = 'transparent' | 'color' | 'gradient' | 'image'

export interface BackgroundState {
  type: BackgroundType
  color: string
  gradient: { from: string; to: string; angle: number }
  imageSrc: string | null
}

const PRESET_COLORS = [
  '#ffffff', '#000000', '#f5f5f5', '#0f172a',
  '#ef4444', '#f97316', '#facc15', '#22c55e',
  '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899',
]

const PRESET_GRADIENTS: Array<{ name: string; from: string; to: string; angle: number }> = [
  { name: 'Sunset', from: '#fb7185', to: '#7c3aed', angle: 135 },
  { name: 'Aurora', from: '#06b6d4', to: '#6366f1', angle: 135 },
  { name: 'Peach', from: '#fde68a', to: '#fb923c', angle: 135 },
  { name: 'Mint', from: '#86efac', to: '#22d3ee', angle: 135 },
  { name: 'Berry', from: '#f0abfc', to: '#a855f7', angle: 135 },
  { name: 'Mono', from: '#1e293b', to: '#0f172a', angle: 135 },
]

interface BackgroundControlsProps {
  state: BackgroundState
  onChange: (next: BackgroundState) => void
}

export function BackgroundControls({ state, onChange }: BackgroundControlsProps) {
  const imageInputRef = useRef<HTMLInputElement>(null)

  const select = (partial: Partial<BackgroundState>) => onChange({ ...state, ...partial })

  return (
    <div className="space-y-5">
      {/* Mode pills */}
      <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-white/5 p-1">
        {(['transparent', 'color', 'gradient', 'image'] as BackgroundType[]).map((t) => (
          <button
            key={t}
            onClick={() => select({ type: t })}
            className={cn(
              'rounded-lg px-2 py-1.5 text-xs font-medium capitalize transition',
              state.type === t
                ? 'bg-gradient-to-br from-brand-500/80 to-magenta-500/80 text-white shadow'
                : 'text-white/60 hover:text-white',
            )}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Color */}
      {state.type === 'color' && (
        <div className="space-y-3 animate-fade-up">
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={state.color}
              onChange={(e) => select({ color: e.target.value })}
              className="h-10 w-14 cursor-pointer rounded-lg border border-white/10 bg-transparent"
            />
            <input
              type="text"
              value={state.color}
              onChange={(e) => select({ color: e.target.value })}
              className="flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 font-mono text-xs text-white outline-none focus:border-brand-400"
            />
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            {PRESET_COLORS.map((c) => (
              <button
                key={c}
                onClick={() => select({ color: c })}
                className={cn(
                  'aspect-square rounded-lg border transition hover:scale-110',
                  state.color.toLowerCase() === c.toLowerCase()
                    ? 'border-white ring-2 ring-brand-400'
                    : 'border-white/10',
                )}
                style={{ background: c }}
                aria-label={`Select ${c}`}
              />
            ))}
          </div>
        </div>
      )}

      {/* Gradient */}
      {state.type === 'gradient' && (
        <div className="space-y-3 animate-fade-up">
          <div className="grid grid-cols-3 gap-2">
            {PRESET_GRADIENTS.map((g) => (
              <button
                key={g.name}
                onClick={() => select({ gradient: g })}
                className={cn(
                  'group flex flex-col items-center gap-1 rounded-lg border p-1 transition',
                  state.gradient.from === g.from && state.gradient.to === g.to
                    ? 'border-white ring-2 ring-brand-400'
                    : 'border-white/10 hover:border-white/30',
                )}
              >
                <span
                  className="h-8 w-full rounded-md"
                  style={{ background: `linear-gradient(${g.angle}deg, ${g.from}, ${g.to})` }}
                />
                <span className="text-[10px] text-white/60">{g.name}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <label className="text-[10px] text-white/50">From</label>
            <input
              type="color"
              value={state.gradient.from}
              onChange={(e) => select({ gradient: { ...state.gradient, from: e.target.value } })}
              className="h-8 w-10 cursor-pointer rounded-md border border-white/10"
            />
            <label className="text-[10px] text-white/50">To</label>
            <input
              type="color"
              value={state.gradient.to}
              onChange={(e) => select({ gradient: { ...state.gradient, to: e.target.value } })}
              className="h-8 w-10 cursor-pointer rounded-md border border-white/10"
            />
            <input
              type="range"
              min={0}
              max={360}
              value={state.gradient.angle}
              onChange={(e) => select({ gradient: { ...state.gradient, angle: Number(e.target.value) } })}
              className="flex-1"
            />
          </div>
        </div>
      )}

      {/* Custom image */}
      {state.type === 'image' && (
        <div className="space-y-3 animate-fade-up">
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (!f) return
              const url = URL.createObjectURL(f)
              select({ imageSrc: url })
            }}
          />
          {state.imageSrc ? (
            <div className="relative">
              <img
                src={state.imageSrc}
                alt="Custom background"
                className="aspect-video w-full rounded-xl object-cover"
              />
              <button
                onClick={() => select({ imageSrc: null })}
                className="absolute right-2 top-2 rounded-full bg-black/60 p-1.5 text-white/80 backdrop-blur transition hover:bg-red-500/80 hover:text-white"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ) : (
            <button
              onClick={() => imageInputRef.current?.click()}
              className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-white/12 bg-white/[0.02] text-white/55 transition hover:border-brand-400/60 hover:text-white"
            >
              <Plus size={22} />
              <span className="text-xs">Upload custom background</span>
            </button>
          )}
        </div>
      )}

      {/* Transparent info */}
      {state.type === 'transparent' && (
        <div className="rounded-xl bg-white/5 p-3 text-xs text-white/55 animate-fade-up">
          Exported PNG will have a fully transparent background. Great for stickers,
          profile pics, product shots, and compositing in Photoshop / Canva.
        </div>
      )}
    </div>
  )
}
