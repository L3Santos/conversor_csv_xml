# ─────────────────────────────────────────────────────────────
# Stage 1 — Build React/Vite frontend
# ─────────────────────────────────────────────────────────────
FROM node:22-alpine AS frontend-build

# Install pnpm globally
RUN npm install -g pnpm@10

WORKDIR /app

# Copy the entire repo (selective COPY breaks when dirs are absent)
COPY . .

# Install all workspace deps (no --frozen-lockfile: lock may not be committed)
RUN pnpm install --no-frozen-lockfile

# Build the frontend — vite.config.ts requires both env vars
ENV PORT=3000
ENV BASE_PATH=/
RUN pnpm --filter @workspace/nfe-converter run build

# ─────────────────────────────────────────────────────────────
# Stage 2 — Runtime: Python + nginx + supervisord
# ─────────────────────────────────────────────────────────────
FROM python:3.12-slim

# Install nginx and supervisor in one layer
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
        nginx \
        supervisor && \
    rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY artifacts/python_api/requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir -r /tmp/requirements.txt

# Copy FastAPI app
COPY artifacts/python_api/ /app/python_api/

# Copy built static frontend from Stage 1
COPY --from=frontend-build /app/artifacts/nfe-converter/dist/public /usr/share/nginx/html

# Copy runtime config
COPY docker/nginx.conf       /etc/nginx/nginx.conf
COPY docker/supervisord.conf /etc/supervisor/conf.d/supervisord.conf

EXPOSE 80

CMD ["/usr/bin/supervisord", "-c", "/etc/supervisor/conf.d/supervisord.conf"]
