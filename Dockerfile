# syntax=docker/dockerfile:1
# Palpanote: white-label container image.
# The app is static. A small dependency-free Node server validates the
# mounted /brand folder at start-up, generates the brand files in memory and
# serves the app with a strict Content-Security-Policy.

# Keep the Node and Alpine versions paired: the runtime copies the node binary
# and its two C++ libraries from the Node image onto the same Alpine release.
ARG NODE_IMAGE=public.ecr.aws/docker/library/node:22-alpine3.25
ARG ALPINE_IMAGE=public.ecr.aws/docker/library/alpine:3.25

# The build output is platform-independent, so it is built once on the build
# machine's own platform; only the runtime stage is per architecture.
FROM --platform=$BUILDPLATFORM ${NODE_IMAGE} AS build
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

# Node runtime for the target architecture (only files are copied from it).
FROM ${NODE_IMAGE} AS node

# Final image: Alpine plus the node binary. No npm, npx, corepack or yarn,
# and no RUN steps, so it builds for any architecture without emulation.
FROM ${ALPINE_IMAGE} AS runtime
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/lib/libstdc++.so.6 /usr/lib/libgcc_s.so.1 /usr/lib/
WORKDIR /app
COPY --from=build /src/dist ./dist
COPY --from=build /src/server ./server
COPY --from=build /src/brand ./brand
COPY --from=build /src/LICENSE /src/THIRD_PARTY_NOTICES.md ./
ENV NODE_ENV=production PORT=8080 BRAND_DIR=/brand
# Unprivileged user (uid 1000). Every file above is owned by root and read-only to it.
USER 1000:1000
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["node", "/app/server/healthcheck.mjs"]
CMD ["node", "/app/server/start.mjs"]
