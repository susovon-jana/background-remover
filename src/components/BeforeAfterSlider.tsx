import { useEffect, useRef, useState } from 'react'

interface BeforeAfterSliderProps {
  beforeSrc: string
  afterSrc: string
  className?: string
}

/**
 * Interactive before/after comparison slider.
 * Drag horizontally to reveal the subject (transparent cutout on a checkerboard)
 * over the original image.
 */
export function BeforeAfterSlider({ beforeSrc, afterSrc, className }: BeforeAfterSliderProps) {
  const [pos, setPos] = useState(50)
  const containerRef = useRef<HTMLDivElement>(null)
  const draggingRef = useRef(false)

  const updateFromClientX = (clientX: number) => {
    const el = containerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const pct = ((clientX - rect.left) / rect.width) * 100
    setPos(Math.max(0, Math.min(100, pct)))
  }

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!draggingRef.current) return
      updateFromClientX(e.clientX)
    }
    const onUp = () => (draggingRef.current = false)
    const onTouch = (e: TouchEvent) => {
      if (!draggingRef.current) return
      updateFromClientX(e.touches[0].clientX)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    window.addEventListener('touchmove', onTouch)
    window.addEventListener('touchend', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
      window.removeEventListener('touchmove', onTouch)
      window.removeEventListener('touchend', onUp)
    }
  }, [])

  return (
    <div
      ref={containerRef}
      className={`relative aspect-square w-full overflow-hidden rounded-2xl select-none ${
        className ?? ''
      }`}
      style={{ cursor: 'ew-resize' }}
      onMouseDown={(e) => {
        draggingRef.current = true
        updateFromClientX(e.clientX)
      }}
      onTouchStart={(e) => {
        draggingRef.current = true
        updateFromClientX(e.touches[0].clientX)
      }}
    >
      {/* Original (before) — bottom layer */}
      <img src={beforeSrc} alt="Original" className="absolute inset-0 h-full w-full object-contain" draggable={false} />

      {/* Cutout (after) — top layer, clipped to slider position */}
      <div
        className="absolute inset-0 overflow-hidden"
        style={{ width: `${pos}%` }}
      >
        <div className="checkerboard absolute inset-0 h-full w-full" />
        <img
          src={afterSrc}
          alt="Background removed"
          className="absolute inset-0 h-full w-full object-contain"
          style={{ width: `${(100 / pos) * 100}%`, maxWidth: 'none' }}
          draggable={false}
        />
      </div>

      {/* Divider */}
      <div className="absolute inset-y-0 z-10" style={{ left: `${pos}%`, transform: 'translateX(-50%)' }}>
        <div className="h-full w-0.5 bg-white/80 shadow-[0_0_8px_rgba(0,0,0,0.6)]" />
        <div className="absolute top-1/2 left-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/40 bg-white/15 backdrop-blur-md">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 6l-6 6 6 6M15 6l6 6-6 6" />
          </svg>
        </div>
      </div>

      {/* Labels */}
      <span className="absolute bottom-3 left-3 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white/85 backdrop-blur">
        Original
      </span>
      <span className="absolute bottom-3 right-3 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white/85 backdrop-blur">
        Cutout
      </span>

      <style>{`
        .checkerboard {
          background-image:
            linear-gradient(45deg, #1a1f33 25%, transparent 25%),
            linear-gradient(-45deg, #1a1f33 25%, transparent 25%),
            linear-gradient(45deg, transparent 75%, #1a1f33 75%),
            linear-gradient(-45deg, transparent 75%, #1a1f33 75%);
          background-size: 24px 24px;
          background-position: 0 0, 0 12px, 12px -12px, -12px 0px;
          background-color: #0d1220;
        }
      `}</style>
    </div>
  )
}
