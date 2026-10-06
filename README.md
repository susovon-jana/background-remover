# Cut Studio — Free AI Background Remover

A modern, 100% **free**, **private**, browser-based background remover. No sign-up, no API keys, no watermarks, no surprise bills. The AI model runs entirely on your device using WebAssembly / WebGPU.

Built with **React 19 + Vite 8 + TypeScript + Tailwind CSS 4 + Transformers.js** (the RMBG-1.4 model from BRIA AI). Deploys cleanly to **Cloudflare Pages free tier**.

---

## Why this is different from the original

| | Old (`background-remover-main`) | New (this repo) |
| --- | --- | --- |
| Backend | Vercel function calling **paid remove.bg API** | **None.** Pure static site. |
| Cost | $0.20+ per image after free quota | **$0 forever** |
| Privacy | Images uploaded to remove.bg servers | **Images never leave the browser** |
| Host | Vercel (paid beyond free tier) | **Cloudflare Pages free tier** |
| UI | Vanilla HTML/CSS/JS, single column | React + Tailwind, modern dark UI |
| Compare | No | **Before/after slider**, color / gradient / image backgrounds |
| Export | PNG only | **PNG / JPG / WEBP** + quality control |

---

## What you get

- Drag-and-drop or click-to-browse image upload
- AI background removal via `briaai/RMBG-1.4` (~50MB model, cached after first load)
- Live **before/after comparison slider** with checkerboard transparency preview
- Background replacement:
  - **Transparent** (default — true alpha PNG)
  - **Solid color** with 12 presets + custom color picker
  - **Gradient** with 6 presets + custom from/to/angle
  - **Custom image** upload
- Export controls: PNG / JPG / WEBP, quality slider
- 100% responsive, mobile-friendly, dark-mode aesthetic
- Privacy badge + on-device indicator
- Lightweight deploy (~250 KB gzipped, no server)

---

## Quick start (local development)

```bash
# 1. Install dependencies
npm install

# 2. Start the dev server
npm run dev

# 3. Open the printed URL (usually http://localhost:5173)
```

> First run will download the RMBG-1.4 model (~50 MB) from HuggingFace.
> The browser caches it, so subsequent loads are fast.

---

## Build for production

```bash
npm run build      # outputs to ./dist
npm run preview    # locally preview the production build
```

---

## Deploy to Cloudflare Pages (FREE tier)

### Method A — Connect to GitHub via dashboard (recommended, easiest)

1. **Push this repo to GitHub**
   - In VS Code, open the project folder.
   - Press `Ctrl+Shift+G` (Source Control) → **Initialize Repository** (if needed).
   - Add a commit message like `Initial commit` → click **Commit**.
   - Click **Publish to GitHub** in the Source Control panel → choose a repo name (e.g. `cut-studio`) → select **Public** or **Private**.

2. **Connect to Cloudflare Pages**
   - Go to <https://dash.cloudflare.com/> → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
   - Authorize Cloudflare to access GitHub, then select your `cut-studio` repo.

3. **Configure the build**
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Root directory:** (leave blank)
   - **Environment variables:** none required
   - Click **Save and Deploy**.

4. **Wait ~30 seconds.** Cloudflare runs the build, then you'll get a URL like `cut-studio.pages.dev`. Done.

> The `public/_headers` and `public/_redirects` files in this repo are picked up by Cloudflare automatically — they enable the `Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy` headers required for the ONNX runtime's WASM threads (SharedArrayBuffer). Without these, the model would still work but ~10× slower.

### Method B — Direct upload (if you don't want GitHub)

1. Run `npm run build`.
2. In Cloudflare Pages → **Create** → **Direct Upload**.
3. Drag the `dist/` folder into the dashboard.
4. Done.

### Method C — Wrangler CLI

```bash
# Install Wrangler once
npm install -g wrangler

# Login to your Cloudflare account
npx wrangler login

# Deploy
npm run deploy    # runs: vite build && wrangler pages deploy dist
```

---

## VS Code setup (recommended extensions)

This repo ships a `.vscode/extensions.json` that recommends:

- Prettier (formatting)
- Tailwind CSS IntelliSense
- ESLint
- TypeScript Next
- Path Intellisense
- Cloudflare Workers Bindings

Just open the folder in VS Code and accept the recommendation prompt.

---

## How it works (technical overview)

```
┌─────────────────────────────────────────────────────────────────┐
│ Browser                                                         │
│                                                                 │
│  ┌──────────────┐    ┌─────────────────┐    ┌──────────────┐    │
│  │ React UI     │ →  │ bg-remover.ts   │ →  │ ONNX Runtime │    │
│  │ (Vite build) │    │ ( Transformers  │    │   Web (WASM) │    │
│  │              │ ←  │   .js API)      │ ←  │   + WebGPU   │    │
│  └──────────────┘    └────────┬────────┘    └──────┬───────┘    │
│                               │                     │           │
│                               │                     ▼           │
│                               │             ┌────────────────┐ │
│                               │             │ RMBG-1.4 model │ │
│                               │             │ (~50MB ONNX)   │ │
│                               │             └────────────────┘ │
│                               │                     ▲           │
│                               │                     │           │
│                               │   jsDelivr CDN  ─────┘           │
│                               │   (onnxruntime-web .wasm)       │
│                               │   huggingface.co (model files)  │
│                               │                                 │
│                               ▼                                 │
│                       ┌──────────────┐                         │
│                       │ Canvas compositing                      │
│                       │ (color / gradient / image background)   │
│                       └──────────────┘                         │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

The model itself (`briaai/RMBG-1.4`) is downloaded once from the HuggingFace CDN, then cached by the browser's Cache API. The ONNX Runtime Web WASM binary is loaded from jsDelivr CDN to keep the deploy bundle small and under Cloudflare's 25MB per-file limit.

---

## Customization tips

- **Change the model:** Edit `src/lib/bg-remover.ts` — `MODEL_ID` constant. Other working options:
  - `briaai/RMBG-1.4` (default, best balance)
  - `Xenova/modnet` (smaller, faster, slightly lower quality)
  - `Xenova/isnet_segformer_b3` (alternative)
- **Change colors / fonts:** Edit `src/index.css` — `@theme` block.
- **Rebrand:** Update `index.html` title + meta + `public/favicon.svg`.
- **Add features:** Live in `src/App.tsx`. Components are in `src/components/`.

---

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Model load hangs forever | COOP/COEP headers not set | Verify `public/_headers` exists and is deployed |
| "Cross-Origin Isolation disabled" warning | Same as above | Same as above |
| Build fails with "manualChunks is not a function" | Older Vite config | Already fixed in `vite.config.ts` |
| `ReferenceError: RMBG is not defined` | Old transformers.js API | Already fixed — using `AutoModel` |
| Cloudflare upload rejects `.wasm` file | File >25MB | Already handled via `excludeOrtWasm` plugin |
| Slow inference on first load | Cold model cache | Expected — model is ~50MB, cached afterwards |
| Slow inference every load | Cross-origin isolation not enabled | Check `_headers` deployed |
| "No backend available" | Browser too old | Use Chrome 113+, Firefox 110+, Safari 16.4+ |

---

## License

MIT — do whatever you want with it. The model (`briaai/RMBG-1.4`) is licensed by BRIA AI for non-commercial use; for commercial products, check the model card at <https://huggingface.co/briaai/RMBG-1.4>.

---

## Credits

- AI model: [briaai/RMBG-1.4](https://huggingface.co/briaai/RMBG-1.4)
- Runtime: [Transformers.js](https://github.com/huggingface/transformers.js)
- UI: React, Vite, Tailwind CSS 4, lucide-react
