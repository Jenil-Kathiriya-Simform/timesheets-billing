# syntax=docker/dockerfile:1
# Frontend image: build the SPA, then serve it (and reverse-proxy /api to the backend) with
# unprivileged nginx. The browser only ever talks to this one origin.

FROM node:26-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Plain Alpine + Alpine's own nginx package, not the nginxinc/nginx-unprivileged image. That image installs
# nginx from nginx.org and trailed Alpine's security fixes: in CI, Trivy reported 6 fixable HIGH/CRITICAL
# nginx CVEs (fixed in 1.30.7) while no published image had the fix, but Alpine's repository did
# (nginx 1.30.9). The trade-off: we now own the small main config (nginx/nginx.conf) and the non-root
# setup, which the image used to provide. `apk upgrade` at build time keeps every package current.
FROM alpine:3.24 AS runtime
RUN apk upgrade --no-cache && apk add --no-cache nginx
COPY nginx/nginx.conf /etc/nginx/nginx.conf
COPY nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
# Source maps are not published.
RUN find /usr/share/nginx/html -name '*.map' -delete
# Unprivileged: the `nginx` user created by the package, port 8080 (above 1024), temp files in /tmp.
USER nginx
EXPOSE 8080
# -e: send the very first startup messages (before nginx.conf is read) to stderr too.
CMD ["nginx", "-e", "/dev/stderr", "-g", "daemon off;"]
