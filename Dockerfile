# --- Stage 1: Build React frontend ---
FROM node:22-slim AS client-builder
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci || npm install
COPY client/ ./
RUN npm run build

# --- Stage 2: Production Node.js server ---
FROM node:22-slim
WORKDIR /app

# Build tools required only if better-sqlite3 needs to compile from source
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

COPY server/package*.json ./server/
RUN npm --prefix server ci --omit=dev || npm --prefix server install --omit=dev

COPY server/ ./server/
COPY --from=client-builder /app/client/dist ./client/dist

ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_DIR=/app/data

RUN mkdir -p /app/data/uploads && chown -R node:node /app
USER node

EXPOSE 3000

CMD ["node", "server/src/index.js"]
