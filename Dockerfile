# Multi-stage Dockerfile for Hugging Face Spaces (Docker SDK, free tier)
# Requires Node.js >= 22.15 for native node:sqlite and zlib.zstdCompressSync

FROM node:22-bookworm-slim AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY index.html vite.config.ts tsconfig.client.json tsconfig.server.json ./
COPY client ./client
COPY server ./server
COPY public ./public

RUN npm run build

FROM node:22-bookworm-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=7860

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server/db/schema.sql ./server/db/schema.sql

# Ensure SQLite data directory is writable by non-root user (UID 1000 required by HF Spaces)
RUN mkdir -p /app/data && chown -R node:node /app
USER node

EXPOSE 7860

CMD ["node", "dist/server/index.js"]
