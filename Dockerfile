# syntax=docker/dockerfile:1
# Palpanote: white-label container image.
# The app is static. A small dependency-free Node server validates the
# mounted /brand folder at start-up, generates the brand files in memory and
# serves the app with a strict Content-Security-Policy.

ARG NODE_IMAGE=public.ecr.aws/docker/library/node:22-alpine

FROM ${NODE_IMAGE} AS build
WORKDIR /src
COPY package.json package-lock.json ./
# Optional: behind a TLS-intercepting proxy, pass its CA as a build secret:
#   docker build --secret id=extra_ca,src=/path/to/ca.pem .
# The certificate is only mounted for this step and is not stored in any layer.
RUN --mount=type=secret,id=extra_ca,required=false \
    if [ -f /run/secrets/extra_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/extra_ca; fi \
 && npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM ${NODE_IMAGE} AS runtime
# The runtime needs only the node binary: remove package managers.
RUN rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx \
      /usr/local/bin/corepack /opt/yarn* /usr/local/bin/yarn /usr/local/bin/yarnpkg \
 && mkdir /brand && chown root:root /brand
WORKDIR /app
COPY --from=build /src/dist ./dist
COPY --from=build /src/server ./server
COPY --from=build /src/brand ./brand
COPY --from=build /src/LICENSE /src/THIRD_PARTY_NOTICES.md ./
ENV NODE_ENV=production PORT=8080 BRAND_DIR=/brand
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["node", "/app/server/healthcheck.mjs"]
CMD ["node", "/app/server/start.mjs"]
