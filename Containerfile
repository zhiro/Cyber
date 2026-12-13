# Build: podman build -t osint-findings .
# Run:   podman run --rm -p 3000:3000 osint-findings
# Fully qualified image names so Podman doesn't prompt for a registry.

# ---- build stage: compile backend (tsc) and frontend (vite) ----
FROM docker.io/library/node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY web/package.json web/package-lock.json web/
RUN npm --prefix web ci
COPY tsconfig.json ./
COPY src src
COPY web web
RUN npm run build

# ---- runtime stage: production deps + build output only ----
FROM docker.io/library/node:22-slim
ENV NODE_ENV=production \
    PORT=3000 \
    DATA_FILE=/app/data/findings.json
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist dist
COPY --from=build /app/web/dist web/dist
COPY data data
# Data dir must be writable for POST /api/findings; everything else stays root-owned.
RUN chown -R node:node /app/data
USER node
EXPOSE 3000
CMD ["node", "dist/server.js"]
