# ─────────────────────────────────────────────────────────────
# Stage 1 — Build React/Vite frontend
# ─────────────────────────────────────────────────────────────
FROM node:22-alpine AS frontend-build

RUN npm install -g pnpm@10

WORKDIR /app

# Copy workspace manifest files first (better layer caching)
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY tsconfig.base.json tsconfig.json ./

# Copy only the packages needed to build the frontend
COPY lib/api-client-react/ ./lib/api-client-react/
COPY lib/api-spec/         ./lib/api-spec/
COPY lib/api-zod/          ./lib/api-zod/
COPY lib/db/               ./lib/db/
COPY artifacts/nfe-converter/ ./artifacts/nfe-converter/

# Install all workspace dependencies
RUN pnpm install --frozen-lockfile

# Build the React frontend (PORT + BASE_PATH required by vite.config.ts)
ENV PORT=3000
ENV BASE_PATH=/
RUN pnpm --filter @workspace/nfe-converter run build

# ─────────────────────────────────────────────────────────────
# Stage 2 — Runtime: Python + nginx + supervisord
# ─────────────────────────────────────────────────────────────
FROM python:3.12-slim

# Install nginx and supervisor
RUN apt-get update && \
    apt-get install -y --no-install-recommends nginx supervisor && \
    rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY artifacts/python_api/requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir -r /tmp/requirements.txt

# Copy the FastAPI app
COPY artifacts/python_api/ /app/python_api/

# Copy built static frontend from Stage 1
COPY --from=frontend-build /app/artifacts/nfe-converter/dist/public /usr/share/nginx/html

# Copy config files
COPY docker/nginx.conf        /etc/nginx/nginx.conf
COPY docker/supervisord.conf  /etc/supervisor/conf.d/supervisord.conf

EXPOSE 80

CMD ["/usr/bin/supervisord", "-c", "/etc/supervisor/conf.d/supervisord.conf"]
