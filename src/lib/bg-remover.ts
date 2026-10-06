/**
 * Cut Studio — Background Removal Engine
 * ------------------------------------------------------------
 * 100% client-side AI. Uses @huggingface/transformers + the
 * RMBG-1.4 model (briaai/RMBG-1.4) which is a small ~50MB
 * vision transformer that runs entirely in the browser via
 * WASM / WebGPU. No API keys. No server. No cost. No upload.
 *
 * The model is fetched once from the HuggingFace CDN and then
 * cached by the browser Cache API so subsequent loads are fast.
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

export type Stage = 'idle' | 'loading-model' | 'processing' | 'done' | 'error'

export interface Progress {
  stage: Stage
  message: string
  percent: number // 0-100 overall
}

export interface RemovalResult {
  /** Original image element (HTMLImageElement) */
  source: HTMLImageElement
  /** RGBA canvas with subject preserved and background set to transparent */
  cutCanvas: HTMLCanvasElement
  /** Alpha mask canvas (white = keep, black = remove) for previews */
  maskCanvas: HTMLCanvasElement
  width: number
  height: number
}

let modelPromise: Promise<{ model: PreTrainedModel; processor: any }> | null = null
let modelInstance: { model: PreTrainedModel; processor: any } | null = null

const MODEL_ID = 'briaai/RMBG-1.4'

async function loadModel(onProgress?: (p: Progress) => void): Promise<{
  model: PreTrainedModel
  processor: any
}> {
  if (modelInstance) return modelInstance

  if (!modelPromise) {
    modelPromise = (async () => {
      onProgress?.({
        stage: 'loading-model',
        message: 'Downloading AI model (~50MB, cached for next time)',
        percent: 5,
      })

      // RMBG-1.4 is registered as a custom model — AutoModel handles it
      // when we pass `model_type: 'custom'` so it doesn't try to dispatch
      // to a specialised class.
      const model: any = await AutoModel.from_pretrained(MODEL_ID, {
        config: { model_type: 'custom' },
        quantized: false,
        progress_callback: (info: any) => {
          if (info?.status === 'progress' && typeof info.progress === 'number') {
            const pct = Math.max(5, Math.min(85, Math.round(info.progress)))
            onProgress?.({
              stage: 'loading-model',
              message: `Downloading model weights… ${pct}%`,
              percent: pct,
            })
          } else if (info?.status === 'ready') {
            onProgress?.({ stage: 'loading-model', message: 'Preparing model…', percent: 88 })
          }
        },
      })

      // The processor needs the explicit pre-processing config that RMBG-1.4 expects.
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

export async function isModelLoaded() {
  return modelInstance !== null
}

export async function removeBackground(
  imageSource: HTMLImageElement | string,
  onProgress?: (p: Progress) => void,
): Promise<RemovalResult> {
  const { model, processor } = await loadModel(onProgress)

  onProgress?.({ stage: 'processing', message: 'Reading image…', percent: 93 })

  // Load image (RawImage supports both URL and HTMLImageElement)
  const image = await RawImage.fromURL(
    typeof imageSource === 'string' ? imageSource : imageSource.src,
  )

  onProgress?.({ stage: 'processing', message: 'Pre-processing image…', percent: 95 })

  // Pre-process image into model input tensors
  const { pixel_values } = await processor(image)

  onProgress?.({ stage: 'processing', message: 'Running AI segmentation…', percent: 97 })

  // Run inference — returns a tensor of mask probabilities
  const { output } = await model({ input: pixel_values })

  // Resize mask back to original image dimensions
  onProgress?.({ stage: 'processing', message: 'Compositing result…', percent: 99 })
  const mask = await RawImage.fromTensor(output[0].mul(255).to('uint8')).resize(
    image.width,
    image.height,
  )

  // Build cutout canvas (subject + transparent background)
  const cutCanvas = document.createElement('canvas')
  cutCanvas.width = image.width
  cutCanvas.height = image.height
  const cutCtx = cutCanvas.getContext('2d', { willReadFrequently: true })!

  // Draw the original image, then multiply alpha channel by mask
  cutCtx.drawImage(image.toCanvas(), 0, 0)
  const pixelData = cutCtx.getImageData(0, 0, image.width, image.height)
  const data = pixelData.data
  for (let i = 0; i < mask.data.length; i++) {
    // mask.data[i] is 0..255; data alpha is at offset i*4 + 3
    const m = mask.data[i] / 255
    data[i * 4 + 3] = Math.round(data[i * 4 + 3] * m)
  }
  cutCtx.putImageData(pixelData, 0, 0)

  // Build a mask-only canvas for visualisation (white = keep)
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

  // Source image element
  const source =
    typeof imageSource === 'string'
      ? await loadImageElement(imageSource)
      : imageSource

  onProgress?.({ stage: 'done', message: 'Done', percent: 100 })

  return {
    source,
    cutCanvas,
    maskCanvas,
    width: image.width,
    height: image.height,
  }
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

export async function warmup() {
  // Pre-fetch model on idle so the first real removal is instant
  if ('requestIdleCallback' in window) {
    ;(window as any).requestIdleCallback(() => loadModel().catch(() => {}), { timeout: 4000 })
  }
}
