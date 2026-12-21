FROM --platform=$BUILDPLATFORM node:22-slim AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

ENV NITRO_PRESET=node-server

RUN npm run build

FROM node:22-slim AS runner
WORKDIR /app

LABEL org.opencontainers.image.title="Stream of Time" \
      org.opencontainers.image.description="Self-hosted synchronological Bible and world history study chart with public-domain Scripture and Quranic parallels." \
      org.opencontainers.image.source="https://github.com/DDYBDAHL/Stream-of-Time-Public" \
      org.opencontainers.image.url="https://github.com/DDYBDAHL/Stream-of-Time-Public" \
      org.opencontainers.image.licenses="MIT"

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=8080
ENV DATA_DIR=/app/data

RUN mkdir -p /app/data /app/scripts && chown -R node:node /app/data /app/scripts

COPY --from=builder --chown=node:node /app/.output ./.output
COPY --from=builder --chown=node:node /app/scripture ./scripture
COPY --from=builder --chown=node:node /app/scripts/users.mjs ./scripts/users.mjs
COPY --from=builder /app/docker-entrypoint.sh ./docker-entrypoint.sh

RUN chmod 0755 /app/docker-entrypoint.sh && chmod -R a+rX /app/.output /app/scripts /app/scripture

EXPOSE 8080
VOLUME ["/app/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 8080) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

ENTRYPOINT ["/app/docker-entrypoint.sh"]
CMD ["node", ".output/server/index.mjs"]
