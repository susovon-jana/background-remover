---
title: Cut Studio
emoji: ✂️
colorFrom: indigo
colorTo: purple
sdk: docker
app_port: 7860
pinned: false
license: mit
---

# Cut Studio — Free AI Background Remover

A modern, 100% **free**, **private**, browser-based background remover. No sign-up, no API keys, no watermarks, no surprise bills. The AI model runs entirely on your device using WebAssembly.

Built with **React 19 + Vite 8 + TypeScript + Tailwind CSS 4 + Transformers.js** (the RMBG-1.4 int8 model from BRIA AI). Deploys cleanly to **HuggingFace Spaces** (recommended) or **Cloudflare Pages** — both free tiers.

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

## Deploy — pick your host (both are free)

This repo is configured to deploy to either **HuggingFace Spaces** (recommended — native home of the AI model) or **Cloudflare Pages**. Pick ONE.

---

### Option A — HuggingFace Spaces (recommended)

HuggingFace is the natural home for AI apps — the model lives on the same network, the build pipeline understands ML, and you get free CPU-based hosting with no sleep behavior on the static plan.

**Steps:**

1. **Create a HF Space**
   - Go to <https://huggingface.co/new-space>
   - **Space name:** `cut-studio` (or whatever you like)
   - **License:** MIT
   - **SDK:** `Docker` (the YAML frontmatter in this README auto-selects this — leave the SDK selector on Docker if asked)
   - **Visibility:** Public
   - Click **Create Space**

2. **Clone the Space locally (or use the HF web editor)**
   ```bash
   # Replace YOUR_USERNAME with your HuggingFace username
   git clone https://huggingface.co/spaces/YOUR_USERNAME/cut-studio
   cd cut-studio
   ```

3. **Copy all the files from this repo into the cloned Space folder** (overwrite everything — including the README with its YAML frontmatter, the Dockerfile, nginx.conf, src/, etc.)

4. **Commit and push**
   ```bash
   git add -A
   git commit -m "Initial Space setup"
   git push
   ```

5. **Wait ~3 minutes** for the Docker build to finish. You'll see logs in the Space's "Logs" tab. When done, your app is live at:
   ```
   https://YOUR_USERNAME-cut-studio.hf.space
   ```

> The Dockerfile builds the Vite app inside Node 20, then serves the static `dist/` via nginx with the COOP/COEP headers needed for the WASM model. The nginx config also handles SPA routing.

> **Note:** HF Spaces free CPU tier sleeps after 48h of inactivity. First hit after sleep takes ~30 seconds to wake up. The model is then re-fetched from the HF model hub (still cached per-browser).

---

### Option B — Cloudflare Pages

Use this if you already have a Cloudflare account set up or want a custom domain.

1. **Push this repo to GitHub**
   - In VS Code, open the project folder.
   - Press `Ctrl+Shift+G` (Source Control) → **Initialize Repository** (if needed).
   - Commit, then click **Publish to GitHub** → name it `cut-studio`.

2. **Connect to Cloudflare Pages**
   - Go to <https://dash.cloudflare.com/> → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
   - Authorize Cloudflare to access GitHub, select your `cut-studio` repo.

3. **Configure the build** — these exact values matter:
   - **Framework preset:** `None` (NOT VitePress!)
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Root directory:** (leave blank)
   - Click **Save and Deploy**.

4. Wait ~30 seconds. Live at `cut-studio.pages.dev`.

> `public/_headers` and `public/_redirects` configure COOP/COEP and SPA routing automatically.

---

### Option C — Local deploy via Wrangler (Cloudflare CLI)

```bash
npm install -g wrangler
npx wrangler login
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
| `no available backend found` + `Failed to fetch dynamically imported module: blob:...` | onnxruntime-web's worker pattern fails under Vite prod build | Already fixed — `bg-remover.ts` sets `numThreads=1`, `proxy=false`, `executionProviders=['wasm']` |
| HF Space build fails with "Dockerfile not found" | README YAML frontmatter missing or `sdk` not `docker` | Verify the top of `README.md` has the YAML block with `sdk: docker` |
| HF Space shows "Build failed" | Missing file or syntax error in repo | Check the Space's **Logs** tab for the exact error |
| HF Space shows "App running" but page is blank | nginx not serving the right port | Verify `app_port: 7860` in README YAML matches `listen 7860` in `nginx.conf` |
| Cloudflare deploy says `Output directory "dist" not found` | Wrong framework preset selected | Set framework preset to **None**, build command `npm run build`, output `dist` |
| Cloudflare auto-runs `npx vitepress build` | Repo had leftover VitePress files OR picked VitePress preset | Clean repo (delete `.vitepress/` folder) and select preset **None** |
| Model load hangs forever | COOP/COEP headers not set | Verify `public/_headers` (Cloudflare) or `nginx.conf` (HF) deployed correctly |
| Slow inference every load | Cross-origin isolation not enabled | Check `_headers` deployed |
| "No backend available" | Browser too old | Use Chrome 113+, Firefox 110+, Safari 16.4+ |
| First-load feels slow | First-time model download (44 MB) | Expected — subsequent visits are instant (browser cache) |

---

## License

MIT — do whatever you want with it. The model (`briaai/RMBG-1.4`) is licensed by BRIA AI for non-commercial use; for commercial products, check the model card at <https://huggingface.co/briaai/RMBG-1.4>.

---

## Credits

- AI model: [briaai/RMBG-1.4](https://huggingface.co/briaai/RMBG-1.4)
- Runtime: [Transformers.js](https://github.com/huggingface/transformers.js)
- UI: React, Vite, Tailwind CSS 4, lucide-react
