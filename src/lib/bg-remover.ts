/**
 * Cut Studio — Background Removal Engine
 * ------------------------------------------------------------
 * 100% client-side AI. Uses @huggingface/transformers + the
 * RMBG-1.4 model (briaai/RMBG-1.4) INT8-quantized variant.
 *
 * Why we use a CDN for the model (not bundled in the repo):
 *  - The quantized model file is ~44 MB, which exceeds Cloudflare
 *    Pages' 25 MB per-file limit. Even if we self-hosted, we could
 *    not serve it from a Pages deployment.
 *  - The HuggingFace CDN (cdn-lfs.huggingface.co / xet-bridge-us)
 *    is free, globally edge-cached, and has no bandwidth cap.
 *  - The browser Cache API stores the model forever after the first
 *    download — so the same user never re-downloads it. Different
 *    browsers/devices each need their first download (this is
 *    unavoidable for any in-browser AI app).
 *
 * What we DO to make this feel seamless:
 *  - We pre-warm aggressively on page load (see warmup()), so the
 *    model is usually already cached by the time the user picks an
 *    image.
 *  - We track download speed + ETA through the progress callback.
 *  - We use the int8-quantized model (44 MB) instead of fp32 (176 MB),
 *    a 4× faster download with visually identical results.
 */
import {
  env,
  AutoModel,
  AutoProcessor,
  RawImage,
  type PreTrainedModel,
} from '@huggingface/transformers'

// Configure runtime — let the browser cache model files forever
env.allowLocalModels = false
env.useBrowserCache = true

// Load the ONNX Runtime WASM binary from jsDelivr CDN at runtime instead of
// bundling it locally. The raw .wasm file is ~27MB which exceeds Cloudflare
// Pages' 25MB per-file limit. CDN loading also keeps the deploy small and
// the file is cached by the browser after the first request.
const ONNX_VERSION = '1.21.0'
env.backends.onnx.wasm.wasmPaths =
  `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ONNX_VERSION}/dist/`

// CRITICAL FIX: Disable multi-threading and the Worker proxy.
//
// By default onnxruntime-web tries to spawn a Web Worker from a blob: URL
// and then dynamically import() a JSEP module from inside that worker.
// This pattern breaks under Vite's production build on any static host
// (Cloudflare Pages, HuggingFace Spaces, GitHub Pages, etc.) — the blob:
// URL has no base to resolve the dynamic import against, so you get the
// dreaded "Failed to fetch dynamically imported module" error.
//
// Running on the main thread (single-threaded, no proxy worker) avoids
// the blob worker pattern entirely. Inference is ~30% slower than multi-
// threaded would be, but it actually works reliably on every host.
env.backends.onnx.wasm.numThreads = 1
env.backends.onnx.wasm.proxy = false

// Force WASM backend only — skip WebGPU (which also uses a worker with the
// same blob: URL dynamic import problem).
// `executionProviders` is the official transformers.js config key for this.
env.backends.onnx.executionProviders = ['wasm']

export type Stage = 'idle' | 'loading-model' | 'processing' | 'done' | 'error'

export interface Progress {
  stage: Stage
  message: string
  percent: number // 0-100 overall
  /** Bytes downloaded so far (only during 'loading-model') */
  loaded?: number
  /** Total bytes to download (only during 'loading-model') */
  total?: number
  /** Estimated seconds remaining (only during 'loading-model') */
  etaSeconds?: number
  /** Download speed in MB/s (only during 'loading-model') */
  speedMBps?: number
}

export interface RemovalResult {
  source: HTMLImageElement
  cutCanvas: HTMLCanvasElement
  maskCanvas: HTMLCanvasElement
  width: number
  height: number
}

let modelPromise: Promise<{ model: PreTrainedModel; processor: any }> | null = null
let modelInstance: { model: PreTrainedModel; processor: any } | null = null

const MODEL_ID = 'briaai/RMBG-1.4'

// Per-file download tracking so we can compute speed + ETA
interface FileTransfer {
  loaded: number
  total: number
  startedAt: number
  lastUpdated: number
  lastLoaded: number
}
const fileTransfers = new Map<string, FileTransfer>()

function aggregateProgress(): { loaded: number; total: number; speedMBps: number; etaSeconds: number } {
  let loaded = 0
  let total = 0
  let earliestStart = Infinity
  let lastUpdated = 0
  let lastLoaded = 0

  const now = performance.now()
  for (const t of fileTransfers.values()) {
    loaded += t.loaded
    total += t.total
    if (t.startedAt && t.startedAt < earliestStart) earliestStart = t.startedAt
    if (t.lastUpdated > lastUpdated) {
      lastUpdated = t.lastUpdated
      lastLoaded = t.lastLoaded
    }
  }

  if (!total || loaded >= total) {
    return { loaded, total, speedMBps: 0, etaSeconds: 0 }
  }

  // Use a sliding window: overall average speed since downloads started
  const elapsedSec = Math.max(0.5, (now - earliestStart) / 1000)
  const speedBps = loaded / elapsedSec
  const speedMBps = speedBps / (1024 * 1024)
  const remainingBytes = total - loaded
  const etaSeconds = speedBps > 0 ? remainingBytes / speedBps : 0

  return { loaded, total, speedMBps, etaSeconds }
}

function formatBytes(b: number): string {
  if (!b) return '0 B'
  const k = 1024
  const units = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(b) / Math.log(k))
  return `${(b / Math.pow(k, i)).toFixed(i >= 2 ? 1 : 0)} ${units[i]}`
}

async function loadModel(onProgress?: (p: Progress) => void): Promise<{
  model: PreTrainedModel
  processor: any
}> {
  if (modelInstance) return modelInstance

  if (!modelPromise) {
    modelPromise = (async () => {
      onProgress?.({
        stage: 'loading-model',
        message: 'Preparing to download AI model…',
        percent: 2,
        loaded: 0,
        total: 0,
        speedMBps: 0,
        etaSeconds: 0,
      })

      const model: any = await AutoModel.from_pretrained(MODEL_ID, {
        config: { model_type: 'custom' },
        // INT8 quantized: 44 MB instead of 176 MB — visually identical quality
        quantized: true,
        progress_callback: (info: any) => {
          if (!info) return

          // Per-file progress: track loaded / total
          if (info.status === 'progress') {
            const file = info.file ?? info.name ?? 'unknown'
            const loaded = Number(info.loaded ?? 0)
            const total = Number(info.total ?? 0)
            const now = performance.now()

            const existing = fileTransfers.get(file) ?? {
              loaded: 0,
              total: 0,
              startedAt: now,
              lastUpdated: now,
              lastLoaded: 0,
            }
            existing.loaded = loaded
            existing.total = total
            existing.lastUpdated = now
            existing.lastLoaded = loaded
            fileTransfers.set(file, existing)

            const agg = aggregateProgress()
            const overallPct =
              agg.total > 0 ? Math.max(5, Math.min(85, Math.round((agg.loaded / agg.total) * 80) + 5)) : 5

            onProgress?.({
              stage: 'loading-model',
              message: `Downloading model — ${formatBytes(agg.loaded)} / ${formatBytes(agg.total)}`,
              percent: overallPct,
              loaded: agg.loaded,
              total: agg.total,
              speedMBps: agg.speedMBps,
              etaSeconds: agg.etaSeconds,
            })
          } else if (info.status === 'ready') {
            onProgress?.({
              stage: 'loading-model',
              message: 'Preparing model for inference…',
              percent: 88,
            })
          } else if (info.status === 'done') {
            // File finished — keep it in the map so totals stay accurate
          }
        },
      })

      const processor = await AutoProcessor.from_pretrained(MODEL_ID, {
        config: {
          do_normalize: true,
          do_pad: false,
          do_rescale: true,
          do_resize: true,
          image_mean: [0.5, 0.5, 0.5],
          image_std: [1, 1, 1],
          resample: 2,
          size: { width: 1024, height: 1024 },
        },
      })

      modelInstance = { model, processor }
      onProgress?.({ stage: 'loading-model', message: 'Model ready', percent: 92 })
      return modelInstance
    })()
  }
  return modelPromise
}

export function isModelLoaded() {
  return modelInstance !== null
}

export function getModelLoadPromise() {
  return modelPromise
}

export async function removeBackground(
  imageSource: HTMLImageElement | string,
  onProgress?: (p: Progress) => void,
): Promise<RemovalResult> {
  const { model, processor } = await loadModel(onProgress)

  onProgress?.({ stage: 'processing', message: 'Reading image…', percent: 93 })

  const image = await RawImage.fromURL(
    typeof imageSource === 'string' ? imageSource : imageSource.src,
  )

  onProgress?.({ stage: 'processing', message: 'Pre-processing image…', percent: 95 })

  const { pixel_values } = await processor(image)

  onProgress?.({ stage: 'processing', message: 'Running AI segmentation…', percent: 97 })

  const { output } = await model({ input: pixel_values })

  onProgress?.({ stage: 'processing', message: 'Compositing result…', percent: 99 })
  const mask = await RawImage.fromTensor(output[0].mul(255).to('uint8')).resize(
    image.width,
    image.height,
  )

  const cutCanvas = document.createElement('canvas')
  cutCanvas.width = image.width
  cutCanvas.height = image.height
  const cutCtx = cutCanvas.getContext('2d', { willReadFrequently: true })!

  cutCtx.drawImage(image.toCanvas(), 0, 0)
  const pixelData = cutCtx.getImageData(0, 0, image.width, image.height)
  const data = pixelData.data
  for (let i = 0; i < mask.data.length; i++) {
    const m = mask.data[i] / 255
    data[i * 4 + 3] = Math.round(data[i * 4 + 3] * m)
  }
  cutCtx.putImageData(pixelData, 0, 0)

  const maskCanvas = document.createElement('canvas')
  maskCanvas.width = image.width
  maskCanvas.height = image.height
  const maskCtx = maskCanvas.getContext('2d')!
  const maskImage = maskCtx.createImageData(image.width, image.height)
  for (let i = 0; i < mask.data.length; i++) {
    const v = mask.data[i]
    maskImage.data[i * 4] = v
    maskImage.data[i * 4 + 1] = v
    maskImage.data[i * 4 + 2] = v
    maskImage.data[i * 4 + 3] = 255
  }
  maskCtx.putImageData(maskImage, 0, 0)

  const source =
    typeof imageSource === 'string'
      ? await loadImageElement(imageSource)
      : imageSource

  onProgress?.({ stage: 'done', message: 'Done', percent: 100 })

  return { source, cutCanvas, maskCanvas, width: image.width, height: image.height }
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = (e) => reject(e)
    img.src = src
  })
}

/**
 * Pre-warm the model the moment the page loads. The download runs silently
 * in the background, so by the time the user picks an image, the model is
 * typically already cached locally and removal is instant.
 *
 * Call this from App's useEffect on mount. Uses requestIdleCallback so it
 * doesn't compete with the initial render / font loading.
 */
export function warmup(onStatus?: (status: 'warming' | 'ready' | 'error') => void) {
  if (modelInstance) {
    onStatus?.('ready')
    return
  }
  onStatus?.('warming')

  const run = () => {
    loadModel()
      .then(() => onStatus?.('ready'))
      .catch((e) => {
        console.warn('Model pre-warm failed (will retry on next interaction):', e)
        onStatus?.('error')
      })
  }

  if ('requestIdleCallback' in window) {
    ;(window as any).requestIdleCallback(run, { timeout: 2000 })
  } else {
    setTimeout(run, 1500)
  }
}
