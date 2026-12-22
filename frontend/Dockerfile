# syntax=docker/dockerfile:1
# Frontend image: build the SPA, then serve it (and reverse-proxy /api to the backend) with
# unprivileged nginx. The browser only ever talks to this one origin.

FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stable nginx line on a current Alpine. The previous `1.27-alpine` tag resolved to Alpine 3.21.3 and the
# Trivy scan in CI found 78 HIGH/CRITICAL OS-package findings (OpenSSL, busybox...). Dependabot proposes bumps.
FROM nginxinc/nginx-unprivileged:1.30-alpine3.24 AS runtime
# Base images are rebuilt only now and then; Alpine publishes fixes (nginx, OpenSSL, busybox, zlib) in
# between. Upgrading at build time picks them up, so the Trivy gate reflects what is actually fixable.
# Root is needed only for this one command; the image runs as the unprivileged user (uid 101) again.
USER root
RUN apk upgrade --no-cache
USER 101
COPY nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
# Source maps are not published.
RUN find /usr/share/nginx/html -name '*.map' -delete
EXPOSE 8080
