# syntax=docker/dockerfile:1

# ---- build ----
FROM node:24-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
# Skips `postinstall` (nuxt prepare): the sources aren't copied yet, `nuxt build` prepares anyway
RUN npm ci --ignore-scripts

COPY . .
RUN npm run build

# ---- runtime ----
FROM node:24-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000

# Nitro bundles the server with its dependencies into .output: no node_modules in the final image
COPY --from=build --chown=node:node /app/.output ./.output

USER node
EXPOSE 3000

# Runtime config is fixed at build time unless overridden with NUXT_-prefixed variables, so pass
# NUXT_MONGODB_URI and NUXT_NEXTAUTH_SECRET (plain MONGODB_URI / NEXTAUTH_SECRET are only read by
# `nuxt build`), plus AUTH_ORIGIN and NEXTAUTH_URL for next-auth
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + process.env.PORT + '/health').then((healthResponse) => process.exit(healthResponse.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", ".output/server/index.mjs"]
