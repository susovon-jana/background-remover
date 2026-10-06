# HuggingFace Spaces — Dockerfile for Cut Studio
# -----------------------------------------------------------
# This Dockerfile builds the Vite app and serves the static
# output via nginx with the COOP/COEP headers required for
# onnxruntime-web's SharedArrayBuffer (multi-threaded WASM).
#
# HuggingFace auto-detects this Dockerfile when you push to a
# Space with `sdk: docker` in the README YAML frontmatter.
# -----------------------------------------------------------

# ---- Build stage -----------------------------------------------------------
FROM node:20-alpine AS build

WORKDIR /app

# Install deps (cached layer if package*.json unchanged)
COPY package.json package-lock.json* ./
RUN npm ci --no-audit --no-fund

# Copy source and build
COPY . .
RUN npm run build

# ---- Serve stage -----------------------------------------------------------
FROM nginx:alpine

# Copy built static files into nginx html root
COPY --from=build /app/dist /usr/share/nginx/html

# Copy custom nginx config (sets COOP/COEP headers, SPA fallback)
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 7860

CMD ["nginx", "-g", "daemon off;"]
