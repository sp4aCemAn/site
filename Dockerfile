# ============================================
# Multi-stage build for the static site
# ============================================
#
# Uses Docker Official Images, pinned by version tag and manifest-list digest
# (resolved 2026-12-18 with `docker buildx imagetools inspect`):
#   - dependencies / builder: docker.io/library/node:24-alpine3.22
#   - runner:                 docker.io/library/nginx:1.28.0-alpine3.21
#
# Stage 1 installs npm dependencies, stage 2 builds the static `out/` export,
# and stage 3 serves it as an unprivileged nginx (port 8080).

# ============================================
# Stage 1: Dependencies Installation Stage
# ============================================

FROM docker.io/library/node:24-alpine3.22@sha256:191c9f0080fcbbc6547a85dc0ff7988072214a355aabdc1d2ec55a7dae5eea8a AS dependencies

WORKDIR /app

# Copy package manifests first to leverage Docker's layer caching
COPY package.json package-lock.json ./

# Install project dependencies from the lockfile for reproducible builds
RUN --mount=type=cache,target=/root/.npm \
  npm ci --no-audit --no-fund

# ============================================
# Stage 2: Build Next.js Application
# ============================================

FROM docker.io/library/node:24-alpine3.22@sha256:191c9f0080fcbbc6547a85dc0ff7988072214a355aabdc1d2ec55a7dae5eea8a AS builder

WORKDIR /app

# Copy project dependencies from the dependencies stage
COPY --from=dependencies /app/node_modules ./node_modules

# Copy application source code (filtered by .dockerignore)
COPY . .

ENV NODE_ENV=production

# Build the static export to /app/out
RUN --mount=type=cache,target=/app/.next/cache \
  npm run build

# =========================================
# Stage 3: Serve Static Files with Nginx
# =========================================

FROM docker.io/library/nginx:1.28.0-alpine3.21@sha256:30f1c0d78e0ad60901648be663a710bdadf19e4c10ac6782c235200619158284 AS runner

WORKDIR /app

# Copy custom Nginx config
COPY nginx.conf /etc/nginx/nginx.conf

# Copy the static build output from the build stage to Nginx's serving directory
COPY --chown=nginx:nginx --from=builder /app/out /usr/share/nginx/html

# Non-root user for security best practices
USER nginx

# Expose port 8080 to allow HTTP traffic
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:8080/ || exit 1

# Start Nginx directly with custom config
CMD ["nginx", "-c", "/etc/nginx/nginx.conf", "-g", "daemon off;"]
