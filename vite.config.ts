import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

/**
 * Strip ONNX Runtime WASM binaries from the build output.
 *
 * The @huggingface/transformers package ships onnxruntime-web .wasm files
 * (26MB+) which are referenced via `import.meta.url`. By setting
 * `env.backends.onnx.wasm.wasmPaths` in `bg-remover.ts`, we tell the runtime
 * to fetch them from jsDelivr CDN at runtime — so we never need to ship
 * them ourselves. This keeps the Cloudflare Pages deploy under the 25MB
 * per-file limit.
 */
function excludeOrtWasm() {
  return {
    name: 'exclude-ort-wasm',
    generateBundle(_opts: any, bundle: Record<string, any>) {
      for (const fileName of Object.keys(bundle)) {
        if (/ort-wasm.*\.wasm(\.mjs)?$/.test(fileName) || /onnxruntime.*\.wasm$/.test(fileName)) {
          delete bundle[fileName]
        }
      }
    },
    closeBundle: {
      sequential: true,
      handler() {
        /* noop — we already removed from bundle */
      },
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), excludeOrtWasm()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  build: {
    target: 'esnext',
    chunkSizeWarningLimit: 4000,
    rollupOptions: {
      output: {
        manualChunks: (id: string) => {
          if (id.includes('@huggingface/transformers')) return 'transformers'
          if (id.includes('onnxruntime')) return 'onnx'
        },
      },
    },
  },
  // COOP/COEP are set as headers in public/_headers so WASM threads work on Cloudflare
  server: {
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
  },
})
