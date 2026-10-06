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
- Lightweight deploy (~260 KB gzipped, no server)
- **Smart pre-warming** — model starts downloading the moment the page loads
- **Live download stats** — speed, ETA, bytes downloaded
- **Model readiness badge** in the navbar — green when ready to use

---

## The honest truth about the model download

A real AI model that removes backgrounds well needs ~44 MB of neural-network weights. There is no way to magically avoid loading those weights into the browser at least once per browser. **However**, this app does several things to make the experience seamless:

| What we do | Why |
| --- | --- |
| Use the **int8-quantized** RMBG-1.4 (44 MB, not 176 MB) | 4× smaller download, visually identical quality |
| **Pre-warm on page load** — model starts fetching the moment the user opens the site, not when they pick an image | By the time they pick an image, the model is often already cached locally |
| **Browser Cache API** stores the model forever after first download | Same user, same browser = instant on every future visit |
| **Live progress UI** — shows speed (MB/s), ETA, bytes downloaded | User knows exactly what's happening, not just a spinner |
| **Status badge in navbar** — green when model is ready | User can see when it's safe to drop an image |
| Model is served from **HuggingFace's free global CDN** | Edge-cached worldwide, no bandwidth cap, no cost |

**Why not bundle the model in the GitHub repo?** Because:
1. Cloudflare Pages has a **25 MB per-file limit** on the free tier — a 44 MB model file would be rejected at deploy time.
2. Even if it fit, every `git clone` would download the binary, bloating the repo.
3. HuggingFace's CDN is free, globally distributed, and edge-cached — there's no benefit to self-hosting for free-tier users.

**Why can't the same model be pre-loaded on every visitor's browser?** Because browsers don't share state across different origins. Each visitor's browser has its own cache. This is a fundamental web security boundary.

**Want to skip the download entirely?** The only way is to use a server-side AI API (like the paid remove.bg you originally had). That contradicts the "100% free + private" goal of this project. The model download IS the price of free + private.

---

## Quick start (local development)

```bash
# 1. Install dependencies
npm install

# 2. Start the dev server
npm run dev

# 3. Open the printed URL (usually http://localhost:5173)
```

> First run will download the RMBG-1.4 int8-quantized model (~44 MB) from HuggingFace.
> It starts automatically the moment you open the page — by the time you pick an image,
> it's usually already cached. The browser keeps it forever after.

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
| Cloudflare deploy says `Output directory "dist" not found` | Wrong framework preset selected | Set framework preset to **None**, build command `npm run build`, output `dist` |
| Cloudflare auto-runs `npx vitepress build` | Repo had leftover VitePress files OR picked VitePress preset | Clean repo (delete `.vitepress/` folder) and select preset **None** |
| Model load hangs forever | COOP/COEP headers not set | Verify `public/_headers` exists and is deployed |
| "Cross-Origin Isolation disabled" warning | Same as above | Same as above |
| Build fails with "manualChunks is not a function" | Older Vite config | Already fixed in `vite.config.ts` |
| Cloudflare upload rejects `.wasm` file | File >25MB | Already handled via `excludeOrtWasm` plugin |
| Slow inference every load | Cross-origin isolation not enabled | Check `_headers` deployed |
| "No backend available" | Browser too old | Use Chrome 113+, Firefox 110+, Safari 16.4+ |
| First-load feels slow | First-time model download (44 MB) | Expected — subsequent visits are instant |

---

## License

MIT — do whatever you want with it. The model (`briaai/RMBG-1.4`) is licensed by BRIA AI for non-commercial use; for commercial products, check the model card at <https://huggingface.co/briaai/RMBG-1.4>.

---

## Credits

- AI model: [briaai/RMBG-1.4](https://huggingface.co/briaai/RMBG-1.4)
- Runtime: [Transformers.js](https://github.com/huggingface/transformers.js)
- UI: React, Vite, Tailwind CSS 4, lucide-react
