import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Eraser,
  Heart,
  Image as ImageIcon,
  Lock,
  Sparkles,
  Wand2,
  Zap,
} from 'lucide-react'
import { Uploader } from '@/components/Uploader'
import { BeforeAfterSlider } from '@/components/BeforeAfterSlider'
import { BackgroundControls, type BackgroundState } from '@/components/BackgroundControls'
import { ExportControls, type OutputFormat } from '@/components/ExportControls'
import { ProgressView } from '@/components/ProgressView'
import {
  removeBackground,
  type Progress,
  type RemovalResult,
  warmup,
} from '@/lib/bg-remover'
import { canvasToBlob, downloadBlob, formatBytes } from '@/lib/utils'

function GithubIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 .5C5.73.5.5 5.74.5 12.04c0 5.1 3.29 9.42 7.86 10.95.58.11.79-.25.79-.56 0-.27-.01-1.17-.02-2.12-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.71.08-.71 1.16.08 1.77 1.2 1.77 1.2 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.7 0-1.26.45-2.29 1.19-3.1-.12-.3-.52-1.47.11-3.07 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.6.23 2.77.11 3.07.74.81 1.19 1.84 1.19 3.1 0 4.43-2.69 5.41-5.25 5.69.41.36.78 1.07.78 2.16 0 1.56-.01 2.81-.01 3.19 0 .31.21.68.8.56A11.53 11.53 0 0 0 23.5 12.04C23.5 5.74 18.27.5 12 .5Z" />
    </svg>
  )
}

type Phase = 'upload' | 'processing' | 'preview'
type WarmupStatus = 'idle' | 'warming' | 'ready' | 'error'

export default function App() {
  const [phase, setPhase] = useState<Phase>('upload')
  const [progress, setProgress] = useState<Progress>({
    stage: 'idle',
    message: '',
    percent: 0,
  })
  const [originalUrl, setOriginalUrl] = useState<string | null>(null)
  const [cutUrl, setCutUrl] = useState<string | null>(null)
  const [result, setResult] = useState<RemovalResult | null>(null)
  const [originalFile, setOriginalFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [warmupStatus, setWarmupStatus] = useState<WarmupStatus>('idle')

  const [bg, setBg] = useState<BackgroundState>({
    type: 'transparent',
    color: '#ffffff',
    gradient: { from: '#fb7185', to: '#7c3aed', angle: 135 },
    imageSrc: null,
  })
  const [format, setFormat] = useState<OutputFormat>('png')
  const [quality, setQuality] = useState(0.92)

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null)

  // Aggressively pre-warm the model the moment the page loads, so it's
  // typically already cached by the time the user picks an image.
  useEffect(() => {
    warmup(setWarmupStatus)
  }, [])

  // Cleanup blob URLs on unmount / new file
  useEffect(() => {
    return () => {
      if (originalUrl) URL.revokeObjectURL(originalUrl)
      if (cutUrl) URL.revokeObjectURL(cutUrl)
    }
  }, [originalUrl, cutUrl])

  const handleFile = useCallback(async (file: File) => {
    setError(null)
    if (originalUrl) URL.revokeObjectURL(originalUrl)
    const url = URL.createObjectURL(file)
    setOriginalUrl(url)
    setOriginalFile(file)
    setPhase('processing')

    try {
      const res = await removeBackground(url, (p) => setProgress(p))
      setResult(res)
      const cutDataUrl = res.cutCanvas.toDataURL('image/png')
      setCutUrl(cutDataUrl)
      setPhase('preview')
    } catch (e: any) {
      console.error(e)
      setError(e?.message ?? 'Failed to remove background. Try a different image.')
      setPhase('upload')
    }
  }, [originalUrl])

  // Compose subject + chosen background into a single canvas, used both for
  // live preview and for the final export.
  const compose = useCallback(
    (target: HTMLCanvasElement) => {
      if (!result) return
      const ctx = target.getContext('2d')!
      target.width = result.width
      target.height = result.height

      // 1. Draw background layer first
      if (bg.type === 'color') {
        ctx.fillStyle = bg.color
        ctx.fillRect(0, 0, target.width, target.height)
      } else if (bg.type === 'gradient') {
        const { from, to, angle } = bg.gradient
        const rad = (angle * Math.PI) / 180
        const x = Math.cos(rad)
        const y = Math.sin(rad)
        const cx = target.width / 2
        const cy = target.height / 2
        const len = Math.abs(x) * target.width + Math.abs(y) * target.height
        const g = ctx.createLinearGradient(
          cx - (x * len) / 2,
          cy - (y * len) / 2,
          cx + (x * len) / 2,
          cy + (y * len) / 2,
        )
        g.addColorStop(0, from)
        g.addColorStop(1, to)
        ctx.fillStyle = g
        ctx.fillRect(0, 0, target.width, target.height)
      } else if (bg.type === 'image' && bg.imageSrc) {
        // Image draws asynchronously; this branch is rendered through <img> tag inside preview area instead
        // Fallback: checkerboard pattern
        drawCheckerboard(ctx, target.width, target.height)
      }
      // transparent: leave canvas clear

      // 2. Draw subject on top
      ctx.drawImage(result.cutCanvas, 0, 0)
    },
    [result, bg],
  )

  // Re-render preview canvas whenever bg/result changes
  useEffect(() => {
    if (phase === 'preview' && result && previewCanvasRef.current) {
      // Only composite non-image backgrounds here (image bg handled by DOM layering)
      if (bg.type !== 'image') {
        compose(previewCanvasRef.current)
      }
    }
  }, [phase, result, bg, compose])

  const handleDownload = useCallback(async () => {
    if (!result) return
    const canvas = document.createElement('canvas')
    if (bg.type === 'image' && bg.imageSrc) {
      // Composite with custom image background (need to wait for image load)
      const img = await loadImage(bg.imageSrc)
      canvas.width = result.width
      canvas.height = result.height
      const ctx = canvas.getContext('2d')!
      // Cover-fit the background image
      const scale = Math.max(result.width / img.width, result.height / img.height)
      const w = img.width * scale
      const h = img.height * scale
      ctx.drawImage(img, (result.width - w) / 2, (result.height - h) / 2, w, h)
      ctx.drawImage(result.cutCanvas, 0, 0)
    } else {
      compose(canvas)
    }
    const blob = await canvasToBlob(canvas, format, quality)
    const baseName = originalFile?.name.replace(/\.[^.]+$/, '') ?? 'image'
    const suffix = bg.type === 'transparent' ? '-cutout' : '-bg'
    downloadBlob(blob, `${baseName}${suffix}.${format}`)
  }, [result, bg, format, quality, originalFile, compose])

  const handleReset = useCallback(() => {
    setPhase('upload')
    setResult(null)
    setOriginalFile(null)
    if (originalUrl) URL.revokeObjectURL(originalUrl)
    if (cutUrl) setCutUrl(null)
    setOriginalUrl(null)
    setCutUrl(null)
    setError(null)
    setProgress({ stage: 'idle', message: '', percent: 0 })
  }, [originalUrl, cutUrl])

  const previewMode = bg.type
  const busy = progress.stage === 'processing' || progress.stage === 'loading-model'

  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Decorative orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-brand-500/20 blur-[120px] animate-float" />
        <div
          className="absolute top-1/3 -right-32 h-80 w-80 rounded-full bg-magenta-500/15 blur-[100px] animate-float"
          style={{ animationDelay: '1.5s' }}
        />
        <div
          className="absolute -bottom-40 left-1/3 h-96 w-96 rounded-full bg-accent-500/15 blur-[120px] animate-float"
          style={{ animationDelay: '3s' }}
        />
      </div>

      <Navbar warmupStatus={warmupStatus} />

      <main className="mx-auto max-w-7xl px-4 pb-24 pt-6 sm:px-6 lg:px-8">
        <Hero />

        <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-[1fr_minmax(380px,440px)]">
          {/* Workspace */}
          <section className="glass-strong rounded-3xl p-4 sm:p-6">
            {phase === 'upload' && (
              <>
                <Uploader onFile={handleFile} warmupStatus={warmupStatus} />
                {error && (
                  <div className="mt-4 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                    {error}
                  </div>
                )}
                <FeatureGrid />
              </>
            )}

            {phase === 'processing' && (
              <div className="aspect-[4/3] w-full rounded-2xl bg-white/[0.02]">
                <ProgressView progress={progress} />
              </div>
            )}

            {phase === 'preview' && result && cutUrl && originalUrl && (
              <div className="space-y-4">
                {/* Comparison / preview area */}
                {previewMode === 'image' && bg.imageSrc ? (
                  <div
                    className="relative aspect-square w-full overflow-hidden rounded-2xl"
                    style={{
                      backgroundImage: `url(${bg.imageSrc})`,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                    }}
                  >
                    <img
                      src={cutUrl}
                      alt="Cutout"
                      className="absolute inset-0 h-full w-full object-contain"
                    />
                  </div>
                ) : (
                  <BeforeAfterSlider beforeSrc={originalUrl} afterSrc={cutUrl} />
                )}

                {/* Stats */}
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-1 text-xs text-white/55">
                  <span className="inline-flex items-center gap-1.5">
                    <ImageIcon size={13} />
                    {result.width} × {result.height}
                  </span>
                  {originalFile && (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-1.5 rounded-full bg-brand-400" />
                      {formatBytes(originalFile.size)}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles size={13} className="text-magenta-400" />
                    RMBG-1.4 model
                  </span>
                </div>
              </div>
            )}
          </section>

          {/* Side panel */}
          <aside className="space-y-4">
            <div className="glass rounded-3xl p-5">
              <div className="mb-4 flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500/30 to-magenta-500/30 text-brand-300">
                  <Wand2 size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white">Background</h3>
                  <p className="text-[11px] text-white/50">Pick a new backdrop</p>
                </div>
              </div>
              <BackgroundControls state={bg} onChange={setBg} />
            </div>

            <div className="glass rounded-3xl p-5">
              <div className="mb-4 flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-accent-500/30 to-brand-500/30 text-accent-400">
                  <Eraser size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white">Export</h3>
                  <p className="text-[11px] text-white/50">Format & download</p>
                </div>
              </div>
              <ExportControls
                format={format}
                onFormatChange={setFormat}
                quality={quality}
                onQualityChange={setQuality}
                onDownload={handleDownload}
                onReset={handleReset}
                busy={busy}
                disabled={!result}
                originalName={originalFile?.name ?? ''}
              />
            </div>

            <PrivacyBadge />
          </aside>
        </div>

        <Footer />
      </main>

      {/* Hidden preview canvas (used for non-image live re-rendering) */}
      <canvas ref={previewCanvasRef} className="hidden" />
    </div>
  )
}

function Navbar({ warmupStatus }: { warmupStatus: WarmupStatus }) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/5 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <a href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 via-magenta-500 to-accent-500 shadow-lg">
            <Eraser size={18} className="text-white" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-bold tracking-tight text-white">Cut Studio</div>
            <div className="text-[10px] uppercase tracking-wider text-white/45">
              Free AI Background Remover
            </div>
          </div>
        </a>

        <nav className="flex items-center gap-1.5">
          {/* Model readiness pill */}
          {warmupStatus === 'ready' && (
            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-200 sm:inline-flex">
              <span className="size-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]" />
              Model ready
            </span>
          )}
          {warmupStatus === 'warming' && (
            <span className="hidden items-center gap-1.5 rounded-full border border-brand-400/20 bg-brand-500/10 px-2.5 py-1 text-[11px] font-medium text-brand-200 sm:inline-flex">
              <span className="size-1.5 rounded-full bg-brand-400 animate-pulse" />
              Loading model
            </span>
          )}
          <a
            href="https://huggingface.co/briaai/RMBG-1.4"
            target="_blank"
            rel="noreferrer"
            className="hidden rounded-lg px-3 py-1.5 text-xs text-white/60 transition hover:bg-white/5 hover:text-white sm:inline-block"
          >
            Model
          </a>
          <a
            href="https://github.com"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
          >
            <GithubIcon size={14} />
            GitHub
          </a>
        </nav>
      </div>
    </header>
  )
}

function Hero() {
  return (
    <section className="relative text-center pt-8 pb-2 sm:pt-12">
      <div className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-medium text-white/70 animate-fade-up">
        <span className="size-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
        100% Free · No sign-up · No API keys
      </div>

      <h1 className="mt-5 text-4xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-5xl lg:text-6xl animate-fade-up">
        Remove image backgrounds
        <br />
        <span className="gradient-text">in your browser.</span>
      </h1>

      <p className="mx-auto mt-4 max-w-xl text-sm text-white/55 sm:text-base animate-fade-up">
        Powered by a real AI model that runs entirely on your device. Your photos never
        leave your computer. No watermarks, no quotas, no surprise bills.
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-xs text-white/45 animate-fade-up">
        <span className="inline-flex items-center gap-1.5"><Lock size={12} /> Private</span>
        <span className="inline-flex items-center gap-1.5"><Zap size={12} /> Instant</span>
        <span className="inline-flex items-center gap-1.5"><Heart size={12} /> Free forever</span>
      </div>
    </section>
  )
}

function FeatureGrid() {
  return (
    <div className="mt-6 grid grid-cols-3 gap-2.5">
      {[
        { icon: Lock, label: 'Private', desc: 'Runs on device' },
        { icon: Zap, label: 'Fast', desc: 'WebGPU / WASM' },
        { icon: Sparkles, label: 'AI Cutout', desc: 'RMBG-1.4 model' },
      ].map((f) => (
        <div
          key={f.label}
          className="flex flex-col items-center gap-1 rounded-xl border border-white/8 bg-white/[0.02] p-3 text-center"
        >
          <f.icon size={16} className="text-brand-300" />
          <div className="text-xs font-semibold text-white">{f.label}</div>
          <div className="text-[10px] text-white/45">{f.desc}</div>
        </div>
      ))}
    </div>
  )
}

function PrivacyBadge() {
  return (
    <div className="glass rounded-3xl p-5">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
          <Lock size={16} />
        </div>
        <div>
          <h4 className="text-sm font-semibold text-white">Your photos stay private</h4>
          <p className="mt-1 text-[11px] leading-relaxed text-white/55">
            Every pixel is processed locally by your browser using WebAssembly and WebGPU.
            Nothing is uploaded to any server — there is no server.
          </p>
        </div>
      </div>
    </div>
  )
}

function Footer() {
  return (
    <footer className="mt-16 border-t border-white/5 pt-6 text-center text-xs text-white/40">
      <p>
        Built with React + Vite + Transformers.js · Model:{' '}
        <a
          href="https://huggingface.co/briaai/RMBG-1.4"
          target="_blank"
          rel="noreferrer"
          className="text-white/60 underline-offset-2 hover:text-white hover:underline"
        >
          briaai/RMBG-1.4
        </a>{' '}
        · Deploy on Cloudflare Pages (free tier)
      </p>
    </footer>
  )
}

/* -------- helpers -------- */

function drawCheckerboard(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const size = 24
  for (let y = 0; y < h; y += size) {
    for (let x = 0; x < w; x += size) {
      ctx.fillStyle = (x / size + y / size) % 2 === 0 ? '#1a1f33' : '#0d1220'
      ctx.fillRect(x, y, size, size)
    }
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}
